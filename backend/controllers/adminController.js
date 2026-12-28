const Admin = require('../models/Admin');
const { generateToken } = require('../middleware/auth');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const Result = require('../models/Result');

// @desc    Register a new admin
// @route   POST /api/admin/register
// @access  Public (for initial setup)
exports.registerAdmin = async (req, res, next) => {
  try {
    const { username, password, name, email, role } = req.body;

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ username });
    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: 'Admin with this username already exists',
      });
    }
    if(!username || !password || !name || !email ){
      return res.status(400).json({
        success: false,
        message: 'All fields are required',
      })
    }

    const admin = await Admin.create({ username, password, name, email, role });

    res.status(201).json({
      success: true,
      data: {
        _id: admin._id,
        username: admin.username,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        token: generateToken(admin._id),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login admin
// @route   POST /api/admin/login
// @access  Public
exports.loginAdmin = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    // Find admin by username
    const admin = await Admin.findOne({ username });
    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    // Check password
    const isMatch = await admin.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    res.json({
      success: true,
      data: {
        _id: admin._id,
        username: admin.username,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        token: generateToken(admin._id),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get admin profile
// @route   GET /api/admin/profile
// @access  Private
exports.getProfile = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin._id).select('-password');
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: 'Admin not found',
      });
    }
    res.json({ success: true, data: admin });
  } catch (error) {
    next(error);
  }
};


// Small helper: "3 hours ago", "2 days ago", etc.
function timeAgo(date) {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  const intervals = [
    { label: 'year', secs: 31536000 },
    { label: 'month', secs: 2592000 },
    { label: 'day', secs: 86400 },
    { label: 'hour', secs: 3600 },
    { label: 'minute', secs: 60 },
  ];
  for (const i of intervals) {
    const count = Math.floor(seconds / i.secs);
    if (count >= 1) return `${count} ${i.label}${count > 1 ? 's' : ''} ago`;
  }
  return 'Just now';
}

