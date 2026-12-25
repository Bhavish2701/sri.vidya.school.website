const { Notification } = require('../models/notification.model');

const NOTIFICATION_TRIGGER_EVENTS = [
  'APPLICATION_SUBMITTED',
  'ADMISSION_STATUS_UPDATED',
  'DOCUMENT_REJECTED',
  'ADMISSION_APPROVED',
  'ACCOUNTS_PROVISIONED',
  'ATTENDANCE_RECORDED',
  'HOMEWORK_PUBLISHED',
  'EXAM_SCHEDULE_PUBLISHED',
  'RESULT_PUBLISHED',
  'FEE_PAYMENT_VERIFIED',
  'LEAVE_SUBMITTED',
  'LEAVE_DECISION_UPDATED',
  'CERTIFICATE_STATUS_UPDATED',
  'NOTICE_PUBLISHED',
  'APPOINTMENT_UPDATED',
];

function getConfiguredChannels() {
  const channels = ['IN_APP'];
  if (process.env.ENABLE_EMAIL_NOTIFICATIONS === 'true') channels.push('EMAIL');
  if (process.env.ENABLE_SMS_NOTIFICATIONS === 'true') channels.push('SMS');
  if (process.env.ENABLE_WHATSAPP_NOTIFICATIONS === 'true') channels.push('WHATSAPP');
  return channels;
}

const dispatchApplicationSubmitted = async ({ application, channel }) => {
  if (!application || !application.applicationNumber || !application._id) {
    throw new Error('Rule 22.3 Violation: Cannot dispatch notification before application record is committed.');
  }
  const activeChannels = getConfiguredChannels();
  const channelLabel = channel || activeChannels.join(', ');

  const [parentNoti] = await Promise.all([
    Notification.create({
      title: `Application Submitted: ${application.applicationNumber}`,
      message: `Dear ${application.parentName}, the admission application for ${application.studentName} (Class ${application.applyingClass}) has been officially registered with reference number ${application.applicationNumber}.`,
      type: 'ADMISSION_UPDATE',
      scope: 'PRIVATE',
      recipientRole: 'PARENT',
      recipientPhone: application.phone,
      recipientEmail: application.email,
      applicationNumber: application.applicationNumber,
      metadata: {
        event: 'APPLICATION_SUBMITTED',
        applicationId: application._id.toString(),
        applicationNumber: application.applicationNumber,
        channels: activeChannels,
        channel: channelLabel,
        dispatchedAt: new Date(),
      },
    }),
    Notification.create({
      title: `New Admission Application: ${application.applicationNumber}`,
      message: `Applicant ${application.studentName} applied for Class ${application.applyingClass}. Guardian: ${application.parentName} (${application.phone}).`,
      type: 'ADMISSION_UPDATE',
      scope: 'INSTITUTIONAL',
      recipientRole: 'OFFICE',
      applicationNumber: application.applicationNumber,
      metadata: {
        event: 'APPLICATION_SUBMITTED',
        applicationId: application._id.toString(),
        applicationNumber: application.applicationNumber,
        channels: activeChannels,
        dispatchedAt: new Date(),
      },
    }).catch(() => null),
  ]);

  return {
    dispatched: true,
    notificationId: parentNoti._id,
    event: 'APPLICATION_SUBMITTED',
    channel: channelLabel,
    channels: activeChannels,
    recipient: application.phone,
    status: 'COMMITTED_AND_DISPATCHED',
  };
};

const dispatchAdmissionStatusUpdated = async ({ application, status, remarks = '' }) => {
  if (!application || !application._id) return null;
  const activeChannels = getConfiguredChannels();
  const norm = String(status || application.status || '').toUpperCase();
  const notification = await Notification.create({
    title: `Admission Update (${application.applicationNumber}): ${norm.replace(/_/g, ' ')}`,
    message: `Admission application ${application.applicationNumber} for ${application.studentName} (Class ${application.applyingClass}) is now ${norm.replace(/_/g, ' ')}.${remarks ? ` Note: ${remarks}` : ''}`,
    type: 'ADMISSION_UPDATE',
    scope: 'PRIVATE',
    recipientRole: 'PARENT',
    recipientUser: application.parentUser || undefined,
    recipientId: application.parentUser || undefined,
    recipientPhone: application.phone,
    recipientEmail: application.email,
    applicationNumber: application.applicationNumber,
    metadata: {
      event: 'ADMISSION_STATUS_UPDATED',
      status: norm,
      applicationId: application._id.toString(),
      applicationNumber: application.applicationNumber,
      channels: activeChannels,
      dispatchedAt: new Date(),
    },
  });
  return notification;
};

