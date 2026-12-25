const mongoose = require('mongoose');
const { TransportVehicle, VEHICLE_DOC_TYPES } = require('../models/transportVehicle.model');
const { TransportRoute } = require('../models/transportRoute.model');
const { Student } = require('../models/student.model');
const { Fee } = require('../models/fee.model');
const { Notification } = require('../models/notification.model');
const ApiError = require('../utils/apiError');

const ensureDefaultTransportData = async () => {
  const vehicleCount = await TransportVehicle.countDocuments();
  if (vehicleCount === 0) {
    const futureDate = new Date(Date.now() + 240 * 86400000);
    const soonDate = new Date(Date.now() + 20 * 86400000);

    const vDocs = await TransportVehicle.insertMany([
      {
        vehicleCode: 'BUS-01',
        busNumber: 'AP 31 TZ 4041',
        modelName: 'Ashok Leyland Sunshine 42-Seater',
        capacity: 42,
        fuelType: 'DIESEL',
        driverName: 'Sri K. Appa Rao',
        driverPhone: '9848123401',
        driverLicenseNo: 'AP3120160041920',
        attendantName: 'Smt. B. Lakshmi',
        attendantPhone: '9848123411',
        gpsDeviceId: 'GPS-SV-4041',
        status: 'ACTIVE',
        documents: [
          {
            docType: 'INSURANCE',
            title: 'Comprehensive Motor Insurance',
            documentNumber: 'INS-2026-4041',
            issuer: 'New India Assurance',
            issueDate: new Date('2026-04-01'),
            expiryDate: futureDate,
            status: 'VERIFIED',
            verifiedBy: 'Transport Desk',
          },
          {
            docType: 'FITNESS_CERTIFICATE',
            title: 'RTA Fitness Certificate (FC)',
            documentNumber: 'FC-AP31-4041',
            issuer: 'Visakhapatnam RTA',
            issueDate: new Date('2026-01-15'),
            expiryDate: futureDate,
            status: 'VERIFIED',
            verifiedBy: 'Transport Desk',
          },
        ],
      },
      {
        vehicleCode: 'BUS-02',
        busNumber: 'AP 31 TZ 4042',
        modelName: 'Tata Starbus Ultra 40-Seater',
        capacity: 40,
        fuelType: 'DIESEL',
        driverName: 'Sri M. Srinivasa Rao',
        driverPhone: '9848123402',
        driverLicenseNo: 'AP3120150082311',
        attendantName: 'Sri P. Raju',
        attendantPhone: '9848123412',
        gpsDeviceId: 'GPS-SV-4042',
        status: 'ACTIVE',
        documents: [
          {
            docType: 'PERMIT',
            title: 'Educational Institution Bus Permit',
            documentNumber: 'PRM-AP31-4042',
            issuer: 'AP Transport Dept',
            issueDate: new Date('2026-02-01'),
            expiryDate: futureDate,
            status: 'VERIFIED',
            verifiedBy: 'Transport Desk',
          },
          {
            docType: 'POLLUTION_PUC',
            title: 'Pollution Under Control (PUC)',
            documentNumber: 'PUC-4042-2026',
            issuer: 'AP Emission Testing',
            issueDate: new Date('2026-06-01'),
            expiryDate: soonDate,
            status: 'EXPIRING_SOON',
            verifiedBy: 'Transport Desk',
          },
        ],
      },
      {
        vehicleCode: 'BUS-03',
        busNumber: 'AP 31 TZ 4043',
        modelName: 'Eicher Skyline Pro 36-Seater',
        capacity: 36,
        fuelType: 'CNG',
        driverName: 'Sri R. Venkata Rao',
        driverPhone: '9848123403',
        driverLicenseNo: 'AP3120180019201',
        attendantName: 'Smt. K. Padma',
        attendantPhone: '9848123413',
        gpsDeviceId: 'GPS-SV-4043',
        status: 'ACTIVE',
        documents: [
          {
            docType: 'RC_BOOK',
            title: 'Registration Certificate (RC)',
            documentNumber: 'RC-AP31TZ4043',
            issuer: 'Visakhapatnam RTA',
            issueDate: new Date('2022-06-10'),
            expiryDate: futureDate,
            status: 'VERIFIED',
            verifiedBy: 'Transport Desk',
          },
        ],
      },
    ]);

    const routeCount = await TransportRoute.countDocuments();
    if (routeCount === 0) {
      await TransportRoute.insertMany([
        {
          routeCode: 'RT-01',
          routeName: 'Route 1 • Pendurthi – Sai Nagar – Chinnamushidiwada',
          vehicle: vDocs[0]._id,
          busNumber: vDocs[0].busNumber,
          startPoint: 'Pendurthi Railway Gate',
          endPoint: 'Sri Vidya Campus, Chinnamushidiwada',
          distanceKm: 11.5,
          morningDeparture: '07:35 AM',
          eveningDeparture: '04:05 PM',
          annualFee: 12000,
          termFee: 4000,
          monthlyFee: 1200,
          stops: [
            { stopName: 'Pendurthi Railway Gate', landmark: 'Near Junction Signal', sequenceOrder: 1, pickupTime: '07:35 AM', dropTime: '04:45 PM', feeSlabAnnual: 14000, feeSlabMonthly: 1400 },
            { stopName: 'Sai Nagar Main Gate', landmark: 'Sai Baba Temple', sequenceOrder: 2, pickupTime: '07:45 AM', dropTime: '04:30 PM', feeSlabAnnual: 12000, feeSlabMonthly: 1200 },
            { stopName: 'Chinnamushidiwada', landmark: 'HP Petrol Pump', sequenceOrder: 3, pickupTime: '07:55 AM', dropTime: '04:20 PM', feeSlabAnnual: 10000, feeSlabMonthly: 1000 },
          ],
        },
        {
          routeCode: 'RT-02',
          routeName: 'Route 2 • Sujathanagar – Vepagunta – Naidu Thota',
          vehicle: vDocs[1]._id,
          busNumber: vDocs[1].busNumber,
          startPoint: 'Sujathanagar Arch',
          endPoint: 'Sri Vidya Campus, Chinnamushidiwada',
          distanceKm: 14.0,
          morningDeparture: '07:25 AM',
          eveningDeparture: '04:05 PM',
          annualFee: 13500,
          termFee: 4500,
          monthlyFee: 1350,
          stops: [
            { stopName: 'Sujathanagar Arch', landmark: 'Main Highway Stop', sequenceOrder: 1, pickupTime: '07:25 AM', dropTime: '04:50 PM', feeSlabAnnual: 14500, feeSlabMonthly: 1450 },
            { stopName: 'Vepagunta Crossroads', landmark: 'BRTS Circle', sequenceOrder: 2, pickupTime: '07:38 AM', dropTime: '04:35 PM', feeSlabAnnual: 13500, feeSlabMonthly: 1350 },
            { stopName: 'Naidu Thota', landmark: 'SBI ATM Point', sequenceOrder: 3, pickupTime: '07:50 AM', dropTime: '04:22 PM', feeSlabAnnual: 12000, feeSlabMonthly: 1200 },
          ],
        },
        {
          routeCode: 'RT-03',
          routeName: 'Route 3 • Kothavalasa – Pulaganipalem – Gorapalli',
          vehicle: vDocs[2]._id,
          busNumber: vDocs[2].busNumber,
          startPoint: 'Kothavalasa Bus Stand',
          endPoint: 'Sri Vidya Campus, Chinnamushidiwada',
          distanceKm: 16.5,
          morningDeparture: '07:20 AM',
          eveningDeparture: '04:05 PM',
          annualFee: 15000,
          termFee: 5000,
          monthlyFee: 1500,
          stops: [
            { stopName: 'Kothavalasa Bus Stand', landmark: 'Main Terminal', sequenceOrder: 1, pickupTime: '07:20 AM', dropTime: '04:55 PM', feeSlabAnnual: 16000, feeSlabMonthly: 1600 },
            { stopName: 'Pulaganipalem', landmark: 'Panchayat Office', sequenceOrder: 2, pickupTime: '07:36 AM', dropTime: '04:38 PM', feeSlabAnnual: 15000, feeSlabMonthly: 1500 },
            { stopName: 'Gorapalli Junction', landmark: 'Water Tank', sequenceOrder: 3, pickupTime: '07:50 AM', dropTime: '04:22 PM', feeSlabAnnual: 13000, feeSlabMonthly: 1300 },
          ],
        },
      ]);
    }
  }
};

