const Result = require('../models/Result');
const Student = require('../models/Student');

// @desc    Get all results
// @route   GET /api/results
// @access  Public
exports.getResults = async (req, res, next) => {
  try {
    const { semester, subject_id, student_id } = req.query;
    let query = {};

    if (semester) query.semester = parseInt(semester);
    if (subject_id) query.subject_id = subject_id;
    if (student_id) query.student_id = student_id;

    const results = await Result.find(query)
      .populate('student_id', 'name roll_number class section')
      .populate('subject_id', 'subject_name subject_code total_marks')
      .populate('admin_id', 'name')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get results by student roll number
// @route   GET /api/results/student/:rollNumber
// @access  Public
exports.getResultsByRollNumber = async (req, res, next) => {
  try {
    const student = await Student.findOne({
      roll_number: req.params.rollNumber,
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found with this roll number',
      });
    }

    let query = { student_id: student._id };
    if (req.query.semester) {
      query.semester = parseInt(req.query.semester);
    }

    // NOTE: sorting by a populated field (e.g. 'subject_id.subject_code')
    // does NOT work here — .sort() runs at the database level, before
    // .populate() has replaced subject_id with the actual subject document.
    // So we only sort by real top-level fields in the query, then do a
    // second, in-memory sort by subject_code after population (below).
    const results = await Result.find(query)
      .populate('student_id', 'name roll_number class section email phone')
      .populate('subject_id', 'subject_name subject_code total_marks passing_marks')
      .populate('admin_id', 'name')
      .sort({ semester: 1 });

    // Sort by subject_code within each semester now that subject_id is populated
    results.sort((a, b) => {
      if (a.semester !== b.semester) return a.semester - b.semester;
      const aCode = a.subject_id?.subject_code || '';
      const bCode = b.subject_id?.subject_code || '';
      return aCode.localeCompare(bCode);
    });

    // Calculate GPA using each result's stored grade_point
    // (set by the Result model's pre-save hook, on a 0–4.0 scale
    // matching the official grading table — no separate lookup here,
    // so GPA can never drift out of sync with the grading table).
    const subjectCount = results.length;
    let totalGradePoints = 0;

    results.forEach((result) => {
      totalGradePoints += result.grade_point || 0;
    });

    // Cap at 4.0 as a safety net — the grading table's highest grade
    // point is 4.0 (A+), so a correctly-calculated GPA can never
    // exceed it. This guards against future bugs (like the old
    // 10-point lookup table) silently producing an impossible value.
    const rawGpa = subjectCount > 0 ? totalGradePoints / subjectCount : 0;
    const gpa = Math.min(rawGpa, 4.0).toFixed(2);

    // Calculate semester-wise GPA
    const semesterMap = {};
    results.forEach((result) => {
      if (!semesterMap[result.semester]) {
        semesterMap[result.semester] = { totalPoints: 0, count: 0 };
      }
      semesterMap[result.semester].totalPoints += result.grade_point || 0;
      semesterMap[result.semester].count += 1;
    });

    const semesterGPA = {};
    Object.keys(semesterMap).forEach((sem) => {
      const rawSemGpa =
        semesterMap[sem].totalPoints / semesterMap[sem].count;
      semesterGPA[sem] = Math.min(rawSemGpa, 4.0).toFixed(2);
    });

    // Get the full set of semesters this student has ever had results in,
    // completely independent of the `semester` filter above. This list
    // feeds the filter dropdown — it must never shrink just because the
    // student currently has one semester selected, or switching directly
    // between semesters (e.g. Sem 1 -> Sem 2) would become impossible
    // without first resetting to "All Semesters".
    const allSemesterDocs = await Result.find({ student_id: student._id }).select('semester');
    const semesters = [...new Set(allSemesterDocs.map((r) => r.semester))].sort((a, b) => a - b);

    // ---------- Rank this student against everyone else ----------
    // Overall: average grade_point per student across ALL their results
    // (same calculation as the GPA above, just for every student at once),
    // then find where this student lands once sorted highest-first.
    const overallGpaList = await Result.aggregate([
      { $group: { _id: '$student_id', avgGradePoint: { $avg: '$grade_point' } } },
      { $project: { gpa: { $min: ['$avgGradePoint', 4.0] } } },
      { $sort: { gpa: -1 } },
    ]);
    const overallIndex = overallGpaList.findIndex(
      (s) => s._id.toString() === student._id.toString()
    );
    const overallRank = {
      rank: overallIndex === -1 ? null : overallIndex + 1,
      total: overallGpaList.length,
    };

    // Per semester: same idea, but grouped by (student, semester) so a
    // student's Semester 1 rank only compares Semester 1 GPAs.
    const semesterGpaPairs = await Result.aggregate([
      {
        $group: {
          _id: { student: '$student_id', semester: '$semester' },
          avgGradePoint: { $avg: '$grade_point' },
        },
      },
      {
        $project: {
          student: '$_id.student',
          semester: '$_id.semester',
          gpa: { $min: ['$avgGradePoint', 4.0] },
        },
      },
    ]);
    const rankBySemester = {};
    semesters.forEach((sem) => {
      const semList = semesterGpaPairs
        .filter((s) => s.semester === sem)
        .sort((a, b) => b.gpa - a.gpa);
      const idx = semList.findIndex((s) => s.student.toString() === student._id.toString());
      rankBySemester[sem] = { rank: idx === -1 ? null : idx + 1, total: semList.length };
    });

    res.json({
      success: true,
      data: {
        student,
        results,
        gpa: parseFloat(gpa),
        semesterGPA,
        semesters,
        totalSubjects: subjectCount,
        passCount: results.filter((r) => r.status === 'Pass').length,
        failCount: results.filter((r) => r.status === 'Fail').length,
        rank: {
          overall: overallRank,
          bySemester: rankBySemester,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new result
// @route   POST /api/results
// @access  Private (Admin)
exports.createResult = async (req, res, next) => {
  try {
    // Set admin_id from authenticated user
    req.body.admin_id = req.admin._id;

    const result = await Result.create(req.body);

    const populatedResult = await Result.findById(result._id)
      .populate('student_id', 'name roll_number')
      .populate('subject_id', 'subject_name subject_code')
      .populate('admin_id', 'name');

    res.status(201).json({ success: true, data: populatedResult });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Result for this student, subject, and semester already exists',
      });
    }
    next(error);
  }
};

// @desc    Update a result
// @route   PUT /api/results/:id
// @access  Private (Admin)
exports.updateResult = async (req, res, next) => {
  try {
    let result = await Result.findById(req.params.id);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Result not found',
      });
    }

    // Update fields
    result.marks_obtained = req.body.marks_obtained ?? result.marks_obtained;
    result.total_marks = req.body.total_marks ?? result.total_marks;
    result.semester = req.body.semester ?? result.semester;
    result.student_id = req.body.student_id ?? result.student_id;
    result.subject_id = req.body.subject_id ?? result.subject_id;

    // Save triggers pre-save hook for grade, grade_point, and status calculation
    await result.save();

    const populatedResult = await Result.findById(result._id)
      .populate('student_id', 'name roll_number')
      .populate('subject_id', 'subject_name subject_code')
      .populate('admin_id', 'name');

    res.json({ success: true, data: populatedResult });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a result
// @route   DELETE /api/results/:id
// @access  Private (Admin)
exports.deleteResult = async (req, res, next) => {
  try {
    const result = await Result.findById(req.params.id);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Result not found',
      });
    }

    await Result.findByIdAndDelete(req.params.id);
    res.json({
      success: true,
      message: 'Result deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get result by ID
// @route   GET /api/results/:id
// @access  Public
exports.getResultById = async (req, res, next) => {
  try {
    const result = await Result.findById(req.params.id)
      .populate('student_id', 'name roll_number class section')
      .populate('subject_id', 'subject_name subject_code total_marks')
      .populate('admin_id', 'name');

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Result not found',
      });
    }

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};