const dispatchDocumentRejected = async ({
  application,
  documentName,
  rejectionReason,
  reviewer = 'Admissions Verification Desk',
  channel,
}) => {
  if (!application || !application._id) {
    throw new Error('Rule 22.3 Violation: Cannot dispatch rejection notification without committed application.');
  }
  if (!rejectionReason || !rejectionReason.trim()) {
    throw new Error('Rule 22.3 Violation: Document rejection notification requires an explicit rejection reason.');
  }
  const activeChannels = getConfiguredChannels();
  const channelLabel = channel || activeChannels.join(', ');

  const notification = await Notification.create({
    title: `Document Resubmission Required: ${application.applicationNumber}`,
    message: `Dear Parent, the submitted document "${documentName}" for application ${application.applicationNumber} was not approved by ${reviewer}. Reason: "${rejectionReason}". Please upload a verified copy.`,
    type: 'ADMISSION_UPDATE',
    scope: 'PRIVATE',
    recipientRole: 'PARENT',
    recipientPhone: application.phone,
    recipientEmail: application.email,
    applicationNumber: application.applicationNumber,
    metadata: {
      event: 'DOCUMENT_REJECTED',
      applicationId: application._id.toString(),
      applicationNumber: application.applicationNumber,
      documentName,
      rejectionReason,
      reviewer,
      channels: activeChannels,
      channel: channelLabel,
      dispatchedAt: new Date(),
    },
  });

  return {
    dispatched: true,
    notificationId: notification._id,
    event: 'DOCUMENT_REJECTED',
    channel: channelLabel,
    recipient: application.phone,
    status: 'COMMITTED_AND_DISPATCHED',
  };
};

const dispatchAdmissionApproved = async ({
  application,
  classOffered,
  approvedBy = 'Principal / Vice Principal',
  offerValidityDays = 10,
  channel,
}) => {
  if (!application || application.status !== 'APPROVED') {
    throw new Error(
      `Rule 22.3 Violation: Cannot dispatch admission approval notification when application status is '${application?.status || 'UNKNOWN'}'. Status must be 'APPROVED'.`
    );
  }
  const activeChannels = getConfiguredChannels();
  const channelLabel = channel || activeChannels.join(', ');

  const notification = await Notification.create({
    title: `Admission Offer Issued: ${application.applicationNumber}`,
    message: `Congratulations! Formal admission offer has been approved by ${approvedBy} for ${application.studentName} in Class ${classOffered || application.applyingClass}. Please complete fee remittance within ${offerValidityDays} days.`,
    type: 'ADMISSION_UPDATE',
    scope: 'PRIVATE',
    recipientRole: 'PARENT',
    recipientId: application.parentUser || undefined,
    recipientPhone: application.phone,
    recipientEmail: application.email,
    applicationNumber: application.applicationNumber,
    metadata: {
      event: 'ADMISSION_APPROVED',
      applicationId: application._id.toString(),
      applicationNumber: application.applicationNumber,
      classOffered: classOffered || application.applyingClass,
      approvedBy,
      validityDays: offerValidityDays,
      channels: activeChannels,
      channel: channelLabel,
      dispatchedAt: new Date(),
    },
  });

  return {
    dispatched: true,
    notificationId: notification._id,
    event: 'ADMISSION_APPROVED',
    channel: channelLabel,
    recipient: application.phone,
    status: 'COMMITTED_AND_DISPATCHED',
  };
};

