const mongoose = require('mongoose');

const DEFAULT_SCHOOL_GRADES = [
  { name: 'Nursery', label: 'Nursery', displayOrder: 1, sections: ['A', 'B'] },
  { name: 'LKG', label: 'LKG', displayOrder: 2, sections: ['A', 'B'] },
  { name: 'UKG', label: 'UKG', displayOrder: 3, sections: ['A', 'B'] },
  { name: '1', label: 'Class 1', displayOrder: 4, sections: ['A', 'B', 'C'] },
  { name: '2', label: 'Class 2', displayOrder: 5, sections: ['A', 'B', 'C'] },
  { name: '3', label: 'Class 3', displayOrder: 6, sections: ['A', 'B', 'C'] },
  { name: '4', label: 'Class 4', displayOrder: 7, sections: ['A', 'B', 'C'] },
  { name: '5', label: 'Class 5', displayOrder: 8, sections: ['A', 'B', 'C'] },
  { name: '6', label: 'Class 6', displayOrder: 9, sections: ['A', 'B', 'C'] },
  { name: '7', label: 'Class 7', displayOrder: 10, sections: ['A', 'B', 'C'] },
  { name: '8', label: 'Class 8', displayOrder: 11, sections: ['A', 'B', 'C'] },
  { name: '9', label: 'Class 9', displayOrder: 12, sections: ['A', 'B', 'C'] },
  { name: '10', label: 'Class 10', displayOrder: 13, sections: ['A', 'B', 'C'] },
];

const schoolClassSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    displayOrder: {
      type: Number,
      required: true,
      index: true,
    },
    sections: {
      type: [String],
      default: ['A', 'B', 'C'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

schoolClassSchema.index({ schoolId: 1, name: 1 }, { unique: true });

schoolClassSchema.statics.ensureDefaultGrades = async function (
  schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001'
) {
  const normalizedSchoolId = String(schoolId).trim().toUpperCase();
  const count = await this.countDocuments({ schoolId: normalizedSchoolId });
  if (count === 0) {
    await this.insertMany(
      DEFAULT_SCHOOL_GRADES.map((g) => ({
        schoolId: normalizedSchoolId,
        name: g.name,
        label: g.label,
        displayOrder: g.displayOrder,
        sections: g.sections,
        isActive: true,
      }))
    );
  }
  return this.find({ schoolId: normalizedSchoolId, isActive: true })
    .sort({ displayOrder: 1 })
    .lean();
};

const SchoolClass = mongoose.model('SchoolClass', schoolClassSchema);

module.exports = {
  SchoolClass,
  DEFAULT_SCHOOL_GRADES,
};