const getOverview = async () => {
  await ensureDefaultTransportData();
  const [vehicles, routes, allocatedStudents] = await Promise.all([
    TransportVehicle.find().sort({ vehicleCode: 1 }).lean(),
    TransportRoute.find().populate('vehicle', 'vehicleCode busNumber capacity driverName driverPhone status').sort({ routeCode: 1 }).lean(),
    Student.find({ status: 'ACTIVE', 'transportDetails.isApplicable': true })
      .select('admissionNo fullName class section rollNo parentName parentPhone transportDetails')
      .sort({ class: 1, section: 1, fullName: 1 })
      .lean(),
  ]);

  const totalStops = routes.reduce((s, r) => s + (r.stops?.length || 0), 0);
  const totalCapacity = vehicles.filter((v) => v.status === 'ACTIVE').reduce((s, v) => s + (v.capacity || 0), 0);
  let expiringDocs = 0;
  let expiredDocs = 0;
  for (const v of vehicles) {
    for (const d of v.documents || []) {
      if (d.status === 'EXPIRING_SOON') expiringDocs += 1;
      if (d.status === 'EXPIRED') expiredDocs += 1;
    }
  }

  return {
    summary: {
      totalVehicles: vehicles.length,
      activeVehicles: vehicles.filter((v) => v.status === 'ACTIVE').length,
      totalRoutes: routes.length,
      activeRoutes: routes.filter((r) => r.status === 'ACTIVE').length,
      totalStops,
      allocatedStudentsCount: allocatedStudents.length,
      totalCapacity,
      expiringDocsCount: expiringDocs + expiredDocs,
    },
    vehicles,
    routes,
    allocations: allocatedStudents,
  };
};