const dispatchAccountsProvisioned = async ({ student, studentUserId = null, parentUserId = null }) => {
  if (!student) return;
  const activeChannels = getConfiguredChannels();
  const ops = [];
  if (studentUserId) {
    ops.push(
      Notification.create({
        title: `Student Portal Activated (${student.admissionNo})`,
        message: `Welcome ${student.fullName}! Your Student Portal for Class ${student.class}-${student.section || 'A'} is now active.`,
        type: 'ADMISSION_UPDATE',
        scope: 'PRIVATE',
        recipientUser: studentUserId,
        recipientId: studentUserId,
        recipientRole: 'STUDENT',
        metadata: { event: 'ACCOUNTS_PROVISIONED', studentId: String(student._id), channels: activeChannels },
      }).catch(() => null)
    );
  }
  if (parentUserId) {
    ops.push(
      Notification.create({
        title: `Parent Portal Linked to ${student.fullName}`,
        message: `Your Parent Portal is linked to ${student.fullName} (Adm No: ${student.admissionNo}, Class ${student.class}-${student.section || 'A'}).`,
        type: 'ADMISSION_UPDATE',
        scope: 'PRIVATE',
        recipientUser: parentUserId,
        recipientId: parentUserId,
        recipientRole: 'PARENT',
        metadata: { event: 'ACCOUNTS_PROVISIONED', studentId: String(student._id), channels: activeChannels },
      }).catch(() => null)
    );
  }
  if (ops.length > 0) await Promise.all(ops);
};

