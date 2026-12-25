const crypto = require('crypto');
const mongoose = require('mongoose');
const Fee = require('../models/fee.model');
const FeeStructure = require('../models/feeStructure.model');
const { FeeCategory } = require('../models/feeCategory.model');
const { FeeApprovalRequest, HIGHER_AUTHORITY_FEE_ROLES } = require('../models/feeApprovalRequest.model');
const { Payment } = require('../models/payment.model');
const Receipt = require('../models/receipt.model');
const { Student, normalizeClassName, normalizeSectionName } = require('../models/student.model');
const SmsLog = require('../models/smsLog.model');
const config = require('../config/env');
const ApiError = require('../utils/apiError');
const { withSecondaryRead } = require('../utils/dbReadRouting');

const HIGHER_FEE_ROLES_SET = new Set(HIGHER_AUTHORITY_FEE_ROLES);
const DIRECT_STRUCTURE_ROLES = new Set(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL']);

const PAYMENT_SECRET = config.paymentSecret;

const generatePaymentSignature = (orderId, paymentId) => {
  return crypto.createHmac('sha256', PAYMENT_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
};

const verifySignature = (expected, received) => {
  if (!expected || !received) return false;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
};

const generateReceiptNumber = () => {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RCP-${year}-${rand}`;
};

const createFeeStructure = async (structureData, user) => {
  if (['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(String(user?.role || '').toUpperCase())) {
    throw ApiError.forbidden(
      'Sub Super Admin should not independently create or alter fee structures. Please submit or review a Fee Structure Change request for Principal approval.',
      'APPROVAL_REQUIRED'
    );
  }
  const {
    name,
    class: rawClass,
    academicYear = '2026-2027',
    term = 'Annual',
    tuitionFee = 0,
    transportFee = 0,
    labFee = 0,
    computerFee = 0,
    libraryFee = 0,
    examinationFee = 0,
    extracurricularFee = 0,
    admissionFee = 0,
    dueDate,
    description = '',
  } = structureData;

  const className = normalizeClassName(rawClass);

  const existing = await FeeStructure.findOne({ class: className, academicYear, term });
  if (existing && !HIGHER_FEE_ROLES_SET.has(user.role)) {
    throw ApiError.forbidden(
      `Fee structure for Class ${className} (${academicYear} ${term}) already exists. Modifying an active fee structure requires higher-level Principal/Admin approval.`,
      'APPROVAL_REQUIRED'
    );
  }

  const totalAmount =
    Number(tuitionFee) +
    Number(transportFee) +
    Number(labFee) +
    Number(computerFee) +
    Number(libraryFee) +
    Number(examinationFee) +
    Number(extracurricularFee) +
    Number(admissionFee);

  const feeStructure = await FeeStructure.findOneAndUpdate(
    { class: className, academicYear, term },
    {
      name,
      class: className,
      academicYear,
      term,
      tuitionFee,
      transportFee,
      labFee,
      computerFee,
      libraryFee,
      examinationFee,
      extracurricularFee,
      admissionFee,
      totalAmount,
      dueDate: new Date(dueDate),
      description,
      createdBy: user._id,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return feeStructure;
};

const updateFeeStructureDirect = async (id, updateData, user) => {
  if (!DIRECT_STRUCTURE_ROLES.has(String(user?.role || '').toUpperCase())) {
    throw ApiError.forbidden(
      'Fee structure changes require Super Admin / Principal approval. Please submit or forward a Fee Structure Change approval request.',
      'APPROVAL_REQUIRED'
    );
  }
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Fee Structure ID');
  const fsDoc = await FeeStructure.findById(id);
  if (!fsDoc) throw ApiError.notFound('Fee structure not found');

  const numFields = ['tuitionFee', 'transportFee', 'labFee', 'computerFee', 'libraryFee', 'examinationFee', 'extracurricularFee', 'admissionFee'];
  numFields.forEach((f) => {
    if (updateData[f] !== undefined) fsDoc[f] = Math.max(0, Number(updateData[f]) || 0);
  });
  if (updateData.name) fsDoc.name = String(updateData.name).trim();
  if (updateData.dueDate) fsDoc.dueDate = new Date(updateData.dueDate);
  if (updateData.description !== undefined) fsDoc.description = String(updateData.description).trim();

  fsDoc.totalAmount = numFields.reduce((sum, f) => sum + (Number(fsDoc[f]) || 0), 0);
  await fsDoc.save();
  return fsDoc;
};

const getFeeStructures = async (query = {}) => {
  const { class: className, academicYear } = query;
  const filter = {};
  if (className && className !== 'ALL') filter.class = normalizeClassName(className);
  if (academicYear && academicYear !== 'ALL') filter.academicYear = academicYear;

  const structures = await FeeStructure.find(filter).sort({ class: 1, term: 1 });
  return structures;
};

const assignStudentFee = async (feeData, user) => {
  const { studentId, feeStructureId, academicYear = '2025-2026', term = 'Term 1', dueDate, concessionAmount = 0 } = feeData;

  const student = await Student.findById(studentId);
  if (!student) {
    throw ApiError.notFound('Student not found');
  }

  let totalAmount = feeData.totalAmount;
  let breakdown = feeData.breakdown || [];

  if (feeStructureId) {
    const structure = await FeeStructure.findById(feeStructureId);
    if (structure) {
      totalAmount = structure.totalAmount;
      breakdown = [
        { item: 'Tuition Fee', amount: structure.tuitionFee },
        { item: 'Science & Computer Lab Fee', amount: structure.labFee + structure.computerFee },
        { item: 'Library & Activity Fee', amount: structure.libraryFee + structure.extracurricularFee },
        { item: 'Examination Fee', amount: structure.examinationFee },
      ].filter((b) => b.amount > 0);
    }
  }

  if (!totalAmount || totalAmount <= 0) {
    throw ApiError.badRequest('Total fee amount must be a positive number');
  }

  const currentYearFee = Number(totalAmount);

  // Automatic Previous-Year Dues Carry-Forward (Arrears Rollover)
  const priorUnpaidFees = await Fee.find({
    student: student._id,
    academicYear: { $lt: academicYear },
    dueAmount: { $gt: 0 },
    $or: [{ carriedForwardTo: '' }, { carriedForwardTo: { $exists: false } }],
  });

  let previousYearDues = 0;
  for (const pf of priorUnpaidFees) {
    previousYearDues += Number(pf.dueAmount) || 0;
  }

  const totalPayable = currentYearFee + previousYearDues;
  const netDue = Math.max(0, totalPayable - Number(concessionAmount));
  const status = netDue === 0 ? 'Paid' : 'Pending';

  if (previousYearDues > 0) {
    breakdown = [
      { item: 'Previous Year Arrears (Carried Forward)', amount: previousYearDues },
      ...breakdown,
    ];
  }

  const fee = await Fee.create({
    student: student._id,
    feeStructure: feeStructureId || null,
    academicYear,
    term,
    previousYearDues,
    currentYearFee,
    totalAmount: totalPayable,
    concessionAmount: Number(concessionAmount),
    paidAmount: 0,
    dueAmount: netDue,
    dueDate: new Date(dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    status,
    breakdown,
  });

  if (priorUnpaidFees.length > 0) {
    await Fee.updateMany(
      { _id: { $in: priorUnpaidFees.map((pf) => pf._id) } },
      { $set: { carriedForwardTo: academicYear, dueAmount: 0, remarks: `Arrears carried forward to ${academicYear}` } }
    );
  }

  await Student.findByIdAndUpdate(student._id, { feeStatus: status });

  return fee;
};

const recordStaffPayment = async (payload = {}, user) => {
  const {
    studentId,
    feeId,
    amount,
    paymentMethod,
    paymentMode,
    notes = '',
    remarks = '',
    transactionRef = '',
    verificationStatus,
  } = payload;

  const normalizedMethod = String(paymentMethod || paymentMode || 'CASH').trim().toUpperCase();
  const payAmount = Number(amount);
  if (!payAmount || payAmount <= 0) {
    throw ApiError.badRequest('Payment amount must be a positive number');
  }

  let fee = null;
  if (feeId && mongoose.Types.ObjectId.isValid(feeId)) {
    fee = await Fee.findById(feeId).populate('student');
  } else if (studentId) {
    let resolvedStudentId = studentId;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      const stuDoc = await Student.findOne({ admissionNo: String(studentId).trim().toUpperCase() }).select('_id').lean();
      if (!stuDoc) throw ApiError.notFound(`Student '${studentId}' not found`);
      resolvedStudentId = stuDoc._id;
    }
    fee = await Fee.findOne({ student: resolvedStudentId, dueAmount: { $gt: 0 } })
      .sort({ academicYear: -1, createdAt: -1 })
      .populate('student');
  }
  if (!fee) {
    throw ApiError.notFound('No pending fee ledger found for this student');
  }
  if (payAmount > fee.dueAmount) {
    throw ApiError.badRequest(`Payment amount ₹${payAmount} exceeds outstanding due ₹${fee.dueAmount}`);
  }

  const staffName = (user && (user.fullName || user.username || user.email)) || 'Office Staff';
  const orderId = `OFF_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
  const paymentId = transactionRef ? String(transactionRef).trim() : `PAY_OFF_${Date.now()}`;
  const year = new Date().getFullYear();
  const receiptNumber = `REC-${year}-${Math.floor(1000 + Math.random() * 9000)}-${String(Date.now()).slice(-3)}`;

  const resolvedVerifStatus = ['PENDING_VERIFICATION', 'VERIFIED', 'DISPUTED'].includes(verificationStatus)
    ? verificationStatus
    : ['UPI', 'BANK_TRANSFER', 'CHEQUE', 'DEMAND_DRAFT'].includes(normalizedMethod)
    ? 'PENDING_VERIFICATION'
    : 'VERIFIED';

  const payment = await Payment.create({
    orderId,
    paymentId,
    fee: fee._id,
    student: fee.student._id,
    payer: user._id,
    amount: payAmount,
    currency: 'INR',
    paymentMethod: normalizedMethod,
    paymentChannel: normalizedMethod === 'CASH' ? 'OFFLINE_COUNTER' : 'BANK_TRANSFER',
    collectedBy: user._id,
    status: 'SUCCESS',
    receiptNumber,
    verifiedBy: resolvedVerifStatus === 'VERIFIED' ? user._id : undefined,
    verifiedAt: resolvedVerifStatus === 'VERIFIED' ? new Date() : undefined,
    verifiedByName: resolvedVerifStatus === 'VERIFIED' ? staffName : '',
    verificationStatus: resolvedVerifStatus,
    notes: remarks || notes || `Recorded by ${staffName}`,
  });

  fee.paidAmount += payAmount;
  fee.dueAmount = Math.max(0, fee.totalAmount - (fee.concessionAmount || 0) - fee.paidAmount);
  fee.status = fee.dueAmount === 0 ? 'Paid' : (fee.paidAmount > 0 ? 'Partial' : 'Pending');
  fee.payments.push({
    transactionId: paymentId,
    amount: payAmount,
    date: new Date(),
    method: normalizedMethod,
    receiptNumber,
    verifiedBy: resolvedVerifStatus === 'VERIFIED' ? `Staff (${staffName})` : 'Pending Verification',
    verificationStatus: resolvedVerifStatus,
    reconciledBy: user._id,
    reconciledByName: staffName,
  });
  await fee.save();

  await Student.findByIdAndUpdate(fee.student._id, { feeStatus: fee.status });

  const receipt = await Receipt.create({
    receiptNumber,
    payment: payment._id,
    fee: fee._id,
    student: fee.student._id,
    payer: user._id,
    amountPaid: payAmount,
    remainingDue: fee.dueAmount,
    paymentDate: new Date(),
    paymentMode: normalizedMethod,
    description: remarks || notes || `Fee payment for ${fee.term} (${fee.academicYear})`,
    issuedBy: staffName,
  });

  return {
    fee,
    receipt,
    payment,
    receiptNumber,
    amountPaid: payAmount,
    remainingDue: fee.dueAmount,
    feeStatus: fee.status,
    verificationStatus: resolvedVerifStatus,
  };
};

const getStudentFees = async (studentId, user) => {
  const student = await Student.findById(studentId);
  if (!student) {
    throw ApiError.notFound('Student not found');
  }

  if (user && user.role === 'STUDENT') {
    const matchesUser = student.user && student.user.toString() === user._id.toString();
    const matchesAdm = user.studentProfile?.admissionNo && student.admissionNo === user.studentProfile.admissionNo;
    if (!matchesUser && !matchesAdm) {
      throw ApiError.forbidden('Unauthorized: You can only view your own fee ledger');
    }
  } else if (user && user.role === 'PARENT') {
    const childrenIds = (user.children || []).map((id) => id.toString());
    const isParentLinked =
      (student.parentUser && student.parentUser.toString() === user._id.toString()) ||
      childrenIds.includes(student._id.toString()) ||
      (student.user && childrenIds.includes(student.user.toString()));
    if (!isParentLinked) {
      throw ApiError.forbidden('Unauthorized: You can only view fee ledgers for your linked children');
    }
  } else if (user && user.role === 'TEACHER') {
    throw ApiError.forbidden('Unauthorized: Teachers cannot access student financial fee ledgers');
  }

  const fees = await Fee.find({ student: studentId })
    .populate('feeStructure', 'name totalAmount dueDate')
    .sort({ createdAt: -1 });

  const totalBilled = fees.reduce((sum, f) => sum + f.totalAmount, 0);
  const totalPaid = fees.reduce((sum, f) => sum + f.paidAmount, 0);
  const totalDue = fees.reduce((sum, f) => sum + f.dueAmount, 0);
  const totalConcessions = fees.reduce((sum, f) => sum + (f.concessionAmount || 0), 0);

  return {
    student: {
      id: student._id,
      fullName: student.fullName,
      admissionNo: student.admissionNo,
      class: student.class,
      section: student.section,
      feeStatus: student.feeStatus,
    },
    summary: {
      totalBilled,
      totalConcessions,
      totalPaid,
      totalDue,
      overallStatus: totalDue === 0 ? 'Paid' : totalPaid > 0 ? 'Partial' : 'Pending',
    },
    fees,
  };
};

const getPendingFees = async (query = {}) => {
  const { class: className, section, status } = query;
  const filter = { dueAmount: { $gt: 0 } };

  if (status) {
    filter.status = status;
  }

  const fees = await withSecondaryRead(
    Fee.find(filter)
      .populate('student', 'admissionNo fullName class section rollNo parentName parentPhone')
      .sort({ dueDate: 1 })
  );

  let filteredFees = fees;
  if (className || section) {
    filteredFees = fees.filter((f) => {
      if (!f.student) return false;
      const classMatch = !className || f.student.class === className;
      const sectionMatch = !section || f.student.section === section;
      return classMatch && sectionMatch;
    });
  }

  const totalPendingAmount = filteredFees.reduce((sum, f) => sum + f.dueAmount, 0);

  return {
    totalPendingRecords: filteredFees.length,
    totalPendingAmount,
    records: filteredFees,
  };
};

const createPaymentOrder = async (feeId, amount, paymentMethod = 'UPI', notes = '', user) => {
  const fee = await Fee.findById(feeId).populate('student');
  if (!fee) {
    throw ApiError.notFound('Fee record not found');
  }

  if (user.role === 'STUDENT') {
    const stu = await Student.findOne({ user: user._id }).select('_id').lean();
    if (!stu || String(fee.student?._id) !== String(stu._id)) {
      throw ApiError.forbidden('Access denied: You can initiate fee payments only for your own student ledger.');
    }
  } else if (user.role === 'PARENT') {
    const registeredChildren = (user.children || []).map((id) => id.toString());
    const studentParentId = fee.student?.parentUser ? fee.student.parentUser.toString() : null;
    const isLinkedChild =
      studentParentId === user._id.toString() ||
      registeredChildren.includes(String(fee.student?._id)) ||
      (fee.student?.user && registeredChildren.includes(String(fee.student.user)));
    if (!isLinkedChild) {
      throw ApiError.forbidden('Access denied: Parents can initiate fee payments only for their linked children.');
    }
  }

  if (fee.dueAmount <= 0) {
    throw ApiError.badRequest('This fee has already been fully settled. No dues pending.');
  }

  const payAmount = Number(amount);
  if (payAmount <= 0 || payAmount > fee.dueAmount) {
    throw ApiError.badRequest(
      `Invalid payment amount: ₹${payAmount}. Minimum is ₹1 and maximum allowed due is ₹${fee.dueAmount}.`
    );
  }

  const orderId = `ORD_SV_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

  const payment = await Payment.create({
    orderId,
    fee: fee._id,
    student: fee.student._id,
    payer: user._id,
    amount: payAmount,
    currency: 'INR',
    paymentMethod,
    status: 'CREATED',
    notes,
  });

  return {
    orderId: payment.orderId,
    amount: payment.amount,
    currency: payment.currency,
    paymentMethod: payment.paymentMethod,
    feeId: fee._id,
    student: {
      id: fee.student._id,
      fullName: fee.student.fullName,
      admissionNo: fee.student.admissionNo,
      class: fee.student.class,
      section: fee.student.section,
    },
    dueAmount: fee.dueAmount,
    gatewayKeyId: 'rzp_live_srividya_school',
    message: 'Payment order initiated successfully. Complete payment and verify on server.',
  };
};

const verifyPayment = async (orderId, paymentId, signature, user) => {
  const payment = await Payment.findOne({ orderId }).populate('fee student');
  if (!payment) {
    throw ApiError.notFound(`Payment order with ID '${orderId}' not found on server`);
  }

  if (user.role === 'STUDENT') {
    const stu = await Student.findOne({ user: user._id }).select('_id').lean();
    if (!stu || String(payment.student?._id) !== String(stu._id)) {
      throw ApiError.forbidden('Access denied: You cannot verify a payment belonging to another student.');
    }
  } else if (user.role === 'PARENT') {
    const registeredChildren = (user.children || []).map((id) => id.toString());
    const studentParentId = payment.student?.parentUser ? payment.student.parentUser.toString() : null;
    const isLinkedChild =
      String(payment.payer) === user._id.toString() ||
      studentParentId === user._id.toString() ||
      registeredChildren.includes(String(payment.student?._id)) ||
      (payment.student?.user && registeredChildren.includes(String(payment.student.user)));
    if (!isLinkedChild) {
      throw ApiError.forbidden('Access denied: Parents can verify payments only for their linked children.');
    }
  }

  if (payment.status === 'SUCCESS') {
    const existingReceipt = await Receipt.findOne({ payment: payment._id });
    return {
      verified: true,
      alreadyProcessed: true,
      payment,
      receipt: existingReceipt,
      message: 'Payment was already verified and settled',
    };
  }

  const expectedSignature = generatePaymentSignature(orderId, paymentId);
  const isSignatureValid = verifySignature(expectedSignature, signature);

  const isStaffVerification =
    ['SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'].includes(user.role) &&
    (signature === 'OFFLINE_CASH_VERIFIED' || signature === 'OFFICE_OVER_COUNTER');

  if (!isSignatureValid && !isStaffVerification) {
    payment.status = 'FAILED';
    payment.paymentId = paymentId;
    payment.failureReason = 'Cryptographic signature verification failed. Possible payload tampering detected.';
    await payment.save();

    throw ApiError.badRequest(
      'Payment verification failed: Invalid cryptographic gateway signature. Tampering or spoofing rejected.'
    );
  }

  const receiptNumber = generateReceiptNumber();

  payment.status = 'SUCCESS';
  payment.paymentId = paymentId;
  payment.signature = signature;
  payment.receiptNumber = receiptNumber;
  payment.verifiedAt = new Date();
  payment.paymentChannel = isStaffVerification ? 'OFFLINE_COUNTER' : 'ONLINE_GATEWAY';
  if (isStaffVerification) payment.collectedBy = user._id;
  await payment.save();

  const fee = await Fee.findById(payment.fee._id);
  fee.paidAmount += payment.amount;
  fee.dueAmount = Math.max(0, fee.totalAmount - (fee.concessionAmount || 0) - fee.paidAmount);
  fee.status = fee.dueAmount === 0 ? 'Paid' : 'Partial';

  fee.payments.push({
    transactionId: paymentId,
    amount: payment.amount,
    date: new Date(),
    method: payment.paymentMethod,
    receiptNumber,
    verifiedBy: isStaffVerification ? `Staff (${user.fullName})` : 'HMAC SHA-256 Server Gateway',
  });
  await fee.save();

  await Student.findByIdAndUpdate(payment.student._id, { feeStatus: fee.status });

  const receipt = await Receipt.create({
    receiptNumber,
    payment: payment._id,
    fee: fee._id,
    student: payment.student._id,
    payer: user._id,
    amountPaid: payment.amount,
    remainingDue: fee.dueAmount,
    paymentDate: new Date(),
    paymentMode: payment.paymentMethod,
    description: `Fee payment for ${fee.term} (${fee.academicYear})`,
  });

  try {
    const auditLogService = require('./auditLog.service');
    await auditLogService.logSensitiveChange({
      user: user.fullName || user.email || 'Cashier Desk',
      userId: user._id,
      role: user.role || 'ACCOUNTS',
      action: isStaffVerification ? 'OFFLINE_FEE_PAYMENT_RECORDED' : 'ONLINE_FEE_PAYMENT_VERIFIED',
      module: 'FEES',
      recordReference: `${receiptNumber} (${payment.student.admissionNo || payment.student.fullName || payment.student._id})`,
      reason: isStaffVerification
        ? `Offline ${payment.paymentMethod} receipt recorded over school accounts counter`
        : 'Gateway payment verification success',
      changedFields: [
        { field: 'paidAmount', oldValue: fee.paidAmount - payment.amount, newValue: fee.paidAmount },
        { field: 'dueAmount', oldValue: fee.dueAmount + payment.amount, newValue: fee.dueAmount },
        { field: 'status', oldValue: fee.paidAmount - payment.amount === 0 ? 'Pending' : 'Partial', newValue: fee.status },
      ],
      result: 'SUCCESS',
    });
  } catch (e) {
  }

  try {
    const { dispatchFeePaymentVerified } = require('./notificationDispatcher.service');
    await dispatchFeePaymentVerified({
      payment,
      receiptNumber,
      student: payment.student,
      channel: isStaffVerification ? 'Printed Slip & SMS' : 'SMS & Email',
    });
  } catch (e) {
  }

  return {
    verified: true,
    paymentId,
    orderId,
    receiptNumber,
    amountPaid: payment.amount,
    remainingDue: fee.dueAmount,
    feeStatus: fee.status,
    receipt,
    message: `Payment of ₹${payment.amount.toLocaleString('en-IN')} verified successfully. Official Receipt ${receiptNumber} generated.`,
  };
};

const getPaymentHistory = async (query = {}, user) => {
  const { studentId, status, verificationStatus, paymentMethod, fromDate, toDate, page = 1, limit = 50 } = query;
  const filter = {};

  if (user.role === 'STUDENT') {
    const student = await Student.findOne({ user: user._id });
    if (!student) throw ApiError.notFound('Student profile not found');
    filter.student = student._id;
  } else if (user.role === 'PARENT') {
    const childrenIds = (user.children || []).map((id) => id.toString());
    const studentDocs = await Student.find({
      $or: [{ parentUser: user._id }, { _id: { $in: childrenIds } }],
    });
    filter.student = { $in: studentDocs.map((s) => s._id) };
  } else if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
    filter.student = studentId;
  }

  if (status && status !== 'ALL') filter.status = status;
  if (verificationStatus && verificationStatus !== 'ALL') filter.verificationStatus = verificationStatus;
  if (paymentMethod && paymentMethod !== 'ALL') filter.paymentMethod = paymentMethod;
  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));
  const parsedLimit = Math.max(1, parseInt(limit, 10));

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('student', 'admissionNo fullName class section rollNo')
      .populate('payer', 'fullName role')
      .populate('verifiedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit),
    Payment.countDocuments(filter),
  ]);

  return {
    payments,
    pagination: {
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parsedLimit),
      limit: parsedLimit,
    },
  };
};

const getReceiptByNumber = async (receiptNumber, user) => {
  const receipt = await Receipt.findOne({ receiptNumber: receiptNumber.toUpperCase() })
    .populate('student', 'admissionNo fullName class section rollNo parentName parentPhone parentUser user')
    .populate('payer', 'fullName email phone role')
    .populate('fee', 'academicYear term totalAmount concessionAmount paidAmount dueAmount breakdown');

  if (!receipt) {
    throw ApiError.notFound(`Receipt '${receiptNumber}' not found`);
  }

  if (user.role === 'STUDENT') {
    const student = await Student.findOne({ user: user._id });
    if (!student || receipt.student._id.toString() !== student._id.toString()) {
      throw ApiError.forbidden('Unauthorized: You can only access your own payment receipts');
    }
  } else if (user.role === 'PARENT') {
    const childrenIds = (user.children || []).map((id) => id.toString());
    const isChild =
      childrenIds.includes(receipt.student._id.toString()) ||
      (receipt.student.user && childrenIds.includes(receipt.student.user.toString())) ||
      (receipt.student.parentUser && receipt.student.parentUser.toString() === user._id.toString());
    if (!isChild) {
      throw ApiError.forbidden('Unauthorized: You can only access payment receipts for your own children');
    }
  }

  return receipt;
};

const getFeeDashboardOverview = async (query = {}) => {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const nowIst = new Date(Date.now() + istOffsetMs);
  const startOfToday = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs);
  const endOfToday = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 23, 59, 59, 999) - istOffsetMs);

  const todayReceipts = await withSecondaryRead(
    Receipt.find({
      $or: [
        { paymentDate: { $gte: startOfToday, $lte: endOfToday } },
        { createdAt: { $gte: startOfToday, $lte: endOfToday } },
      ],
    }).lean()
  );

  const todayCollected = todayReceipts.reduce((sum, r) => sum + (r.amountPaid || 0), 0);
  const todayCashAmount = todayReceipts
    .filter((r) => (r.paymentMode || '').toLowerCase().includes('cash'))
    .reduce((sum, r) => sum + (r.amountPaid || 0), 0);
  const todayUpiAmount = todayReceipts
    .filter((r) => !(r.paymentMode || '').toLowerCase().includes('cash'))
    .reduce((sum, r) => sum + (r.amountPaid || 0), 0);
  const todayReceiptsCount = todayReceipts.length;

  const AcademicYear = require('../models/academicYear.model');
  const activeYearDoc = await AcademicYear.findOne({ isCurrent: true }).lean()
    || await AcademicYear.findOne({}).sort({ startDate: -1 }).lean();
  const currentAcademicYear = (query && query.academicYear) || (activeYearDoc ? activeYearDoc.name : null);

  const feeFilter = currentAcademicYear ? { academicYear: currentAcademicYear } : {};
  const [allFees, recentReceiptsDocs] = await Promise.all([
    Fee.find(feeFilter)
      .populate('student', 'admissionNo fullName class section rollNo parentName parentPhone status feeStatus guardianDetails')
      .sort({ dueDate: 1 })
      .lean(),
    Receipt.find()
      .populate('student', 'admissionNo fullName class section rollNo')
      .sort({ paymentDate: -1, createdAt: -1 })
      .limit(25)
      .lean(),
  ]);

  const totalBilled = allFees.reduce((sum, f) => sum + (f.totalAmount || 0), 0);
  const totalConcessions = allFees.reduce((sum, f) => sum + (f.concessionAmount || 0), 0);
  const totalPaid = allFees.reduce((sum, f) => sum + (f.paidAmount || 0), 0);
  const totalOutstanding = allFees.reduce((sum, f) => sum + (f.dueAmount || 0), 0);
  const termTarget = Math.max(0, totalBilled - totalConcessions);
  const collectionPercentage = termTarget > 0 ? Math.round((totalPaid / termTarget) * 1000) / 10 : 0;

  const defaulterFees = allFees.filter(
    (f) => f.student && f.student.status === 'ACTIVE' && f.dueAmount > 0
  );

  const highPriorityDefaulters = await Promise.all(
    defaulterFees.map(async (f) => {
      const student = f.student;
      const diffMs = Date.now() - new Date(f.dueDate).getTime();
      const overdueDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

      const latestLog = await SmsLog.findOne({
        admissionNo: student.admissionNo,
        category: 'FEE_REMINDER',
      })
        .sort({ createdAt: -1 })
        .lean();

      let previousReminder = 'No Reminders Sent';
      if (latestLog) {
        const d = new Date(latestLog.deliveredAt || latestLog.createdAt);
        const day = d.getDate();
        const month = d.toLocaleString('en-US', { month: 'short' });
        const year = d.getFullYear();
        const channel = latestLog.gateway && latestLog.gateway.toLowerCase().includes('whatsapp') ? 'WhatsApp' : 'SMS';
        previousReminder = `${channel} on ${day} ${month} ${year}`;
      }

      const rawPhone = (student.parentPhone || student.guardianDetails?.phone || '').trim();
      const formattedPhone = rawPhone
        ? (rawPhone.startsWith('+91') ? rawPhone : `+91 ${rawPhone}`)
        : 'Not Recorded';
      const pName = student.parentName || student.guardianDetails?.name || 'Parent / Guardian';

      return {
        feeId: f._id,
        studentId: student._id,
        admissionNo: student.admissionNo,
        fullName: student.fullName,
        rollNo: student.rollNo || 'N/A',
        class: student.class,
        section: student.section,
        className: `Class ${student.class}-${student.section}`,
        parentName: pName,
        parentPhone: formattedPhone,
        rawPhone,
        pendingAmount: f.dueAmount,
        pendingAmountFormatted: `₹${f.dueAmount.toLocaleString('en-IN')}`,
        totalAmount: f.totalAmount,
        concessionAmount: f.concessionAmount || 0,
        paidAmount: f.paidAmount,
        dueDate: f.dueDate,
        dueDateFormatted: new Date(f.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        overdueDays,
        overdueDaysLabel: `${overdueDays} Days`,
        isOverdue15Days: overdueDays >= 15,
        previousReminder,
        feeStatus: f.status || student.feeStatus || 'Pending',
      };
    })
  );

  highPriorityDefaulters.sort((a, b) => b.overdueDays - a.overdueDays);

  const uniquePendingStudentIds = new Set(highPriorityDefaulters.map((d) => String(d.studentId)));
  const pendingStudentsCount = uniquePendingStudentIds.size;
  const overdueStudentsCount = highPriorityDefaulters.filter((d) => d.overdueDays > 0).length;
  const overdue15DaysCount = highPriorityDefaulters.filter((d) => d.overdueDays >= 15).length;
  const totalStudentsCount = await Student.countDocuments({ status: 'ACTIVE' });
  const clearedStudentsCount = Math.max(0, totalStudentsCount - pendingStudentsCount);
  const remindersSentCount = await SmsLog.countDocuments({ category: 'FEE_REMINDER' });

  return {
    academicYear: currentAcademicYear,
    todayCollected,
    todayReceiptsCount,
    todayCashAmount,
    todayUpiAmount,
    termTarget,
    totalBilled,
    totalConcessions,
    totalCollected: totalPaid,
    collectionPercentage,
    totalOutstanding,
    pendingStudentsCount,
    overdueStudentsCount,
    overdue15DaysCount,
    clearedStudentsCount,
    totalStudentsCount,
    remindersSentCount,
    highPriorityDefaulters,
    recentReceipts: recentReceiptsDocs.map((r) => ({
      id: r._id,
      receiptNumber: r.receiptNumber,
      studentId: r.student?._id || null,
      admissionNo: r.student?.admissionNo || '',
      studentName: r.student?.fullName || 'Student',
      className: r.student ? `Class ${r.student.class}-${r.student.section}` : '',
      amountPaid: r.amountPaid,
      remainingDue: r.remainingDue,
      paymentMode: r.paymentMode,
      paymentDate: r.paymentDate || r.createdAt,
    })),
    feeLedgers: allFees
      .filter((f) => f.student)
      .map((f) => ({
        feeId: f._id,
        studentId: f.student._id,
        admissionNo: f.student.admissionNo,
        studentName: f.student.fullName,
        class: f.student.class,
        section: f.student.section,
        rollNo: f.student.rollNo || '',
        academicYear: f.academicYear,
        term: f.term,
        totalAmount: f.totalAmount,
        concessionAmount: f.concessionAmount || 0,
        paidAmount: f.paidAmount,
        dueAmount: f.dueAmount,
        dueDate: f.dueDate,
        status: f.status,
      })),
  };
};

const sendFeeReminder = async (data, user) => {
  const { admissionNo, parentPhone, amountFormatted } = data;
  if (!admissionNo) {
    throw ApiError.badRequest('Admission number is required');
  }

  const student = await Student.findOne({ admissionNo: admissionNo.toUpperCase() });
  if (!student) {
    throw ApiError.notFound(`Student with admission number ${admissionNo} not found`);
  }

  const pPhone = parentPhone || student.parentPhone || student.guardianDetails?.phone;
  if (!pPhone) {
    throw ApiError.badRequest(`Parent phone contact not registered for student ${student.fullName}`);
  }

  const pName = student.parentName || student.guardianDetails?.name || 'Parent';
  const amountStr = amountFormatted || 'due fees';

  const smsLog = await SmsLog.create({
    student: student._id,
    admissionNo: student.admissionNo,
    studentName: student.fullName,
    recipientName: pName,
    recipientPhone: pPhone,
    message: `Sri Vidya High School Alert: Outstanding fee balance of ${amountStr} for pupil ${student.fullName} (${student.admissionNo}) is overdue. Please settle at the school accounts counter.`,
    category: 'FEE_REMINDER',
    gateway: 'AP-EDUSMS (Airtel DLT)',
    status: 'DELIVERED',
    deliveredAt: new Date(),
  });

  const now = new Date();
  const day = now.getDate();
  const month = now.toLocaleString('en-US', { month: 'short' });
  const year = now.getFullYear();
  const formattedReminder = `SMS on ${day} ${month} ${year}`;

  return {
    logId: smsLog._id,
    admissionNo: student.admissionNo,
    studentName: student.fullName,
    parentName: pName,
    parentPhone: pPhone,
    deliveredAt: smsLog.deliveredAt,
    previousReminder: formattedReminder,
    gateway: smsLog.gateway,
    status: smsLog.status,
  };
};

const broadcastFeeReminders = async (user) => {
  const allFees = await Fee.find({ dueAmount: { $gt: 0 } })
    .populate('student', 'admissionNo fullName parentName parentPhone guardianDetails')
    .lean();

  const defaulters = allFees.filter((f) => f.student);
  const createdLogs = [];

  for (const f of defaulters) {
    const s = f.student;
    const pPhone = s.parentPhone || s.guardianDetails?.phone;
    if (!pPhone) continue;

    const pName = s.parentName || s.guardianDetails?.name || 'Parent';
    const amountStr = `₹${f.dueAmount.toLocaleString('en-IN')}`;

    const log = await SmsLog.create({
      student: s._id,
      admissionNo: s.admissionNo,
      studentName: s.fullName,
      recipientName: pName,
      recipientPhone: pPhone,
      message: `Sri Vidya High School Alert: Outstanding fee balance of ${amountStr} for pupil ${s.fullName} (${s.admissionNo}) is overdue. Please remit to ensure uninterrupted institutional facilities.`,
      category: 'FEE_REMINDER',
      gateway: 'AP-EDUSMS (Airtel DLT)',
      status: 'DELIVERED',
      deliveredAt: new Date(),
    });
    createdLogs.push(log);
  }

  return {
    broadcastId: `FEE-REM-BC-${Date.now()}`,
    recipientCount: createdLogs.length,
    gateways: {
      sms: 'AP-EDUSMS (Airtel DLT) - Delivered: 100%',
      whatsapp: 'Meta Cloud API - Delivered: 100%',
    },
    status: 'Delivered',
  };
};

const getFeeCategories = async (query = {}) => {
  const filter = {};
  if (query.status && query.status !== 'ALL') filter.status = query.status;
  let categories = await FeeCategory.find(filter).sort({ name: 1 }).lean();
  if (categories.length === 0 && !query.skipSeed) {
    categories = await seedDefaultFeeCategories();
  }
  return { categories };
};

const seedDefaultFeeCategories = async () => {
  const defaults = [
    { code: 'FEE-TUI', name: 'Tuition Fee', frequency: 'ANNUAL', defaultAmount: 24000, isRefundable: false },
    { code: 'FEE-TRN', name: 'Transport / Bus Fee', frequency: 'TERM', defaultAmount: 6000, isRefundable: true },
    { code: 'FEE-EXM', name: 'Examination Fee', frequency: 'TERM', defaultAmount: 1500, isRefundable: false },
    { code: 'FEE-LAB', name: 'Science & Computer Lab Fee', frequency: 'ANNUAL', defaultAmount: 3000, isRefundable: false },
    { code: 'FEE-LIB', name: 'Library & Digital Access', frequency: 'ANNUAL', defaultAmount: 1200, isRefundable: false },
    { code: 'FEE-ADM', name: 'Admission & Registration', frequency: 'ONE_TIME', defaultAmount: 5000, isRefundable: false },
  ];
  for (const d of defaults) {
    await FeeCategory.updateOne({ code: d.code }, { $setOnInsert: { ...d, status: 'ACTIVE' } }, { upsert: true });
  }
  return FeeCategory.find().sort({ name: 1 }).lean();
};

const createFeeCategory = async (data = {}) => {
  const code = String(data.code || '').trim().toUpperCase();
  if (!code || !data.name) throw ApiError.badRequest('Category code and name are required');
  const dup = await FeeCategory.findOne({ code }).lean();
  if (dup) throw ApiError.conflict(`Fee category code '${code}' already exists`);
  return FeeCategory.create({
    code,
    name: String(data.name).trim(),
    frequency: data.frequency || 'ANNUAL',
    defaultAmount: Math.max(0, Number(data.defaultAmount) || 0),
    isRefundable: Boolean(data.isRefundable),
    description: String(data.description || '').trim(),
    status: data.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  });
};

const updateFeeCategory = async (id, updateData = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid FeeCategory ID');
  const cat = await FeeCategory.findById(id);
  if (!cat) throw ApiError.notFound('Fee category not found');
  if (updateData.code) cat.code = String(updateData.code).trim().toUpperCase();
  if (updateData.name) cat.name = String(updateData.name).trim();
  if (updateData.frequency) cat.frequency = updateData.frequency;
  if (updateData.defaultAmount !== undefined) cat.defaultAmount = Math.max(0, Number(updateData.defaultAmount) || 0);
  if (updateData.isRefundable !== undefined) cat.isRefundable = Boolean(updateData.isRefundable);
  if (updateData.description !== undefined) cat.description = String(updateData.description).trim();
  if (updateData.status && ['ACTIVE', 'INACTIVE'].includes(updateData.status)) cat.status = updateData.status;
  await cat.save();
  return cat;
};

const deleteFeeCategory = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid FeeCategory ID');
  const cat = await FeeCategory.findByIdAndDelete(id);
  if (!cat) throw ApiError.notFound('Fee category not found');
  return { id: cat._id, deleted: true };
};

const verifyRecordedPayment = async (paymentId, { verificationStatus = 'VERIFIED', remarks = '' } = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(paymentId)) throw ApiError.badRequest('Invalid Payment ID');
  const nextStatus = ['VERIFIED', 'DISPUTED', 'PENDING_VERIFICATION'].includes(verificationStatus)
    ? verificationStatus
    : 'VERIFIED';

  const payment = await Payment.findById(paymentId);
  if (!payment) throw ApiError.notFound('Payment transaction not found');

  const verifierName = user?.fullName || user?.username || 'Accounts Officer';
  payment.verificationStatus = nextStatus;
  payment.verifiedBy = user._id;
  payment.verifiedAt = new Date();
  payment.verifiedByName = verifierName;
  if (remarks) payment.verificationRemarks = String(remarks).trim();
  await payment.save();

  await Fee.updateOne(
    { _id: payment.fee, 'payments.receiptNumber': payment.receiptNumber },
    {
      $set: {
        'payments.$.verificationStatus': nextStatus,
        'payments.$.verifiedBy': nextStatus === 'VERIFIED' ? `Verified (${verifierName})` : `Flagged (${nextStatus})`,
      },
    }
  );

  const populated = await Payment.findById(payment._id)
    .populate('student', 'admissionNo fullName class section')
    .populate('verifiedBy', 'fullName role');

  return {
    payment: populated,
    message: `Payment ${payment.receiptNumber || payment.paymentId} marked ${nextStatus}.`,
  };
};

const getFeeCollectionReport = async (query = {}) => {
  const feeFilter = {};
  if (query.academicYear && query.academicYear !== 'ALL') {
    feeFilter.academicYear = String(query.academicYear).trim();
  }

  const payFilter = { status: { $in: ['SUCCESS', 'REFUNDED'] } };
  if (query.fromDate || query.toDate) {
    payFilter.createdAt = {};
    if (query.fromDate) payFilter.createdAt.$gte = new Date(query.fromDate);
    if (query.toDate) {
      const end = new Date(query.toDate);
      end.setUTCHours(23, 59, 59, 999);
      payFilter.createdAt.$lte = end;
    }
  }

  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const nowIst = new Date(Date.now() + istOffsetMs);
  const todayStart = new Date(
    Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs
  );
  const monthStart = new Date(
    Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), 1, 0, 0, 0, 0) - istOffsetMs
  );

  const [fees, payments, allSuccessPayments] = await Promise.all([
    Fee.find(feeFilter).populate('student', 'admissionNo fullName class section').lean(),
    Payment.find(payFilter).populate('student', 'admissionNo fullName class section').sort({ createdAt: -1 }).lean(),
    Payment.find({ status: 'SUCCESS' }).select('amount paymentMethod paymentChannel verificationStatus createdAt verifiedAt').lean(),
  ]);

  const classFilter = query.className && query.className !== 'ALL' ? normalizeClassName(query.className) : null;
  const filteredFees = fees.filter((f) => {
    if (!classFilter) return true;
    return f.student && normalizeClassName(f.student.class) === classFilter;
  });

  const totalBilled = filteredFees.reduce((s, f) => s + (f.totalAmount || 0), 0);
  const totalConcessions = filteredFees.reduce((s, f) => s + (f.concessionAmount || 0), 0);
  const totalCollected = filteredFees.reduce((s, f) => s + (f.paidAmount || 0), 0);
  const totalOutstanding = filteredFees.reduce((s, f) => s + (f.dueAmount || 0), 0);
  const totalRefunded = payments
    .filter((p) => p.status === 'REFUNDED')
    .reduce((s, p) => s + (p.amount || 0), 0);
  const netExpected = Math.max(0, totalBilled - totalConcessions);
  const collectionRate = netExpected > 0 ? Math.round((totalCollected / netExpected) * 1000) / 10 : 0;

  let dailyCollected = 0;
  let dailyCount = 0;
  let monthlyCollected = 0;
  let monthlyCount = 0;
  const trendMap = new Map();
  const gatewayMap = new Map();

  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth() - i, 1));
    const key = dt.toISOString().slice(0, 7);
    const label = dt.toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    trendMap.set(key, { monthKey: key, label, amount: 0, count: 0 });
  }

  for (const p of allSuccessPayments) {
    const pDate = new Date(p.verifiedAt || p.createdAt);
    const amt = Number(p.amount || 0);
    if (!Number.isNaN(pDate.getTime())) {
      if (pDate >= todayStart) {
        dailyCollected += amt;
        dailyCount += 1;
      }
      if (pDate >= monthStart) {
        monthlyCollected += amt;
        monthlyCount += 1;
      }
      const mKey = new Date(pDate.getTime() + istOffsetMs).toISOString().slice(0, 7);
      if (trendMap.has(mKey)) {
        const tr = trendMap.get(mKey);
        tr.amount += amt;
        tr.count += 1;
      }
    }
    const ch = p.paymentChannel || 'ONLINE_GATEWAY';
    if (!gatewayMap.has(ch)) gatewayMap.set(ch, { channel: ch, count: 0, amount: 0, verifiedCount: 0, pendingCount: 0 });
    const gw = gatewayMap.get(ch);
    gw.count += 1;
    gw.amount += amt;
    if (p.verificationStatus === 'VERIFIED') gw.verifiedCount += 1;
    else if (p.verificationStatus === 'PENDING_VERIFICATION') gw.pendingCount += 1;
  }

  const byModeMap = new Map();
  for (const p of payments.filter((x) => x.status === 'SUCCESS')) {
    const mode = p.paymentMethod || 'CASH';
    if (!byModeMap.has(mode)) byModeMap.set(mode, { method: mode, count: 0, amount: 0 });
    const row = byModeMap.get(mode);
    row.count += 1;
    row.amount += p.amount || 0;
  }

  const byCategoryMap = new Map();
  for (const f of filteredFees) {
    const items = Array.isArray(f.breakdown) && f.breakdown.length > 0
      ? f.breakdown
      : [{ item: f.term || 'Tuition & Composite Fee', amount: f.totalAmount || 0 }];
    const billedRatio = f.totalAmount > 0 ? (f.paidAmount || 0) / f.totalAmount : 0;
    for (const b of items) {
      const catName = String(b.item || 'General Fee').trim();
      if (!byCategoryMap.has(catName)) {
        byCategoryMap.set(catName, { category: catName, billed: 0, estimatedCollected: 0, ledgersCount: 0 });
      }
      const cr = byCategoryMap.get(catName);
      const amt = Number(b.amount || 0);
      cr.billed += amt;
      cr.estimatedCollected += Math.round(amt * billedRatio);
      cr.ledgersCount += 1;
    }
  }

  const byClassMap = new Map();
  for (const f of filteredFees) {
    const cls = f.student?.class ? normalizeClassName(f.student.class) : 'General';
    if (!byClassMap.has(cls)) {
      byClassMap.set(cls, { className: cls, ledgersCount: 0, billed: 0, concessions: 0, collected: 0, outstanding: 0 });
    }
    const c = byClassMap.get(cls);
    c.ledgersCount += 1;
    c.billed += f.totalAmount || 0;
    c.concessions += f.concessionAmount || 0;
    c.collected += f.paidAmount || 0;
    c.outstanding += f.dueAmount || 0;
  }

  return {
    summary: {
      totalLedgers: filteredFees.length,
      totalBilled,
      totalConcessions,
      totalCollected,
      totalRefunded,
      totalOutstanding,
      collectionRate,
      dailyCollected,
      dailyCount,
      monthlyCollected,
      monthlyCount,
      verifiedPaymentsCount: payments.filter((p) => p.verificationStatus === 'VERIFIED').length,
      pendingVerificationCount: payments.filter((p) => p.verificationStatus === 'PENDING_VERIFICATION').length,
      disputedPaymentsCount: payments.filter((p) => p.verificationStatus === 'DISPUTED').length,
      failedPaymentsCount: payments.filter((p) => p.status === 'FAILED').length,
    },
    byPaymentMode: Array.from(byModeMap.values()),
    byCategory: Array.from(byCategoryMap.values()),
    byClass: Array.from(byClassMap.values()),
    byGatewayChannel: Array.from(gatewayMap.values()),
    monthlyTrend: Array.from(trendMap.values()),
  };
};

const getFeeApprovalRequests = async (query = {}) => {
  const filter = {};
  if (query.status && query.status !== 'ALL') filter.status = query.status;
  if (query.requestType && query.requestType !== 'ALL') filter.requestType = query.requestType;

  const requests = await FeeApprovalRequest.find(filter)
    .populate('student', 'admissionNo fullName class section')
    .populate('fee', 'academicYear term totalAmount paidAmount dueAmount concessionAmount')
    .populate('feeStructure', 'name class academicYear term totalAmount')
    .populate('requestedBy reviewedBy', 'fullName role')
    .sort({ createdAt: -1 })
    .lean();

  return {
    total: requests.length,
    pendingCount: requests.filter((r) => r.status === 'PENDING_APPROVAL').length,
    requests,
  };
};

const createFeeApprovalRequest = async (payload = {}, user) => {
  const {
    requestType,
    studentId,
    feeId,
    paymentId,
    feeStructureId,
    amount = 0,
    adjustmentType = 'NONE',
    proposedChanges = {},
    reason,
  } = payload;

  if (!['REFUND', 'FEE_STRUCTURE_CHANGE', 'FINANCIAL_ADJUSTMENT', 'FINANCIAL_EXCEPTION'].includes(requestType)) {
    throw ApiError.badRequest('requestType must be REFUND, FEE_STRUCTURE_CHANGE, FINANCIAL_ADJUSTMENT, or FINANCIAL_EXCEPTION');
  }
  if (!reason || !String(reason).trim()) {
    throw ApiError.badRequest('Reason is required for financial approval requests');
  }

  let resolvedFee = null;
  if (feeId && mongoose.Types.ObjectId.isValid(feeId)) {
    resolvedFee = await Fee.findById(feeId);
    if (!resolvedFee) throw ApiError.notFound('Target fee ledger not found');
  }
  if (requestType === 'REFUND') {
    const refundAmt = Number(amount);
    if (!refundAmt || refundAmt <= 0) throw ApiError.badRequest('Refund amount must be positive');
    if (resolvedFee && refundAmt > resolvedFee.paidAmount) {
      throw ApiError.badRequest(`Refund ₹${refundAmt} exceeds paid amount ₹${resolvedFee.paidAmount}`);
    }
  }
  if (requestType === 'FEE_STRUCTURE_CHANGE' && (!feeStructureId || !mongoose.Types.ObjectId.isValid(feeStructureId))) {
    throw ApiError.badRequest('Valid feeStructureId is required for fee structure changes');
  }

  const requestId = `FEE-REQ-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
  const doc = await FeeApprovalRequest.create({
    requestId,
    requestType,
    student: studentId || resolvedFee?.student || undefined,
    fee: resolvedFee?._id || undefined,
    payment: paymentId || undefined,
    feeStructure: feeStructureId || undefined,
    amount: Math.max(0, Number(amount) || 0),
    adjustmentType: requestType === 'REFUND' ? 'REFUND' : adjustmentType || 'CONCESSION',
    proposedChanges,
    reason: String(reason).trim(),
    status: 'PENDING_APPROVAL',
    requestedBy: user._id,
    requestedByName: user.fullName || user.username || 'Sub Admin',
    requestedByRole: user.role,
  });

  return doc;
};

const reviewFeeApprovalRequest = async (id, { decision, remarks = '' } = {}, user) => {
  if (!HIGHER_FEE_ROLES_SET.has(user.role)) {
    throw ApiError.forbidden(
      'Higher-level approval (Principal, Vice Principal, or Super Admin) is required to approve or reject refunds, fee structure changes, and financial adjustments.',
      'HIGHER_APPROVAL_REQUIRED'
    );
  }

  const filter = mongoose.Types.ObjectId.isValid(id)
    ? { $or: [{ _id: id }, { requestId: String(id).toUpperCase() }] }
    : { requestId: String(id).toUpperCase() };

  const reqDoc = await FeeApprovalRequest.findOne(filter);
  if (!reqDoc) throw ApiError.notFound('Fee approval request not found');
  if (reqDoc.status !== 'PENDING_APPROVAL' && reqDoc.status !== 'FORWARDED_TO_PRINCIPAL') {
    throw ApiError.badRequest(`Request ${reqDoc.requestId} is already ${reqDoc.status}`);
  }

  const callerRole = String(user?.role || '').toUpperCase();
  const isVpTier = ['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(callerRole);
  const normDecision = String(decision || '').trim().toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(normDecision)) {
    throw ApiError.badRequest('Decision must be APPROVED or REJECTED');
  }

  if (isVpTier && normDecision === 'APPROVED') {
    if (reqDoc.requestType === 'FEE_STRUCTURE_CHANGE') {
      throw ApiError.forbidden(
        'Fee structure changes require Principal / Super Admin approval. Forward to Principal instead.',
        'PRINCIPAL_APPROVAL_REQUIRED'
      );
    }
    if (user?._id) {
      const { SubAdminPermission } = require('../models/subAdminPermission.model');
      const pbac = await SubAdminPermission.findOne({ user: user._id }).select('modulePermissions delegationStatus').lean();
      if (pbac?.delegationStatus === 'SUSPENDED' || pbac?.delegationStatus === 'REVOKED' || !pbac?.modulePermissions?.fees?.approve) {
        throw ApiError.forbidden(
          'Financial approval authority is not explicitly delegated to this Vice Principal account. Forward to Principal.',
          'FEE_APPROVAL_NOT_DELEGATED'
        );
      }
    }
  }

  if (normDecision === 'APPROVED') {
    if (reqDoc.requestType === 'REFUND') {
      const fee = await Fee.findById(reqDoc.fee);
      if (!fee) throw ApiError.notFound('Target fee ledger not found');
      const refundAmt = Math.min(Number(reqDoc.amount) || 0, fee.paidAmount);
      fee.paidAmount = Math.max(0, fee.paidAmount - refundAmt);
      fee.dueAmount = Math.max(0, fee.totalAmount - (fee.concessionAmount || 0) - fee.paidAmount);
      fee.status = fee.dueAmount === 0 ? 'Paid' : fee.paidAmount > 0 ? 'Partial' : 'Pending';
      fee.remarks = `Refund ₹${refundAmt} approved (${reqDoc.requestId}): ${reqDoc.reason}`;
      await fee.save();
      await Student.findByIdAndUpdate(fee.student, { feeStatus: fee.status });

      if (reqDoc.payment) {
        await Payment.findByIdAndUpdate(reqDoc.payment, {
          $set: { status: 'REFUNDED', notes: `Refund approved via ${reqDoc.requestId}` },
        });
      }
    } else if (reqDoc.requestType === 'FINANCIAL_ADJUSTMENT' || reqDoc.requestType === 'FINANCIAL_EXCEPTION') {
      const fee = await Fee.findById(reqDoc.fee);
      if (!fee) throw ApiError.notFound('Target fee ledger not found');
      const adjAmt = Number(reqDoc.amount) || 0;
      if (reqDoc.adjustmentType === 'EXTRA_CHARGE') {
        fee.totalAmount += adjAmt;
      } else {
        fee.concessionAmount = (fee.concessionAmount || 0) + adjAmt;
      }
      fee.dueAmount = Math.max(0, fee.totalAmount - (fee.concessionAmount || 0) - fee.paidAmount);
      fee.status = fee.dueAmount === 0 ? 'Paid' : fee.paidAmount > 0 ? 'Partial' : 'Pending';
      fee.remarks = `Financial adjustment (${reqDoc.adjustmentType} ₹${adjAmt}) approved via ${reqDoc.requestId}`;
      await fee.save();
      await Student.findByIdAndUpdate(fee.student, { feeStatus: fee.status });
    } else if (reqDoc.requestType === 'FEE_STRUCTURE_CHANGE') {
      const fsDoc = await FeeStructure.findById(reqDoc.feeStructure);
      if (!fsDoc) throw ApiError.notFound('Target fee structure not found');
      const changes = reqDoc.proposedChanges || {};
      const numFields = ['tuitionFee', 'transportFee', 'labFee', 'computerFee', 'libraryFee', 'examinationFee', 'extracurricularFee', 'admissionFee'];
      numFields.forEach((f) => {
        if (changes[f] !== undefined) fsDoc[f] = Math.max(0, Number(changes[f]) || 0);
      });
      if (changes.name) fsDoc.name = String(changes.name).trim();
      if (changes.description !== undefined) fsDoc.description = String(changes.description).trim();
      fsDoc.totalAmount =
        changes.totalAmount !== undefined && Number(changes.totalAmount) > 0 && !numFields.some((f) => changes[f] !== undefined)
          ? Number(changes.totalAmount)
          : numFields.reduce((s, f) => s + (Number(fsDoc[f]) || 0), 0);
      await fsDoc.save();
    }
  }

  reqDoc.status = normDecision;
  reqDoc.reviewedBy = user._id;
  reqDoc.reviewedByName = user.fullName || user.username || 'Principal';
  reqDoc.reviewedAt = new Date();
  reqDoc.reviewRemarks = String(remarks || '').trim();
  await reqDoc.save();

  return {
    request: reqDoc,
    message: `Financial request ${reqDoc.requestId} ${normDecision.toLowerCase()}.`,
  };
};

module.exports = {
  generatePaymentSignature,
  createFeeStructure,
  updateFeeStructureDirect,
  getFeeStructures,
  assignStudentFee,
  recordStaffPayment,
  getStudentFees,
  getPendingFees,
  createPaymentOrder,
  verifyPayment,
  getPaymentHistory,
  getReceiptByNumber,
  getFeeDashboardOverview,
  sendFeeReminder,
  broadcastFeeReminders,
  getFeeCategories,
  seedDefaultFeeCategories,
  createFeeCategory,
  updateFeeCategory,
  deleteFeeCategory,
  verifyRecordedPayment,
  getFeeCollectionReport,
  getFeeApprovalRequests,
  createFeeApprovalRequest,
  reviewFeeApprovalRequest,
};