// Fleet CRUD
const createVehicle = async (payload = {}) => {
  const { vehicleCode, busNumber, driverName, driverPhone } = payload;
  if (!vehicleCode || !busNumber || !driverName || !driverPhone) {
    throw ApiError.badRequest('vehicleCode, busNumber, driverName, and driverPhone are required');
  }
  const dup = await TransportVehicle.findOne({
    $or: [
      { vehicleCode: String(vehicleCode).trim().toUpperCase() },
      { busNumber: String(busNumber).trim().toUpperCase() },
    ],
  }).lean();
  if (dup) throw ApiError.conflict(`Vehicle code or bus number already exists`);

  return TransportVehicle.create({
    ...payload,
    vehicleCode: String(vehicleCode).trim().toUpperCase(),
    busNumber: String(busNumber).trim().toUpperCase(),
    capacity: Math.max(8, Number(payload.capacity) || 40),
  });
};

const updateVehicle = async (id, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Vehicle ID');
  const v = await TransportVehicle.findById(id);
  if (!v) throw ApiError.notFound('Vehicle not found');

  const fields = [
    'busNumber',
    'modelName',
    'capacity',
    'fuelType',
    'driverName',
    'driverPhone',
    'driverLicenseNo',
    'attendantName',
    'attendantPhone',
    'gpsDeviceId',
    'status',
    'lastServiceDate',
    'nextServiceDate',
    'notes',
  ];
  fields.forEach((f) => {
    if (payload[f] !== undefined) v[f] = payload[f];
  });
  await v.save();

  // Keep linked routes synchronized with busNumber if changed
  await TransportRoute.updateMany({ vehicle: v._id }, { $set: { busNumber: v.busNumber } });
  return v;
};