const dispatchAttendanceRecorded = async ({ records = [], matchedStudents = [], className, section, date, session }) => {
  if (!Array.isArray(records) || records.length === 0) return;
  const activeChannels = getConfiguredChannels();
  const stuMap = new Map((matchedStudents || []).map((s) => [String(s._id), s]));
  const dateLabel = date ? new Date(date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const ops = [];

  for (const rec of records) {
    const stu = stuMap.get(String(rec.studentId));
    if (!stu) continue;
    const status = String(rec.status || 'PRESENT').toUpperCase();
    // Notify student & parent in-app (especially critical for ABSENT / LEAVE / LATE, also logs summary)
    const msg = `Attendance marked ${status} for ${stu.fullName} (Class ${className}-${section}) on ${dateLabel} (${session}).`;
    const type = status === 'ABSENT' || status === 'LATE' ? 'ALERT' : 'CLASS_UPDATE';
    if (stu.user) {
      ops.push(
        Notification.create({
          title: `Attendance ${status}: ${dateLabel}`,
          message: msg,
          type,
          scope: 'PRIVATE',
          recipientUser: stu.user,
          recipientId: stu.user,
          recipientRole: 'STUDENT',
          metadata: { event: 'ATTENDANCE_RECORDED', status, date: dateLabel, session, channels: activeChannels },
        }).catch(() => null)
      );
    }
    if (stu.parentUser) {
      ops.push(
        Notification.create({
          title: `${stu.fullName} — Attendance ${status} (${dateLabel})`,
          message: msg,
          type,
          scope: 'PRIVATE',
          recipientUser: stu.parentUser,
          recipientId: stu.parentUser,
          recipientRole: 'PARENT',
          metadata: { event: 'ATTENDANCE_RECORDED', studentId: String(stu._id), status, date: dateLabel, session, channels: activeChannels },
        }).catch(() => null)
      );
    }
  }
  if (ops.length > 0) await Promise.all(ops);
};

const dispatchHomeworkPublished = async ({ assignment }) => {
  if (!assignment) return null;
  const activeChannels = getConfiguredChannels();
  const dueStr = assignment.dueDate ? new Date(assignment.dueDate).toISOString().slice(0, 10) : 'Scheduled';
  return Notification.create({
    title: `New Homework: ${assignment.title} (${assignment.subject || 'Subject'})`,
    message: `Homework assigned for Class ${assignment.class}-${assignment.section || 'A'}. Due Date: ${dueStr}.`,
    type: 'CLASS_UPDATE',
    scope: 'INSTITUTIONAL',
    recipientRole: 'STUDENT',
    targetClass: assignment.class,
    targetSection: assignment.section || 'ALL',
    metadata: {
      event: 'HOMEWORK_PUBLISHED',
      assignmentId: String(assignment._id),
      channels: activeChannels,
    },
  }).catch(() => null);
};

const dispatchExamSchedulePublished = async ({ exam, schedule }) => {
  if (!exam || !schedule) return;
  const activeChannels = getConfiguredChannels();
  const dateStr = schedule.examDate ? new Date(schedule.examDate).toISOString().slice(0, 10) : '';
  const msg = `${exam.name}: ${schedule.subject} for Class ${schedule.class}${schedule.section && schedule.section !== 'ALL' ? `-${schedule.section}` : ''} scheduled on ${dateStr} (${schedule.startTime || ''}–${schedule.endTime || ''}).`;
  await Promise.all([
    Notification.create({
      title: `Exam Schedule: ${exam.name} (${schedule.subject})`,
      message: msg,
      type: 'ANNOUNCEMENT',
      scope: 'INSTITUTIONAL',
      recipientRole: 'STUDENT',
      targetClass: schedule.class,
      targetSection: schedule.section || 'ALL',
      metadata: { event: 'EXAM_SCHEDULE_PUBLISHED', examId: String(exam._id), channels: activeChannels },
    }).catch(() => null),
    Notification.create({
      title: `Exam Schedule: ${exam.name} (${schedule.subject})`,
      message: msg,
      type: 'ANNOUNCEMENT',
      scope: 'INSTITUTIONAL',
      recipientRole: 'PARENT',
      targetClass: schedule.class,
      targetSection: schedule.section || 'ALL',
      metadata: { event: 'EXAM_SCHEDULE_PUBLISHED', examId: String(exam._id), channels: activeChannels },
    }).catch(() => null),
  ]);
};

const dispatchFeePaymentVerified = async ({
  payment,
  receiptNumber,
  student,
  channel,
}) => {
  if (!payment || payment.status !== 'SUCCESS') {
    throw new Error(
      `Rule 22.3 Violation: Cannot dispatch fee payment receipt before transaction verification succeeds. Current status: '${payment?.status || 'UNKNOWN'}'.`
    );
  }
  const activeChannels = getConfiguredChannels();
  const channelLabel = channel || activeChannels.join(', ');
  const studentName = student?.fullName || student?.name || 'Student';
  const parentPhone = student?.parentPhone || student?.phone || payment?.phone || '';
  const recNo = receiptNumber || payment.receiptNumber || payment.orderId;

  const [notification] = await Promise.all([
    Notification.create({
      title: `Payment Receipt Issued: ${recNo}`,
      message: `Fee payment of ₹${payment.amount} for ${studentName} has been verified and credited. Official Receipt: ${recNo}. Thank you!`,
      type: 'ALERT',
      scope: 'PRIVATE',
      recipientUser: student?.parentUser || undefined,
      recipientId: student?.parentUser || undefined,
      recipientRole: 'PARENT',
      recipientPhone: parentPhone,
      metadata: {
        event: 'FEE_PAYMENT_VERIFIED',
        paymentId: payment._id?.toString() || payment.orderId,
        receiptNumber: recNo,
        amount: payment.amount,
        channels: activeChannels,
        channel: channelLabel,
        dispatchedAt: new Date(),
      },
    }),
    Notification.create({
      title: `Fee Payment Verified: ${studentName} (${recNo})`,
      message: `Payment of ₹${payment.amount} verified and receipt ${recNo} issued for ${studentName}.`,
      type: 'ALERT',
      scope: 'INSTITUTIONAL',
      recipientRole: 'OFFICE',
      metadata: {
        event: 'FEE_PAYMENT_VERIFIED',
        paymentId: payment._id?.toString() || payment.orderId,
        receiptNumber: recNo,
        amount: payment.amount,
        channels: activeChannels,
      },
    }).catch(() => null),
  ]);

  return {
    dispatched: true,
    notificationId: notification._id,
    event: 'FEE_PAYMENT_VERIFIED',
    channel: channelLabel,
    channels: activeChannels,
    recipient: parentPhone,
    status: 'COMMITTED_AND_DISPATCHED',
  };
};

const dispatchResultPublished = async ({
  exam,
  classSection,
  term = 'Term 1 / SA-1',
  publishedBy = 'Principal',
  channel,
}) => {
  if (!exam || !exam.isPublished) {
    throw new Error('Rule 22.3 Violation: Cannot dispatch examination results notification before results are officially published.');
  }
  const activeChannels = getConfiguredChannels();
  const channelLabel = channel || activeChannels.join(', ');
  const msg = `Official examination results for ${term} (Class ${classSection}) have been validated and published by ${publishedBy}. Report cards are now accessible in student and parent accounts.`;

  const [parentNotification] = await Promise.all([
    Notification.create({
      title: `Examination Results Published: ${term} (Class ${classSection})`,
      message: msg,
      type: 'ANNOUNCEMENT',
      scope: 'INSTITUTIONAL',
      recipientRole: 'PARENT',
      metadata: {
        event: 'RESULT_PUBLISHED',
        examId: exam._id?.toString() || exam.id,
        classSection,
        term,
        publishedBy,
        channels: activeChannels,
        channel: channelLabel,
        dispatchedAt: new Date(),
      },
    }),
    Notification.create({
      title: `Examination Results Published: ${term}`,
      message: msg,
      type: 'ANNOUNCEMENT',
      scope: 'INSTITUTIONAL',
      recipientRole: 'STUDENT',
      metadata: {
        event: 'RESULT_PUBLISHED',
        examId: exam._id?.toString() || exam.id,
        classSection,
        term,
        publishedBy,
        channels: activeChannels,
        dispatchedAt: new Date(),
      },
    }).catch(() => null),
  ]);

  return {
    dispatched: true,
    notificationId: parentNotification._id,
    event: 'RESULT_PUBLISHED',
    channel: channelLabel,
    channels: activeChannels,
    classSection,
    status: 'COMMITTED_AND_DISPATCHED',
  };
};

const dispatchCertificateStatusUpdated = async ({ certificate, student = null, actorName = 'School Administration' }) => {
  if (!certificate) return;
  const activeChannels = getConfiguredChannels();
  const targets = new Set();
  if (certificate.requestedBy) targets.add(String(certificate.requestedBy));
  if (student?.parentUser) targets.add(String(student.parentUser));
  if (student?.user) targets.add(String(student.user));

  const title = `Certificate ${certificate.status}: ${certificate.certificateType} (${certificate.requestId})`;
  const message = `${certificate.certificateType} request ${certificate.requestId} for ${certificate.studentName || 'Student'} is now ${certificate.status}${certificate.certificateNumber ? ` (Cert No: ${certificate.certificateNumber})` : ''}. Updated by ${actorName}.`;

  const ops = Array.from(targets).map((uid) =>
    Notification.create({
      title,
      message,
      type: 'GENERAL',
      scope: 'PRIVATE',
      recipientUser: uid,
      recipientId: uid,
      recipientRole: uid === String(student?.user) ? 'STUDENT' : 'PARENT',
      metadata: {
        event: 'CERTIFICATE_STATUS_UPDATED',
        requestId: certificate.requestId,
        status: certificate.status,
        certificateNumber: certificate.certificateNumber || '',
        channels: activeChannels,
      },
    }).catch(() => null)
  );
  if (ops.length > 0) await Promise.all(ops);
};

const dispatchAppointmentUpdated = async ({ appointment }) => {
  if (!appointment) return null;
  const activeChannels = getConfiguredChannels();
  return Notification.create({
    title: `Appointment ${appointment.status}: ${appointment.appointmentId}`,
    message: `Your campus appointment request (${appointment.appointmentId}) with ${appointment.facultyName || appointment.hostRole || 'School Administration'} on ${appointment.date ? new Date(appointment.date).toISOString().slice(0, 10) : ''} (${appointment.time || ''}) is now ${appointment.status}.${appointment.decisionNote ? ` Note: ${appointment.decisionNote}` : ''}`,
    type: 'ALERT',
    scope: 'PRIVATE',
    recipientUser: appointment.createdBy || undefined,
    recipientId: appointment.createdBy || undefined,
    recipientRole: 'PARENT',
    recipientPhone: appointment.parentPhone || '',
    recipientEmail: appointment.visitorEmail || '',
    metadata: {
      event: 'APPOINTMENT_UPDATED',
      appointmentId: appointment.appointmentId,
      status: appointment.status,
      channels: activeChannels,
    },
  }).catch(() => null);
};

module.exports = {
  NOTIFICATION_TRIGGER_EVENTS,
  getConfiguredChannels,
  dispatchApplicationSubmitted,
  dispatchAdmissionStatusUpdated,
  dispatchDocumentRejected,
  dispatchAdmissionApproved,
  dispatchAccountsProvisioned,
  dispatchAttendanceRecorded,
  dispatchHomeworkPublished,
  dispatchExamSchedulePublished,
  dispatchFeePaymentVerified,
  dispatchResultPublished,
  dispatchCertificateStatusUpdated,
  dispatchAppointmentUpdated,
};
