const express = require('express');
const mongoose = require('mongoose');
const crypto = require('crypto');
const router = express.Router();

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const { ContactEnquiry, ENQUIRY_CATEGORIES, ENQUIRY_TYPES, ENQUIRY_STATUSES } = require('../models/contactEnquiry.model');
const { CareerApplication } = require('../models/careerApplication.model');
const { Appointment } = require('../models/appointment.model');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');

/**
 * Submit a public contact or parent enquiry from /contact
 * POST /api/v1/contact/enquiries
 */
router.post(
  '/enquiries',
  asyncHandler(async (req, res) => {
    const fullName = String(req.body.fullName || '').trim();
    const phone = String(req.body.phone || '').replace(/[^\d+\-\s()]/g, '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const category = String(req.body.category || 'General Enquiry').trim();
    const subject = String(req.body.subject || '').trim();
    const message = String(req.body.message || '').trim();

    if (fullName.length < 2) {
      throw new ApiError(422, 'Full Name must be at least 2 characters');
    }
    if (phone.replace(/\D/g, '').length < 10) {
      throw new ApiError(422, 'Valid 10-digit Mobile Number is required');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(422, 'Please provide a valid Email Address');
    }
    if (!ENQUIRY_CATEGORIES.includes(category)) {
      throw new ApiError(422, 'Invalid Enquiry Category selected');
    }
    if (subject.length < 3) {
      throw new ApiError(422, 'Subject must be at least 3 characters');
    }
    if (message.length < 5) {
      throw new ApiError(422, 'Message must be at least 5 characters');
    }

    const inferType =
      category === 'Admission Enquiry'
        ? 'ADMISSION_ENQUIRY'
        : category === 'Campus Visit'
        ? 'CAMPUS_VISIT'
        : category === 'Parent Enquiry'
        ? 'PARENT_ENQUIRY'
        : 'GENERAL_ENQUIRY';

    const enquiryRef = `ENQ-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const payload = {
      enquiryRef,
      enquiryType: inferType,
      fullName,
      phone,
      email,
      category,
      subject,
      message,
      status: 'NEW',
    };

    let record = payload;
    let persisted = false;
    if (mongoose.connection.readyState === 1) {
      record = await ContactEnquiry.create(payload);
      persisted = true;
    }

    return sendSuccess(
      res,
      {
        enquiryRef: record.enquiryRef,
        fullName: record.fullName,
        category: record.category,
        subject: record.subject,
        status: record.status,
        persisted,
      },
      `Enquiry submitted successfully. Reference ID: ${record.enquiryRef}`,
      201
    );
  })
);

/**
 * Retrieve submitted public & walk-in enquiries for school management
 * GET /api/v1/contact/enquiries
 */
router.get(
  '/enquiries',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status && req.query.status !== 'ALL') filter.status = req.query.status;
    if (req.query.category && req.query.category !== 'ALL') filter.category = req.query.category;
    if (req.query.enquiryType && req.query.enquiryType !== 'ALL') filter.enquiryType = req.query.enquiryType;
    let enquiries = await ContactEnquiry.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim().toLowerCase();
      enquiries = enquiries.filter((e) =>
        `${e.enquiryRef || ''} ${e.fullName || ''} ${e.phone || ''} ${e.studentName || ''} ${e.subject || ''} ${e.message || ''}`
          .toLowerCase()
          .includes(q)
      );
    }
    return sendSuccess(res, enquiries, 'Contact enquiries retrieved successfully', 200);
  })
);

/**
 * Staff / Sub Admin creates walk-in / phone Admission Enquiry, Parent Enquiry, or Campus Visit Enquiry
 * POST /api/v1/contact/enquiries/staff
 */
router.post(
  '/enquiries/staff',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const fullName = String(req.body.fullName || '').trim();
    const phone = String(req.body.phone || '').trim();
    const enquiryType = ENQUIRY_TYPES.includes(req.body.enquiryType) ? req.body.enquiryType : 'ADMISSION_ENQUIRY';
    const category =
      req.body.category && ENQUIRY_CATEGORIES.includes(req.body.category)
        ? req.body.category
        : enquiryType === 'CAMPUS_VISIT'
        ? 'Campus Visit'
        : enquiryType === 'PARENT_ENQUIRY'
        ? 'Parent Enquiry'
        : 'Admission Enquiry';

    if (fullName.length < 2 || phone.length < 8 || !req.body.subject || !req.body.message) {
      throw new ApiError(422, 'fullName, phone, subject, and message are required');
    }

    const enquiryRef = `ENQ-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const doc = await ContactEnquiry.create({
      enquiryRef,
      enquiryType,
      fullName,
      phone,
      email: String(req.body.email || '').trim().toLowerCase(),
      studentName: String(req.body.studentName || '').trim(),
      applyingClass: String(req.body.applyingClass || '').trim(),
      preferredVisitDate: req.body.preferredVisitDate ? new Date(req.body.preferredVisitDate) : null,
      preferredVisitTime: String(req.body.preferredVisitTime || '').trim(),
      category,
      subject: String(req.body.subject).trim(),
      message: String(req.body.message).trim(),
      priority: ['NORMAL', 'HIGH', 'URGENT'].includes(req.body.priority) ? req.body.priority : 'NORMAL',
      assignedToName: req.body.assignedToName || req.user.fullName || req.user.username || 'Admissions Desk',
      status: 'NEW',
    });

    return sendSuccess(res, doc, `Enquiry ${doc.enquiryRef} logged successfully`, 201);
  })
);

/**
 * Update enquiry status / priority / assignee
 * PATCH /api/v1/contact/enquiries/:id/status
 */
router.patch(
  '/enquiries/:id/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const doc = await ContactEnquiry.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Enquiry not found');
    if (req.body.status && ENQUIRY_STATUSES.includes(req.body.status)) doc.status = req.body.status;
    if (req.body.priority && ['NORMAL', 'HIGH', 'URGENT'].includes(req.body.priority)) doc.priority = req.body.priority;
    if (req.body.assignedToName !== undefined) doc.assignedToName = String(req.body.assignedToName).trim();
    await doc.save();
    return sendSuccess(res, doc, 'Enquiry status updated', 200);
  })
);