const deleteVehicle = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Vehicle ID');
  const deleted = await TransportVehicle.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Vehicle not found');
  await TransportRoute.updateMany({ vehicle: id }, { $set: { vehicle: null } });
  return { deleted: true, id };
};

// Vehicle Documents
const addVehicleDocument = async (vehicleId, payload = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(vehicleId)) throw ApiError.badRequest('Invalid Vehicle ID');
  const v = await TransportVehicle.findById(vehicleId);
  if (!v) throw ApiError.notFound('Vehicle not found');

  const docType = String(payload.docType || '').trim().toUpperCase();
  if (!VEHICLE_DOC_TYPES.includes(docType) || !payload.title) {
    throw ApiError.badRequest(`Valid docType (${VEHICLE_DOC_TYPES.join(', ')}) and title are required`);
  }

  let computedStatus = payload.status || 'VERIFIED';
  if (payload.expiryDate && !payload.status) {
    const msLeft = new Date(payload.expiryDate).getTime() - Date.now();
    if (msLeft < 0) computedStatus = 'EXPIRED';
    else if (msLeft < 30 * 86400000) computedStatus = 'EXPIRING_SOON';
  }

  v.documents.push({
    docType,
    title: String(payload.title).trim(),
    documentNumber: String(payload.documentNumber || '').trim(),
    issuer: String(payload.issuer || '').trim(),
    issueDate: payload.issueDate ? new Date(payload.issueDate) : null,
    expiryDate: payload.expiryDate ? new Date(payload.expiryDate) : null,
    status: computedStatus,
    fileUrl: String(payload.fileUrl || '').trim(),
    notes: String(payload.notes || '').trim(),
    verifiedBy: user?.fullName || user?.username || 'Transport Office',
    updatedAt: new Date(),
  });

  await v.save();
  return v;
};

const updateVehicleDocument = async (vehicleId, docId, payload = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(vehicleId)) throw ApiError.badRequest('Invalid Vehicle ID');
  const v = await TransportVehicle.findById(vehicleId);
  if (!v) throw ApiError.notFound('Vehicle not found');
  const doc = v.documents.id(docId);
  if (!doc) throw ApiError.notFound('Vehicle document not found');

  ['title', 'documentNumber', 'issuer', 'issueDate', 'expiryDate', 'status', 'fileUrl', 'notes'].forEach((f) => {
    if (payload[f] !== undefined) doc[f] = payload[f];
  });
  doc.verifiedBy = user?.fullName || user?.username || doc.verifiedBy;
  doc.updatedAt = new Date();
  await v.save();
  return v;
};

const deleteVehicleDocument = async (vehicleId, docId) => {
  if (!mongoose.Types.ObjectId.isValid(vehicleId)) throw ApiError.badRequest('Invalid Vehicle ID');
  const v = await TransportVehicle.findById(vehicleId);
  if (!v) throw ApiError.notFound('Vehicle not found');
  const doc = v.documents.id(docId);
  if (!doc) throw ApiError.notFound('Vehicle document not found');
  doc.deleteOne();
  await v.save();
  return v;
};

// Routes & Stops CRUD
const createRoute = async (payload = {}) => {
  const { routeCode, routeName } = payload;
  if (!routeCode || !routeName) {
    throw ApiError.badRequest('routeCode and routeName are required');
  }
  const dup = await TransportRoute.findOne({ routeCode: String(routeCode).trim().toUpperCase() }).lean();
  if (dup) throw ApiError.conflict(`Route code '${routeCode}' already exists`);

  let busNumber = payload.busNumber || '';
  if (payload.vehicle && mongoose.Types.ObjectId.isValid(payload.vehicle)) {
    const v = await TransportVehicle.findById(payload.vehicle).lean();
    if (v) busNumber = v.busNumber;
  }

  return TransportRoute.create({
    ...payload,
    routeCode: String(routeCode).trim().toUpperCase(),
    busNumber: String(busNumber).trim().toUpperCase(),
    annualFee: Math.max(0, Number(payload.annualFee) || 12000),
    termFee: Math.max(0, Number(payload.termFee) || 4000),
    monthlyFee: Math.max(0, Number(payload.monthlyFee) || 1200),
  });
};