// @desc    Get dashboard stats
// @route   GET /api/admin/stats
// @access  Private
// @desc    Get admin dashboard analytics (stats + charts data)
// @route   GET /api/admin/stats
// @access  Private
exports.getDashboardStats = async (req, res) => {
  try {
    // ---------- Totals ----------
    const totalStudents = await Student.countDocuments();
    const totalResults = await Result.countDocuments();

    const startOfThisMonth = new Date();
    startOfThisMonth.setDate(1);
    startOfThisMonth.setHours(0, 0, 0, 0);

    const newStudentsThisMonth = await Student.countDocuments({
      createdAt: { $gte: startOfThisMonth },
    });
    const resultsThisMonth = await Result.countDocuments({
      createdAt: { $gte: startOfThisMonth },
    });

    // ---------- Pass / Fail + overall average score ----------
    const passFailAgg = await Result.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const passFailCounts = { Pass: 0, Fail: 0 };
    passFailAgg.forEach((item) => {
      if (item._id) passFailCounts[item._id] = item.count;
    });

    const passRate =
      totalResults > 0
        ? Number(((passFailCounts.Pass / totalResults) * 100).toFixed(1))
        : 0;

    const avgScoreAgg = await Result.aggregate([
      {
        $project: {
          percentage: {
            $multiply: [{ $divide: ['$marks_obtained', '$total_marks'] }, 100],
          },
        },
      },
      { $group: { _id: null, avgScore: { $avg: '$percentage' } } },
    ]);
    const averageScore = avgScoreAgg[0]
      ? Number(avgScoreAgg[0].avgScore.toFixed(1))
      : 0;

    // ---------- Monthly trend, last 6 months ----------
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const trendAgg = await Result.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $project: {
          percentage: {
            $multiply: [{ $divide: ['$marks_obtained', '$total_marks'] }, 100],
          },
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        },
      },
      {
        $group: {
          _id: { year: '$year', month: '$month' },
          avgScore: { $avg: '$percentage' },
          submissions: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];

    const trends = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const found = trendAgg.find(
        (t) => t._id.year === year && t._id.month === month
      );
      trends.push({
        month: monthNames[month - 1],
        avgScore: found ? Number(found.avgScore.toFixed(1)) : 0,
        submissions: found ? found.submissions : 0,
      });
    }

    // ---------- Top scorer per subject ----------
    // Sort every result by percentage first, then group by subject and
    // take the first (highest) one per group — a standard "top-N per
    // group" pattern in MongoDB aggregation.
    const subjectToppers = await Result.aggregate([
      {
        $project: {
          subject_id: 1,
          student_id: 1,
          marks_obtained: 1,
          total_marks: 1,
          percentage: {
            $multiply: [{ $divide: ['$marks_obtained', '$total_marks'] }, 100],
          },
        },
      },
      { $sort: { percentage: -1 } },
      {
        $group: {
          _id: '$subject_id',
          topPercentage: { $first: '$percentage' },
          studentId: { $first: '$student_id' },
          marksObtained: { $first: '$marks_obtained' },
          totalMarks: { $first: '$total_marks' },
        },
      },
      {
        $lookup: {
          from: 'subjects',
          localField: '_id',
          foreignField: '_id',
          as: 'subject',
        },
      },
      { $unwind: '$subject' },
      {
        $lookup: {
          from: 'students',
          localField: 'studentId',
          foreignField: '_id',
          as: 'student',
        },
      },
      { $unwind: '$student' },
      {
        $project: {
          _id: 0,
          subject: '$subject.subject_name',
          subjectCode: '$subject.subject_code',
          studentName: '$student.name',
          rollNumber: '$student.roll_number',
          marksObtained: 1,
          totalMarks: 1,
          percentage: { $round: ['$topPercentage', 1] },
        },
      },
      { $sort: { subjectCode: 1 } },
    ]);

    // ---------- Subject-wise average ----------
    const subjectPerformance = await Result.aggregate([
      {
        $project: {
          subject_id: 1,
          percentage: {
            $multiply: [{ $divide: ['$marks_obtained', '$total_marks'] }, 100],
          },
        },
      },
      {
        $group: { _id: '$subject_id', avgScore: { $avg: '$percentage' } },
      },
      {
        $lookup: {
          from: 'subjects',
          localField: '_id',
          foreignField: '_id',
          as: 'subject',
        },
      },
      { $unwind: '$subject' },
      {
        $project: {
          _id: 0,
          subject: '$subject.subject_name',
          score: { $round: ['$avgScore', 1] },
        },
      },
      { $sort: { score: -1 } },
    ]);

    // ---------- Top 10 performers by overall GPA ----------
    // Average each student's grade_point across ALL their results (every
    // semester/subject combined), the same 0-4.0 scale used for the
    // per-student GPA shown on the result page, then rank highest first.
    const topPerformersAgg = await Result.aggregate([
      {
        $group: {
          _id: '$student_id',
          avgGradePoint: { $avg: '$grade_point' },
          subjectCount: { $sum: 1 },
        },
      },
      // A student needs at least one result to be ranked at all.
      { $match: { subjectCount: { $gte: 1 } } },
      {
        $lookup: {
          from: 'students',
          localField: '_id',
          foreignField: '_id',
          as: 'student',
        },
      },
      { $unwind: '$student' },
      {
        $project: {
          _id: 0,
          studentId: '$student._id',
          name: '$student.name',
          roll_number: '$student.roll_number',
          class: '$student.class',
          section: '$student.section',
          // Capped at 4.0 for the same reason the per-student GPA is —
          // guards against an impossible value if grading rules change later.
          gpa: { $round: [{ $min: ['$avgGradePoint', 4.0] }, 2] },
          subjectCount: 1,
        },
      },
      { $sort: { gpa: -1 } },
      { $limit: 10 },
    ]);

    // ---------- Top 10 performers, per semester ----------
    // Same idea as above, but grouped by (student, semester) first so a
    // student's GPA for Semester 1 only reflects Semester 1 subjects —
    // then top 10 is taken independently within each semester.
    const topPerformersBySemesterAgg = await Result.aggregate([
      {
        $group: {
          _id: { student: '$student_id', semester: '$semester' },
          avgGradePoint: { $avg: '$grade_point' },
          subjectCount: { $sum: 1 },
        },
      },
      { $match: { subjectCount: { $gte: 1 } } },
      {
        $lookup: {
          from: 'students',
          localField: '_id.student',
          foreignField: '_id',
          as: 'student',
        },
      },
      { $unwind: '$student' },
      {
        $project: {
          _id: 0,
          studentId: '$student._id',
          semester: '$_id.semester',
          name: '$student.name',
          roll_number: '$student.roll_number',
          class: '$student.class',
          section: '$student.section',
          gpa: { $round: [{ $min: ['$avgGradePoint', 4.0] }, 2] },
        },
      },
      { $sort: { semester: 1, gpa: -1 } },
      {
        $group: {
          _id: '$semester',
          students: {
            $push: {
              studentId: '$studentId',
              name: '$name',
              roll_number: '$roll_number',
              class: '$class',
              section: '$section',
              gpa: '$gpa',
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          semester: '$_id',
          students: { $slice: ['$students', 10] },
        },
      },
      { $sort: { semester: 1 } },
    ]);

    // Reshape [{ semester, students }] into { "1": [...], "2": [...] }
    // so the frontend can index straight by the selected semester.
    const topPerformersBySemester = {};
    topPerformersBySemesterAgg.forEach((s) => {
      topPerformersBySemester[s.semester] = s.students;
    });

    // ---------- Recent activity ----------
    const recentResults = await Result.find()
      .sort({ createdAt: -1 })
      .limit(4)
      .populate('student_id', 'name')
      .populate('subject_id', 'subject_name');

    const recentStudents = await Student.find()
      .sort({ createdAt: -1 })
      .limit(4);

    const recentActivity = [
      ...recentResults.map((r) => ({
        id: `result-${r._id}`,
        text: `Result added for ${r.student_id?.name || 'a student'} — ${
          r.subject_id?.subject_name || 'Subject'
        } (${r.grade})`,
        date: r.createdAt,
      })),
      ...recentStudents.map((s) => ({
        id: `student-${s._id}`,
        text: `New student registered: ${s.name}`,
        date: s.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 6)
      .map(({ id, text, date }) => ({ id, text, time: timeAgo(date) }));

    res.json({
      success: true,
      data: {
        totalStudents,
        newStudentsThisMonth,
        totalResults,
        resultsThisMonth,
        passRate,
        averageScore,
        trends,
        subjectPerformance,
        subjectToppers,
        topPerformers: topPerformersAgg,
        topPerformersBySemester,
        passFail: [
          { name: 'Pass', value: passFailCounts.Pass },
          { name: 'Fail', value: passFailCounts.Fail },
        ],
        recentActivity,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load dashboard stats',
    });
  }
};
