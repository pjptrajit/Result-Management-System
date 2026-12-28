const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema(
  {
    subject_code: {
      type: String,
      required: [true, 'Subject code is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    subject_name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
    },
    total_marks: {
      type: Number,
      required: [true, 'Total marks is required'],
      min: [1, 'Total marks must be at least 1'],
    },
    passing_marks: {
      type: Number,
      required: [true, 'Passing marks is required'],
      min: [1, 'Passing marks must be at least 1'],
    },
    // Which semester this subject belongs to — matches the same 1–8
    // range used by the Result model's semester field, so subjects and
    // results stay consistent with each other.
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

module.exports = mongoose.model('Subject', subjectSchema);