const updateRoute = async (id, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Route ID');
  const r = await TransportRoute.findById(id);
  if (!r) throw ApiError.notFound('Route not found');

  if (payload.vehicle && mongoose.Types.ObjectId.isValid(payload.vehicle)) {
    const v = await TransportVehicle.findById(payload.vehicle).lean();
    if (v) {
      r.vehicle = v._id;
      r.busNumber = v.busNumber;
    }
  } else if (payload.vehicle === null || payload.vehicle === '') {
    r.vehicle = null;
  }

  [
    'routeName',
    'busNumber',
    'startPoint',
    'endPoint',
    'distanceKm',
    'morningDeparture',
    'eveningDeparture',
    'annualFee',
    'termFee',
    'monthlyFee',
    'status',
    'notes',
  ].forEach((f) => {
    if (payload[f] !== undefined) r[f] = payload[f];
  });

  await r.save();
  return r;
};

const addStop = async (routeId, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) throw ApiError.badRequest('Invalid Route ID');
  const r = await TransportRoute.findById(routeId);
  if (!r) throw ApiError.notFound('Route not found');
  if (!payload.stopName) throw ApiError.badRequest('stopName is required');

  r.stops.push({
    stopName: String(payload.stopName).trim(),
    landmark: String(payload.landmark || '').trim(),
    sequenceOrder: Number(payload.sequenceOrder) || r.stops.length + 1,
    pickupTime: payload.pickupTime || '07:45 AM',
    dropTime: payload.dropTime || '04:30 PM',
    feeSlabAnnual: Number(payload.feeSlabAnnual ?? r.annualFee ?? 12000),
    feeSlabMonthly: Number(payload.feeSlabMonthly ?? r.monthlyFee ?? 1200),
    isActive: true,
  });

  r.stops.sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0));
  await r.save();
  return r;
};

const updateStop = async (routeId, stopId, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) throw ApiError.badRequest('Invalid Route ID');
  const r = await TransportRoute.findById(routeId);
  if (!r) throw ApiError.notFound('Route not found');
  const stop = r.stops.id(stopId);
  if (!stop) throw ApiError.notFound('Bus stop not found');

  ['stopName', 'landmark', 'sequenceOrder', 'pickupTime', 'dropTime', 'feeSlabAnnual', 'feeSlabMonthly', 'isActive'].forEach((f) => {
    if (payload[f] !== undefined) stop[f] = payload[f];
  });
  r.stops.sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0));
  await r.save();
  return r;
};

const deleteStop = async (routeId, stopId) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) throw ApiError.badRequest('Invalid Route ID');
  const r = await TransportRoute.findById(routeId);
  if (!r) throw ApiError.notFound('Route not found');
  const stop = r.stops.id(stopId);
  if (!stop) throw ApiError.notFound('Bus stop not found');
  stop.deleteOne();
  await r.save();
  return r;
};

