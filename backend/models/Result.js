const mongoose = require('mongoose');

// Single source of truth for grading — used by both hooks below
// so the two never drift out of sync with each other.
function calculateGrading(percentage) {
  if (percentage >= 90) return { grade: 'A+', gradePoint: 4.0, description: 'Outstanding' };
  if (percentage >= 80) return { grade: 'A', gradePoint: 3.6, description: 'Excellent' };
  if (percentage >= 70) return { grade: 'B+', gradePoint: 3.2, description: 'Very Good' };
  if (percentage >= 60) return { grade: 'B', gradePoint: 2.8, description: 'Good' };
  if (percentage >= 50) return { grade: 'C+', gradePoint: 2.4, description: 'Above Average' };
  if (percentage >= 40) return { grade: 'C', gradePoint: 2.0, description: 'Average' };
  if (percentage >= 35) return { grade: 'D', gradePoint: 1.6, description: 'Below Average' };
  return { grade: 'NG', gradePoint: 0.0, description: 'Non-Graded (Fail)' };
}

// Pass mark is 35% under this scale — NG is the only failing grade.
// Change this constant if your institution uses a different cutoff.
const PASS_THRESHOLD = 35;

const resultSchema = new mongoose.Schema(
  {
    student_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student ID is required'],
    },
    subject_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject ID is required'],
    },
    admin_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: [true, 'Admin ID is required'],
    },
    marks_obtained: {
      type: Number,
      required: [true, 'Marks obtained is required'],
      min: [0, 'Marks cannot be negative'],
    },
    total_marks: {
      type: Number,
      required: [true, 'Total marks is required'],
      min: [1, 'Total marks must be at least 1'],
    },
    grade: {
      type: String,
      enum: ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'NG'],
    },
    grade_point: {
      type: Number,
    },
    grade_description: {
      type: String,
    },
    status: {
      type: String,
      enum: ['Pass', 'Fail'],
    },
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be at least 1'],
      max: [8, 'Semester cannot exceed 8'],
    },
  },
  {
    timestamps: true,
  }
);

// Auto-calculate grade and status before saving
resultSchema.pre('save', function (next) {
  const percentage = (this.marks_obtained / this.total_marks) * 100;
  const { grade, gradePoint, description } = calculateGrading(percentage);

  this.grade = grade;
  this.grade_point = gradePoint;
  this.grade_description = description;
  this.status = percentage >= PASS_THRESHOLD ? 'Pass' : 'Fail';
  next();
});

// Also handle findOneAndUpdate
resultSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate();
  if (update.marks_obtained !== undefined && update.total_marks !== undefined) {
    const percentage = (update.marks_obtained / update.total_marks) * 100;
    const { grade, gradePoint, description } = calculateGrading(percentage);

    update.grade = grade;
    update.grade_point = gradePoint;
    update.grade_description = description;
    update.status = percentage >= PASS_THRESHOLD ? 'Pass' : 'Fail';
  }
  next();
});

// Compound index for efficient queries
resultSchema.index({ student_id: 1, semester: 1 });
resultSchema.index({ student_id: 1, subject_id: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);