/**
 * Record an enquiry follow-up interaction
 * POST /api/v1/contact/enquiries/:id/follow-ups
 */
router.post(
  '/enquiries/:id/follow-ups',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const doc = await ContactEnquiry.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Enquiry not found');
    const note = String(req.body.note || '').trim();
    if (!note) throw ApiError.badRequest('Follow-up note is required');

    const statusAfter =
      req.body.statusAfter && ENQUIRY_STATUSES.includes(req.body.statusAfter)
        ? req.body.statusAfter
        : 'FOLLOW_UP_SCHEDULED';

    doc.followUps.push({
      date: new Date(),
      channel: String(req.body.channel || 'CALL').toUpperCase(),
      note,
      nextFollowUpDate: req.body.nextFollowUpDate ? new Date(req.body.nextFollowUpDate) : null,
      statusAfter,
      recordedBy: req.user.fullName || req.user.username || 'Office Desk',
      recordedByUser: req.user._id,
    });
    doc.status = statusAfter;
    await doc.save();
    return sendSuccess(res, doc, 'Enquiry follow-up recorded', 201);
  })
);

/**
 * Submit a public faculty/staff career application from /careers
 * POST /api/v1/contact/careers
 */
router.post(
  '/careers',
  asyncHandler(async (req, res) => {
    const applicantName = String(req.body.applicantName || '').trim();
    const phone = String(req.body.phone || '').replace(/[^\d+\-\s()]/g, '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const position = String(req.body.position || '').trim();
    const qualification = String(req.body.qualification || '').trim();
    const teachingExperience = String(req.body.teachingExperience || '').trim();
    const subjects = String(req.body.subjects || '').trim();
    const coverLetter = String(req.body.coverLetter || '').trim();
    const declarationAccepted = Boolean(req.body.declarationAccepted);

    if (applicantName.length < 2) {
      throw new ApiError(422, 'Applicant Name is required');
    }
    if (phone.replace(/\D/g, '').length < 10) {
      throw new ApiError(422, 'Valid 10-digit Mobile Number is required');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(422, 'Valid Email Address is required');
    }
    if (!position || !qualification || !teachingExperience || !subjects) {
      throw new ApiError(422, 'Position, Qualification, Experience, and Subjects are required');
    }
    if (!declarationAccepted) {
      throw new ApiError(422, 'Please accept the declaration before submitting');
    }

    const applicationRef = `CAR-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const payload = {
      applicationRef,
      applicantName,
      phone,
      email,
      position,
      qualification,
      teachingExperience,
      subjects,
      resumeFile: req.body.resumeFile || {},
      coverLetter,
      declarationAccepted,
      status: 'RECEIVED',
    };

    let persisted = false;
    if (mongoose.connection.readyState === 1) {
      await CareerApplication.create(payload);
      persisted = true;
    }

    return sendSuccess(
      res,
      {
        applicationRef,
        applicantName,
        position,
        status: 'RECEIVED',
        persisted,
      },
      `Career application received. Reference ID: ${applicationRef}`,
      201
    );
  })
);

/**
 * Submit a public campus appointment request from /appointments
 * Always creates with PENDING_APPROVAL status for office review
 * POST /api/v1/contact/appointments
 */
router.post(
  '/appointments',
  asyncHandler(async (req, res) => {
    const visitorName = String(req.body.visitorName || req.body.parentName || '').trim();
    const phone = String(req.body.phone || req.body.parentPhone || '').replace(/[^\d+\-\s()]/g, '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const appointmentWith = String(req.body.official || req.body.facultyName || '').trim();
    const purpose = String(req.body.purpose || req.body.agenda || '').trim();
    const preferredDate = String(req.body.preferredDate || req.body.date || '').trim();
    const preferredTime = String(req.body.timeSlot || req.body.time || '').trim();
    const notes = String(req.body.notes || '').trim();

    if (visitorName.length < 2) {
      throw new ApiError(422, 'Visitor Name is required');
    }
    if (phone.replace(/\D/g, '').length < 10) {
      throw new ApiError(422, 'Valid 10-digit Mobile Number is required');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(422, 'Please provide a valid Email Address');
    }
    if (!appointmentWith || !purpose || !preferredDate || !preferredTime) {
      throw new ApiError(422, 'Appointment With, Purpose, Preferred Date, and Preferred Time are required');
    }

    const parsedDate = new Date(preferredDate);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(422, 'Please select a valid Preferred Date');
    }

    const roleText = `${appointmentWith} ${purpose}`.toLowerCase();
    const inferredCategory = roleText.includes('vice principal')
      ? 'VICE_PRINCIPAL'
      : roleText.includes('principal')
      ? 'PRINCIPAL'
      : roleText.includes('campus') || roleText.includes('visit')
      ? 'CAMPUS_VISIT'
      : roleText.includes('admission')
      ? 'ADMISSION_COUNSELING'
      : 'FACULTY_MEETING';

    const appointmentId = `APT-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const docPayload = {
      appointmentId,
      appointmentCategory: inferredCategory,
      parentName: visitorName,
      parentPhone: phone,
      facultyName: appointmentWith,
      hostRole: appointmentWith,
      date: parsedDate,
      time: preferredTime,
      agenda: purpose,
      status: 'PENDING_APPROVAL',
      notes: email ? `${notes ? `${notes} • ` : ''}Email: ${email}` : notes,
      academicYear: '2026-2027',
    };

    let persisted = false;
    if (mongoose.connection.readyState === 1) {
      await Appointment.create(docPayload);
      persisted = true;
    }

    return sendSuccess(
      res,
      {
        appointmentId,
        visitorName,
        appointmentWith,
        purpose,
        preferredDate,
        preferredTime,
        status: 'PENDING_APPROVAL',
        persisted,
      },
      'Appointment request submitted for school review. Confirmation will be sent after office approval.',
      201
    );
  })
);

/**
 * Optional school-news email subscription from Footer
 * POST /api/v1/contact/newsletter
 */
router.post(
  '/newsletter',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(422, 'Please provide a valid email address');
    }
    const subRef = `SUB-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return sendSuccess(
      res,
      { subRef, email, subscribed: true },
      'Subscribed to Sri Vidya school news updates.',
      201
    );
  })
);

module.exports = router;