// Student Route Allocations
const allocateStudentRoute = async (payload = {}) => {
  const { studentId, admissionNo, routeId, stopId, pickupStop, pickupTime, dropTime } = payload;

  let student = null;
  if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
    student = await Student.findById(studentId);
  } else if (admissionNo || studentId) {
    student = await Student.findOne({ admissionNo: String(admissionNo || studentId).trim().toUpperCase() });
  }
  if (!student) throw ApiError.notFound('Student not found');

  if (!mongoose.Types.ObjectId.isValid(routeId)) throw ApiError.badRequest('Valid routeId is required');
  const route = await TransportRoute.findById(routeId).populate('vehicle').lean();
  if (!route) throw ApiError.notFound('Transport route not found');

  const routeLabel = `${route.routeCode} (${route.routeName})`;

  // Enforce vehicle seating capacity when bus is linked
  if (route.vehicle && route.vehicle.capacity) {
    const currentRiders = await Student.countDocuments({
      status: 'ACTIVE',
      'transportDetails.isApplicable': true,
      'transportDetails.assignedRoute': routeLabel,
      _id: { $ne: student._id },
    });
    if (currentRiders >= route.vehicle.capacity) {
      throw ApiError.badRequest(
        `Bus ${route.vehicle.busNumber} has reached full seating capacity (${route.vehicle.capacity} seats)`
      );
    }
  }

  let selectedStop = null;
  if (stopId && Array.isArray(route.stops)) {
    selectedStop = route.stops.find((s) => String(s._id) === String(stopId));
  } else if (pickupStop && Array.isArray(route.stops)) {
    selectedStop = route.stops.find((s) => s.stopName.toLowerCase() === String(pickupStop).trim().toLowerCase());
  }

  student.transportDetails = {
    isApplicable: true,
    assignedRoute: routeLabel,
    busNumber: route.vehicle?.busNumber || route.busNumber || 'Assigned Bus',
    pickupStop: selectedStop?.stopName || pickupStop || route.startPoint || 'Main Stop',
    pickupTime: pickupTime || selectedStop?.pickupTime || route.morningDeparture || '07:45 AM',
    dropTime: dropTime || selectedStop?.dropTime || route.eveningDeparture || '04:30 PM',
    driverName: route.vehicle?.driverName || '',
    driverPhone: route.vehicle?.driverPhone || '',
  };
  await student.save();

  return {
    student: {
      _id: student._id,
      admissionNo: student.admissionNo,
      fullName: student.fullName,
      class: student.class,
      section: student.section,
      transportDetails: student.transportDetails,
    },
    route,
    stop: selectedStop,
  };
};

const removeStudentAllocation = async (studentId) => {
  if (!mongoose.Types.ObjectId.isValid(studentId)) throw ApiError.badRequest('Invalid Student ID');
  const student = await Student.findById(studentId);
  if (!student) throw ApiError.notFound('Student not found');

  student.transportDetails = {
    isApplicable: false,
    assignedRoute: '',
    busNumber: '',
    pickupStop: '',
    pickupTime: '',
    dropTime: '',
    driverName: '',
    driverPhone: '',
  };
  await student.save();
  return { removed: true, studentId };
};

