const mongoose = require('mongoose');
const config = require('../src/config/env');
const { User } = require('../src/models/user.model');
const StudentRecord = require('../models/studentRecord.model');

const resetAndSeed = async () => {
  await mongoose.connect(config.mongodbUri);
  console.log('[RBAC Seed] Connected to MongoDB');

  await User.deleteMany({});
  await StudentRecord.deleteMany({});
  console.log('[RBAC Seed] Cleared existing users and student records.');

  await User.create({
    username: 'superadmin@srividyaschools.in',
    email: 'superadmin@srividyaschools.in',
    password: 'SuperAdmin@2027',
    fullName: 'Super Admin (Principal)',
    role: 'SUPER_ADMIN',
  });

  await User.create({
    username: 'subsuperadmin@srividyaschools.in',
    email: 'subsuperadmin@srividyaschools.in',
    password: 'SubSuperAdmin@2027',
    fullName: 'Sub Super Admin (Vice Principal)',
    role: 'VICE_PRINCIPAL',
  });

  await User.create({
    username: 'subadmin@srividyaschools.in',
    email: 'subadmin@srividyaschools.in',
    password: 'SubAdmin@2027',
    fullName: 'Sub Admin (Management & Staff)',
    role: 'OFFICE',
  });

  const parent = await User.create({
    username: 'parents@srividyaschools.in',
    email: 'parents@srividyaschools.in',
    password: 'Parents@2027',
    fullName: 'Parents (Parent Portal)',
    role: 'PARENT',
    children: [],
  });

  const student = await User.create({
    username: 'students@srividyaschools.in',
    email: 'students@srividyaschools.in',
    password: 'Students@2027',
    fullName: 'Students (Student Portal)',
    role: 'STUDENT',
    studentProfile: {
      class: '10',
      section: 'A',
      rollNumber: '1001',
      admissionNo: 'SV-STU-2027',
      parentUser: parent._id,
    },
  });

  parent.children = [student._id];
  await parent.save({ validateBeforeSave: false });

  await StudentRecord.create({
    student: student._id,
    class: '10',
    section: 'A',
    academicYear: '2026-2027',
    term: 'Term-1',
    attendancePercentage: 96,
    subjects: [
      { subject: 'Mathematics', score: 94, maxScore: 100, grade: 'A+' },
      { subject: 'Science', score: 88, maxScore: 100, grade: 'A' },
    ],
    teacherRemarks: 'Consistent analytical progress.',
  });

  console.log('[RBAC Seed] Seeded 5 authorized accounts successfully.');
  await mongoose.disconnect();
};

resetAndSeed().catch(console.error);
