import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { resultAPI } from '../services/api';
import {
    HiOutlineArrowLeft,
    HiOutlineAcademicCap,
    HiOutlineUser,
    HiOutlineMail,
    HiOutlinePhone,
    HiOutlineDownload,
    HiOutlineChartBar,
} from 'react-icons/hi';

const StudentProfile = () => {
    const { rollNumber } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [resultData, setResultData] = useState(null);
    const [downloading, setDownloading] = useState(false);

    // Selection state for what goes into the marksheet
    const [selectedSemester, setSelectedSemester] = useState('all');
    const [includeSummary, setIncludeSummary] = useState(true);
    const [includeRemarks, setIncludeRemarks] = useState(true);
    const [includeSignature, setIncludeSignature] = useState(false);

    useEffect(() => {
        fetchProfile(rollNumber);
    }, [rollNumber]);

    const fetchProfile = async (roll) => {
        setLoading(true);
        setError('');
        try {
            const { data } = await resultAPI.getByRollNumber(roll);
            if (data.success) {
                setResultData(data.data);
            }
        } catch (err) {
            const message =
                err.response?.data?.message || 'Failed to load profile';
            setError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    const getGPAColor = (gpa) => {
        if (gpa >= 3.6) return 'text-emerald-400';
        if (gpa >= 3.4) return 'text-teal-400';
        if (gpa >= 3.2) return 'text-cyan-400';
        if (gpa >= 2.8) return 'text-blue-400';
        if (gpa >= 2.4) return 'text-violet-400';
        if (gpa >= 2.0) return 'text-amber-400';
        return 'text-red-400';
    };

    // subject_id may or may not be populated by the backend — handle both
    const getSubjectName = (r) => {
        if (r.subject_id && typeof r.subject_id === 'object') {
            return (
                r.subject_id.name ||
                r.subject_id.subject_name ||
                r.subject_id.title ||
                r.subject_id.code ||
                '-'
            );
        }
        return r.subject?.name || r.subjectName || '-';
    };

    // Derive available semesters from resultData (works whether or not
    // the API returns a dedicated `semesters` array)
    const availableSemesters =
        resultData?.semesters ||
        (resultData?.results
            ? [...new Set(resultData.results.map((r) => r.semester))].sort(
                (a, b) => a - b
            )
            : []);

    const handleDownloadMarksheet = () => {
        if (!resultData) return;
        setDownloading(true);
        try {
            const { student, gpa, semesterGPA, results } = resultData;

            // Filter results by the chosen semester
            const filteredResults =
                selectedSemester === 'all'
                    ? results
                    : results.filter((r) => String(r.semester) === selectedSemester);

            const filteredPassCount = filteredResults.filter(
                (r) => r.status === 'Pass'
            ).length;
            const filteredFailCount = filteredResults.length - filteredPassCount;

            const doc = new jsPDF();

            // Header
            doc.setFontSize(18);
            doc.setFont('helvetica', 'bold');
            doc.text('Official Marksheet', 105, 18, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(
                selectedSemester === 'all'
                    ? 'All Semesters'
                    : `Semester ${selectedSemester}`,
                105,
                25,
                { align: 'center' }
            );
            doc.text(`Generated: ${new Date().toLocaleDateString()}`, 105, 30, {
                align: 'center',
            });

            // Student info block
            doc.setFontSize(11);
            let y = 42;
            const info = [
                [`Name:`, student.name],
                [`Roll Number:`, student.roll_number],
                [`Email:`, student.email],
                [`Class / Section:`, `${student.class} - ${student.section}`],
            ];
            info.forEach(([label, value]) => {
                doc.setFont('helvetica', 'bold');
                doc.text(label, 14, y);
                doc.setFont('helvetica', 'normal');
                doc.text(String(value), 55, y);
                y += 7;
            });

            // // Summary row
            // y += 3;
            // doc.setFont('helvetica', 'bold');
            // doc.text(
            //     `Subjects: ${filteredResults.length}    Passed: ${filteredPassCount}    Failed: ${filteredFailCount}`,
            //     14,
            //     y
            // );
            // y += 8;

            // Results table
            const head = includeRemarks
                ? [['Semester', 'Subject', 'Marks Obtained', 'Total Marks', 'Grade', 'Grade Point', 'Remarks']]
                : [['Semester', 'Subject', 'Marks Obtained', 'Total Marks', 'Grade', 'Grade Point']];

            const body = filteredResults.map((r) => {
                const row = [
                    r.semester,
                    getSubjectName(r),
                    r.marks_obtained,
                    r.total_marks,
                    r.grade,
                    r.grade_point,
                ];
                if (includeRemarks) {
                    // grade_description (e.g. "Excellent") is more informative than
                    // a bare Pass/Fail, so prefer it and fall back to status
                    row.push(r.grade_description || r.status || '-');
                }
                return row;
            });

            autoTable(doc, {
                startY: y,
                head,
                body,
                theme: 'grid',
                headStyles: { fillColor: [59, 130, 246] },
                styles: { fontSize: 9 },
            });

            // GPA summary table — only meaningful when showing all semesters
            if (includeSummary && selectedSemester === 'all' && semesterGPA) {
                const finalY = doc.lastAutoTable.finalY + 10;
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(11);
                doc.text('GPA Summary', 14, finalY);

                autoTable(doc, {
                    startY: finalY + 4,
                    head: [['Semester', 'GPA']],
                    body: Object.entries(semesterGPA).map(([sem, val]) => [
                        `Sem ${sem}`,
                        val,
                    ]),
                    theme: 'striped',
                    headStyles: { fillColor: [139, 92, 246] },
                    styles: { fontSize: 9 },
                });

                const overallY = doc.lastAutoTable.finalY + 8;
                doc.setFont('helvetica', 'bold');
                doc.text(`Overall GPA: ${gpa} / 4.0`, 14, overallY);
            }

            // Signature / seal placeholder
            if (includeSignature) {
                const pageHeight = doc.internal.pageSize.height;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(10);
                doc.text('_______________________', 14, pageHeight - 25);
                doc.text('Controller of Examinations', 14, pageHeight - 20);
                doc.text('_______________________', 150, pageHeight - 25);
                doc.text('Official Seal', 150, pageHeight - 20);
            }

            const suffix =
                selectedSemester === 'all' ? 'All' : `Sem${selectedSemester}`;
            doc.save(`Marksheet_${student.roll_number}_${suffix}.pdf`);
            toast.success('Marksheet downloaded');
        } catch (err) {
            console.error(err);
            toast.error('Failed to generate marksheet');
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="min-h-screen py-10 px-4">
            <div className="max-w-4xl mx-auto">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
                >
                    <HiOutlineArrowLeft className="w-4 h-4" />
                    Back to results
                </button>

                {loading && (
                    <div className="flex justify-center py-20">
                        <div className="w-12 h-12 border-4 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
                    </div>
                )}

                {error && !loading && (
                    <div className="glass-card text-center py-12 border-red-500/20">
                        <h3 className="text-xl font-semibold text-white mb-2">
                            Profile Not Found
                        </h3>
                        <p className="text-gray-400">{error}</p>
                    </div>
                )}

                {resultData && !loading && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-8"
                    >
                        {/* Profile header */}
                        <div className="glass-card">
                            <div className="flex flex-col sm:flex-row items-center gap-6">
                                <div className="w-24 h-24 rounded-2xl bg-gradient-primary flex items-center justify-center flex-shrink-0">
                                    <span className="text-4xl font-bold text-white">
                                        {resultData.student.name.charAt(0)}
                                    </span>
                                </div>
                                <div className="flex-1 text-center sm:text-left">
                                    <h2 className="text-2xl font-bold text-white mb-1">
                                        {resultData.student.name}
                                    </h2>
                                    <p className="text-accent-cyan font-mono text-sm mb-3">
                                        {resultData.student.roll_number}
                                    </p>
                                    <div className="flex flex-wrap justify-center sm:justify-start gap-4 text-sm text-gray-400">
                                        <span className="flex items-center gap-1">
                                            <HiOutlineMail className="w-4 h-4" />
                                            {resultData.student.email}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <HiOutlinePhone className="w-4 h-4" />
                                            {resultData.student.phone} 
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Quick stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div className="glass-card text-center py-5">
                                <p className="text-xs text-gray-500 mb-1">Overall GPA</p>
                                <p className={`text-2xl font-bold ${getGPAColor(resultData.gpa)}`}>
                                    {resultData.gpa}
                                </p>
                            </div>
                            <div className="glass-card text-center py-5">
                                <p className="text-xs text-gray-500 mb-1">Subjects</p>
                                <p className="text-2xl font-bold text-white">
                                    {resultData.totalSubjects}
                                </p>
                            </div>
                            <div className="glass-card text-center py-5">
                                <p className="text-xs text-gray-500 mb-1">Passed</p>
                                <p className="text-2xl font-bold text-emerald-400">
                                    {resultData.passCount}
                                </p>
                            </div>
                            <div className="glass-card text-center py-5">
                                <p className="text-xs text-gray-500 mb-1">Failed</p>
                                <p className="text-2xl font-bold text-red-400">
                                    {resultData.failCount}
                                </p>
                            </div>
                        </div>

                        {/* Marksheet options panel */}
                        <div className="glass-card">
                            <h3 className="text-lg font-semibold text-white mb-4">
                                Marksheet Options
                            </h3>

                            {/* Semester selector */}
                            <div className="mb-5">
                                <label className="text-sm text-gray-400 block mb-2">
                                    Semester
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        onClick={() => setSelectedSemester('all')}
                                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${selectedSemester === 'all'
                                                ? 'bg-gradient-to-r from-cyan-500 to-violet-500 text-white'
                                                : 'bg-white/5 text-gray-400 hover:bg-white/10'
                                            }`}
                                    >
                                        All Semesters
                                    </button>
                                    {availableSemesters.map((sem) => (
                                        <button
                                            key={sem}
                                            onClick={() => setSelectedSemester(String(sem))}
                                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${selectedSemester === String(sem)
                                                    ? 'bg-gradient-to-r from-cyan-500 to-violet-500 text-white'
                                                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                                                }`}
                                        >
                                            Sem {sem}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Extra options */}
                            <div className="mb-6 space-y-3">
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeSummary}
                                        onChange={(e) => setIncludeSummary(e.target.checked)}
                                        className="w-4 h-4 rounded accent-cyan-500"
                                    />
                                    <span className="text-sm text-gray-300">
                                        Include GPA summary table (only applies to "All Semesters")
                                    </span>
                                </label>
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeRemarks}
                                        onChange={(e) => setIncludeRemarks(e.target.checked)}
                                        className="w-4 h-4 rounded accent-cyan-500"
                                    />
                                    <span className="text-sm text-gray-300">
                                        Include grade remarks (Outstanding / Excellent / Pass / Fail etc.)
                                    </span>
                                </label>
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeSignature}
                                        onChange={(e) => setIncludeSignature(e.target.checked)}
                                        className="w-4 h-4 rounded accent-cyan-500"
                                    />
                                    <span className="text-sm text-gray-300">
                                        Add signature / seal placeholder
                                    </span>
                                </label>
                            </div>

                            <button
                                onClick={handleDownloadMarksheet}
                                disabled={downloading}
                                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 w-full sm:w-auto"
                            >
                                <HiOutlineDownload className="w-5 h-5" />
                                {downloading ? 'Generating...' : 'Download Marksheet'}
                            </button>
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
};

export default StudentProfile;