// Transport Fee Information
const getTransportFeesOverview = async () => {
  await ensureDefaultTransportData();
  const [routes, allocatedStudents, feeDocs] = await Promise.all([
    TransportRoute.find().sort({ routeCode: 1 }).lean(),
    Student.find({ status: 'ACTIVE', 'transportDetails.isApplicable': true })
      .select('admissionNo fullName class section transportDetails')
      .lean(),
    Fee.find({ 'breakdown.item': /transport/i })
      .populate('student', 'admissionNo fullName class section transportDetails')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  // Match allocated students against route/stop fee slabs and Fee records
  const feeByStudentId = new Map();
  for (const f of feeDocs) {
    if (!f.student) continue;
    const tItem = (f.breakdown || []).find((b) => /transport/i.test(b.item));
    const transportBilled = Number(tItem?.amount || 0);
    feeByStudentId.set(String(f.student._id), {
      feeId: f._id,
      academicYear: f.academicYear,
      transportBilled,
      totalPaid: f.paidAmount || 0,
      totalDue: f.dueAmount || 0,
      status: f.status,
    });
  }

  const studentFeeRows = allocatedStudents.map((stu) => {
    const td = stu.transportDetails || {};
    const route = routes.find((r) => (td.assignedRoute || '').includes(r.routeCode));
    const stop = route?.stops?.find((s) => s.stopName === td.pickupStop);
    const annualSlab = stop?.feeSlabAnnual ?? route?.annualFee ?? 12000;
    const monthlySlab = stop?.feeSlabMonthly ?? route?.monthlyFee ?? 1200;
    const feeRec = feeByStudentId.get(String(stu._id));

    return {
      studentId: stu._id,
      admissionNo: stu.admissionNo,
      fullName: stu.fullName,
      class: stu.class,
      section: stu.section,
      assignedRoute: td.assignedRoute,
      busNumber: td.busNumber,
      pickupStop: td.pickupStop,
      annualSlab,
      monthlySlab,
      billedTransportFee: feeRec?.transportBilled ?? 0,
      ledgerStatus: feeRec?.status || 'Slab Mapped',
      ledgerDue: feeRec?.totalDue ?? 0,
    };
  });

  const routeSlabs = routes.map((r) => {
    const riders = studentFeeRows.filter((s) => (s.assignedRoute || '').includes(r.routeCode));
    const estimatedAnnualRevenue = riders.reduce((sum, x) => sum + (x.annualSlab || 0), 0);
    return {
      routeId: r._id,
      routeCode: r.routeCode,
      routeName: r.routeName,
      busNumber: r.busNumber,
      annualFee: r.annualFee,
      termFee: r.termFee,
      monthlyFee: r.monthlyFee,
      allocatedRiders: riders.length,
      estimatedAnnualRevenue,
    };
  });

  return {
    routeSlabs,
    studentFeeRows,
    totalEstimatedAnnual: routeSlabs.reduce((s, r) => s + r.estimatedAnnualRevenue, 0),
    totalAllocatedRiders: allocatedStudents.length,
  };
};

// Transport Notices
const getTransportNotices = async () => {
  const docs = await Notification.find({
    $or: [
      { 'metadata.kind': 'TRANSPORT_NOTICE' },
      { title: /bus|transport|route|shuttle/i },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const notices = docs.map((n) => {
    const getM = (k) => (n.metadata && typeof n.metadata.get === 'function' ? n.metadata.get(k) : n.metadata?.[k]) || '';
    return {
      _id: n._id,
      title: n.title,
      message: n.message,
      type: n.type,
      recipientRole: n.recipientRole,
      routeCode: getM('routeCode') || 'ALL',
      busNumber: getM('busNumber') || 'ALL',
      priority: getM('priority') || 'NORMAL',
      createdAt: n.createdAt,
    };
  });

  return { notices };
};

const createTransportNotice = async (payload = {}, user) => {
  const { title, message, routeCode = 'ALL', busNumber = 'ALL', priority = 'NORMAL', recipientRole = 'PARENT' } = payload;
  if (!title || !message) throw ApiError.badRequest('title and message are required');

  const routePrefix = routeCode && routeCode !== 'ALL' ? `[${routeCode}] ` : '';
  const doc = await Notification.create({
    title: `${routePrefix}${String(title).trim()}`,
    message: String(message).trim(),
    type: priority === 'URGENT' ? 'ALERT' : 'CIRCULAR',
    scope: 'INSTITUTIONAL',
    recipientRole: ['PARENT', 'STUDENT', 'TEACHER', 'ALL'].includes(recipientRole) ? recipientRole : 'ALL',
    senderUser: user?._id,
    metadata: {
      kind: 'TRANSPORT_NOTICE',
      routeCode: String(routeCode || 'ALL').toUpperCase(),
      busNumber: String(busNumber || 'ALL').toUpperCase(),
      priority: String(priority || 'NORMAL').toUpperCase(),
      publishedBy: user?.fullName || user?.username || 'Transport Desk',
    },
  });

  return doc;
};

const deleteTransportNotice = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Notice ID');
  const deleted = await Notification.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Transport notice not found');
  return { deleted: true, id };
};

module.exports = {
  ensureDefaultTransportData,
  getOverview,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  addVehicleDocument,
  updateVehicleDocument,
  deleteVehicleDocument,
  createRoute,
  updateRoute,
  addStop,
  updateStop,
  deleteStop,
  allocateStudentRoute,
  removeStudentAllocation,
  getTransportFeesOverview,
  getTransportNotices,
  createTransportNotice,
  deleteTransportNotice,
};
