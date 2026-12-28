import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { studentAPI, subjectAPI, resultAPI } from '../services/api';
import {
  HiOutlinePlus,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlineX,
  HiOutlineUsers,
  HiOutlineBookOpen,
  HiOutlineDocumentText,
  HiOutlineArrowLeft,
  HiOutlineChevronRight,
  HiOutlineSearch,
} from 'react-icons/hi';

const tabs = [
  { id: 'students', label: 'Students', icon: HiOutlineUsers },
  { id: 'subjects', label: 'Subjects', icon: HiOutlineBookOpen },
  { id: 'results', label: 'Results', icon: HiOutlineDocumentText },
];

// Sort options shared by the Students table and the Results student picker.
const STUDENT_SORT_OPTIONS = [
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
  { value: 'roll-asc', label: 'Roll No. (Low–High)' },
  { value: 'roll-desc', label: 'Roll No. (High–Low)' },
];

// Filters a list of students by name or roll number (case-insensitive).
const filterStudents = (list, query) => {
  if (!query.trim()) return list;
  const q = query.trim().toLowerCase();
  return list.filter(
    (s) =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.roll_number || '').toLowerCase().includes(q)
  );
};

// Sorts a list of students by name or roll number, either direction.
const sortStudents = (list, sortBy) => {
  const sorted = [...list];
  switch (sortBy) {
    case 'name-asc':
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      break;
    case 'name-desc':
      sorted.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
      break;
    case 'roll-asc':
      sorted.sort((a, b) =>
        (a.roll_number || '').localeCompare(b.roll_number || '', undefined, { numeric: true })
      );
      break;
    case 'roll-desc':
      sorted.sort((a, b) =>
        (b.roll_number || '').localeCompare(a.roll_number || '', undefined, { numeric: true })
      );
      break;
    default:
      break;
  }
  return sorted;
};

// Small reusable search + sort control bar used above both student lists.
const StudentSearchSortBar = ({ search, onSearchChange, sortBy, onSortChange }) => (
  <div className="flex flex-col sm:flex-row gap-3 mb-4">
    <div className="relative flex-1">
      <HiOutlineSearch className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search by name or roll number..."
        className="input-glass !pl-9"
      />
    </div>
    <select
      value={sortBy}
      onChange={(e) => onSortChange(e.target.value)}
      className="input-glass !w-auto"
    >
      {STUDENT_SORT_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value} className="bg-dark-800">
          Sort: {opt.label}
        </option>
      ))}
    </select>
  </div>
);

const ManageResults = () => {
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    return tabs.some((t) => t.id === tabParam) ? tabParam : 'students';
  });
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [results, setResults] = useState([]); // results for the currently selected student only
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});

  // Which semester's subjects to show (Subjects tab only). '' = all semesters.
  const [subjectSemesterFilter, setSubjectSemesterFilter] = useState('');

  // Which semester of a student's results to show (student dashboard only).
  const [resultSemesterFilter, setResultSemesterFilter] = useState('');

  // Which student's results dashboard is open (Results tab only).
  // null = show the student picker list instead of one student's results.
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Search + sort state for the Students tab table.
  const [studentSearch, setStudentSearch] = useState('');
  const [studentSortBy, setStudentSortBy] = useState('name-asc');

  // Search + sort state for the Results tab's student picker list.
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSortBy, setPickerSortBy] = useState('name-asc');

  // Sync the active tab if the ?tab= query param changes while already on
  // this page (e.g. clicking a different Quick Action card from the
  // dashboard doesn't remount this component, only updates the URL).
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && tabs.some((t) => t.id === tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    setSelectedStudent(null); // reset drill-down whenever the tab changes
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'results' && selectedStudent) {
      setResultSemesterFilter('');
      fetchStudentResults(selectedStudent._id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent]);

  // Lock page scroll behind the modal while it's open so the backdrop
  // truly covers the viewport instead of the page scrolling underneath it.
  useEffect(() => {
    document.body.style.overflow = showModal ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showModal]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'students') {
        const { data } = await studentAPI.getAll();
        if (data.success) setStudents(data.data);
      } else if (activeTab === 'subjects') {
        const { data } = await subjectAPI.getAll();
        if (data.success) setSubjects(data.data);
      } else {
        // Results tab: load the student list (to pick from) and the
        // subject list (needed for the Add/Edit Result form).
        const [studentsRes, subjectsRes] = await Promise.all([
          studentAPI.getAll(),
          subjectAPI.getAll(),
        ]);
        if (studentsRes.data.success) setStudents(studentsRes.data.data);
        if (subjectsRes.data.success) setSubjects(subjectsRes.data.data);
      }
    } catch (err) {
      console.error('fetchData error:', err);
      toast.error(err.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  // Fetch just one student's results, for their dashboard view.
  // NOTE: assumes resultAPI.getAll(params) forwards params as an axios
  // query-string config (e.g. axios.get(url, { params })), matching the
  // backend's getResults, which already filters on req.query.student_id.
  // If your resultAPI.getAll() doesn't accept a params argument yet,
  // add one in services/api.js.
  const fetchStudentResults = async (studentId) => {
    setLoading(true);
    try {
      const { data } = await resultAPI.getAll({ student_id: studentId });
      if (data.success) setResults(data.data);
    } catch (err) {
      console.error('fetchStudentResults error:', err);
      toast.error(err.response?.data?.message || 'Failed to fetch results');
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    if (activeTab === 'students') {
      setFormData({ roll_number: '', name: '', email: '', phone: '', class: '', section: '' });
    } else if (activeTab === 'subjects') {
      setFormData({ subject_code: '', subject_name: '', total_marks: 100, passing_marks: 40, semester: 1 });
    } else {
      setFormData({
        student_id: selectedStudent ? selectedStudent._id : '',
        subject_id: '',
        marks_obtained: '',
        total_marks: 100,
        semester: 1,
      });
    }
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    if (activeTab === 'students') {
      setFormData({ roll_number: item.roll_number, name: item.name, email: item.email, phone: item.phone || '', class: item.class, section: item.section });
    } else if (activeTab === 'subjects') {
      setFormData({ subject_code: item.subject_code, subject_name: item.subject_name, total_marks: item.total_marks, passing_marks: item.passing_marks, semester: item.semester });
    } else {
      setFormData({
        student_id: item.student_id?._id || '',
        subject_id: item.subject_id?._id || '',
        marks_obtained: item.marks_obtained,
        total_marks: item.total_marks,
        semester: item.semester,
      });
    }
    setShowModal(true);
  };

  const refreshAfterChange = () => {
    if (activeTab === 'results' && selectedStudent) {
      fetchStudentResults(selectedStudent._id);
    } else {
      fetchData();
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    try {
      const api = activeTab === 'students' ? studentAPI : activeTab === 'subjects' ? subjectAPI : resultAPI;
      await api.delete(id);
      toast.success('Deleted successfully');
      refreshAfterChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const api = activeTab === 'students' ? studentAPI : activeTab === 'subjects' ? subjectAPI : resultAPI;
      if (editingItem) {
        await api.update(editingItem._id, formData);
        toast.success('Updated successfully');
      } else {
        await api.create(formData);
        toast.success('Created successfully');
      }
      setShowModal(false);
      refreshAfterChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const handleChange = (e) => {
    const val = e.target.type === 'number' ? Number(e.target.value) : e.target.value;

    if (activeTab === 'results' && e.target.name === 'semester') {
      // Changing semester may invalidate the currently selected subject
      // (it might not belong to the new semester) — clear it so the
      // admin can't accidentally submit a mismatched subject/semester pair.
      const stillValid = subjects.some(
        (s) => s._id === formData.subject_id && String(s.semester) === String(val)
      );
      setFormData({ ...formData, semester: val, subject_id: stillValid ? formData.subject_id : '' });
      return;
    }

    setFormData({ ...formData, [e.target.name]: val });
  };

  const renderForm = () => {
    if (activeTab === 'students') return (
      <>
        <FormField label="Roll Number" name="roll_number" value={formData.roll_number} onChange={handleChange} placeholder="e.g. 2024001" />
        <FormField label="Name" name="name" value={formData.name} onChange={handleChange} placeholder="Full name" />
        <FormField label="Email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="email@example.com" />
        <FormField label="Phone" name="phone" value={formData.phone} onChange={handleChange} placeholder="Phone number" />
        <FormField label="Degree Program" name="class" value={formData.class} onChange={handleChange} placeholder="e.g. BIT, BSc.CSIT, BCA" />
        <FormField label="Section" name="section" value={formData.section} onChange={handleChange} placeholder="e.g. A" />
      </>
    );
    if (activeTab === 'subjects') return (
      <>
        <FormField label="Subject Code" name="subject_code" value={formData.subject_code} onChange={handleChange} placeholder="e.g. CS101" />
        <FormField label="Subject Name" name="subject_name" value={formData.subject_name} onChange={handleChange} placeholder="e.g. Data Structures" />
        <FormField label="Total Marks" name="total_marks" type="number" value={formData.total_marks} onChange={handleChange} />
        <FormField label="Passing Marks" name="passing_marks" type="number" value={formData.passing_marks} onChange={handleChange} />
        <FormField label="Semester" name="semester" type="number" value={formData.semester} onChange={handleChange} placeholder="1-8" />
      </>
    );
    // Results form — student is locked in when opened from a student's
    // dashboard; only shown as a dropdown if somehow opened without one.
    // Semester comes before Subject so the subject list can be filtered
    // down to only subjects that belong to the chosen semester.
    const subjectsForSemester = formData.semester
      ? subjects.filter((s) => String(s.semester) === String(formData.semester))
      : subjects;

    return (
      <>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">Student</label>
          {selectedStudent ? (
            <div className="input-glass opacity-70 cursor-not-allowed">
              {selectedStudent.name} ({selectedStudent.roll_number})
            </div>
          ) : (
            <select name="student_id" value={formData.student_id} onChange={handleChange} className="input-glass" required>
              <option value="" className="bg-dark-800">Select Student</option>
              {students.map(s => <option key={s._id} value={s._id} className="bg-dark-800">{s.name} ({s.roll_number})</option>)}
            </select>
          )}
        </div>
        <FormField label="Semester" name="semester" type="number" value={formData.semester} onChange={handleChange} />
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">Subject</label>
          <select name="subject_id" value={formData.subject_id} onChange={handleChange} className="input-glass" required>
            <option value="" className="bg-dark-800">
              {subjectsForSemester.length ? 'Select Subject' : 'No subjects in this semester'}
            </option>
            {subjectsForSemester.map(s => <option key={s._id} value={s._id} className="bg-dark-800">{s.subject_name} ({s.subject_code})</option>)}
          </select>
          {!subjectsForSemester.length && formData.semester && (
            <p className="text-xs text-amber-400 mt-1.5">
              No subjects are assigned to Semester {formData.semester} yet — add one under the Subjects tab first.
            </p>
          )}
        </div>
        <FormField label="Marks Obtained" name="marks_obtained" type="number" value={formData.marks_obtained} onChange={handleChange} />
        <FormField label="Total Marks" name="total_marks" type="number" value={formData.total_marks} onChange={handleChange} />
      </>
    );
  };

  const gradeBadgeClass = (grade) => (
    grade === 'A+' ? 'grade-a-plus' :
      grade === 'A' ? 'grade-a' :
        grade === 'B+' ? 'grade-b-plus' :
          grade === 'B' ? 'grade-b' :
            grade === 'C+' ? 'grade-c-plus' :
              grade === 'C' ? 'grade-c' :
                grade === 'D' ? 'grade-d' :
                  'grade-ng'
  );

  const Spinner = () => (
    <div className="flex justify-center py-20">
      <div className="w-10 h-10 border-4 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
    </div>
  );

  // Students / Subjects tables
  const renderTable = () => {
    if (loading) return <Spinner />;

    if (activeTab === 'students') {
      if (!students.length) return <div className="glass-card text-center py-12"><p className="text-gray-400">No records found. Click "Add New" to create one.</p></div>;

      const displayedStudents = sortStudents(filterStudents(students, studentSearch), studentSortBy);

      return (
        <div>
          <StudentSearchSortBar
            search={studentSearch}
            onSearchChange={setStudentSearch}
            sortBy={studentSortBy}
            onSortChange={setStudentSortBy}
          />
          {!displayedStudents.length ? (
            <div className="glass-card text-center py-12"><p className="text-gray-400">No students match "{studentSearch}".</p></div>
          ) : (
            <div className="overflow-x-auto"><table className="table-glass"><thead><tr><th>#</th><th>Roll No.</th><th>Name</th><th>Email</th><th>Class</th><th>Section</th><th>Actions</th></tr></thead><tbody>
              {displayedStudents.map((s, i) => <tr key={s._id}><td className="text-gray-500">{i + 1}</td><td className="font-mono text-accent-cyan text-sm">{s.roll_number}</td><td className="text-white font-medium">{s.name}</td><td className="text-gray-400 text-sm">{s.email}</td><td className="text-gray-300">{s.class}</td><td className="text-gray-300">{s.section}</td><td><div className="flex gap-2"><button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-400 transition-colors"><HiOutlinePencil className="w-4 h-4" /></button><button onClick={() => handleDelete(s._id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-400 transition-colors"><HiOutlineTrash className="w-4 h-4" /></button></div></td></tr>)}
            </tbody></table></div>
          )}
        </div>
      );
    }

    // Subjects tab: filterable by semester
    const filteredSubjects = subjectSemesterFilter
      ? subjects.filter((s) => String(s.semester) === String(subjectSemesterFilter))
      : subjects;

    // Only include real semester numbers here — a subject saved before the
    // semester field existed will have semester === undefined, which must
    // never become a dropdown option (it can't be filtered back to safely).
    const subjectSemesters = [...new Set(
      subjects.map((s) => s.semester).filter((sem) => sem !== undefined && sem !== null)
    )].sort((a, b) => a - b);

    const missingSemesterCount = subjects.filter(
      (s) => s.semester === undefined || s.semester === null
    ).length;

    return (
      <div>
        <div className="flex items-center gap-3 mb-4">
          <label className="text-sm text-gray-400">Semester:</label>
          <select
            value={subjectSemesterFilter}
            onChange={(e) => setSubjectSemesterFilter(e.target.value)}
            className="input-glass !w-auto"
          >
            <option value="" className="bg-dark-800">All Semesters</option>
            {subjectSemesters.map((sem) => (
              <option key={sem} value={sem} className="bg-dark-800">Semester {sem}</option>
            ))}
          </select>
        </div>

        {missingSemesterCount > 0 && (
          <div className="glass-card !p-4 mb-4 border border-amber-500/30">
            <p className="text-sm text-amber-300">
              {missingSemesterCount} subject{missingSemesterCount > 1 ? 's are' : ' is'} missing a semester —
              edit {missingSemesterCount > 1 ? 'them' : 'it'} to set one, otherwise {missingSemesterCount > 1 ? 'they' : 'it'} won't show under any semester filter.
            </p>
          </div>
        )}

        {!filteredSubjects.length ? (
          <div className="glass-card text-center py-12"><p className="text-gray-400">No subjects found for this filter.</p></div>
        ) : (
          <div className="overflow-x-auto"><table className="table-glass"><thead><tr><th>#</th><th>Code</th><th>Name</th><th>Total Marks</th><th>Passing Marks</th><th>Semester</th><th>Actions</th></tr></thead><tbody>
            {filteredSubjects.map((s, i) => <tr key={s._id}><td className="text-gray-500">{i + 1}</td><td className="font-mono text-accent-purple text-sm">{s.subject_code}</td><td className="text-white font-medium">{s.subject_name}</td><td className="text-gray-300">{s.total_marks}</td><td className="text-gray-300">{s.passing_marks}</td><td className={s.semester ? 'text-gray-300' : 'text-amber-400 text-sm'}>{s.semester ? `Sem ${s.semester}` : 'Not set'}</td><td><div className="flex gap-2"><button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-400 transition-colors"><HiOutlinePencil className="w-4 h-4" /></button><button onClick={() => handleDelete(s._id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-400 transition-colors"><HiOutlineTrash className="w-4 h-4" /></button></div></td></tr>)}
          </tbody></table></div>
        )}
      </div>
    );
  };

  // Results tab, step 1: pick a student
  const renderStudentPicker = () => {
    if (loading) return <Spinner />;
    if (!students.length) {
      return <div className="glass-card text-center py-12"><p className="text-gray-400">No students found. Add a student first.</p></div>;
    }

    const displayedStudents = sortStudents(filterStudents(students, pickerSearch), pickerSortBy);

    return (
      <div>
        <StudentSearchSortBar
          search={pickerSearch}
          onSearchChange={setPickerSearch}
          sortBy={pickerSortBy}
          onSortChange={setPickerSortBy}
        />
        {!displayedStudents.length ? (
          <div className="glass-card text-center py-12"><p className="text-gray-400">No students match "{pickerSearch}".</p></div>
        ) : (
          <div className="glass-card !p-0 overflow-hidden">
            {displayedStudents.map((s, i) => (
              <button
                key={s._id}
                onClick={() => setSelectedStudent(s)}
                className={`w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/5 transition-colors ${i !== displayedStudents.length - 1 ? 'border-b border-white/5' : ''}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center text-white font-bold flex-shrink-0">
                    {s.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-white font-medium">{s.name}</p>
                    <p className="text-xs text-gray-500 font-mono">{s.roll_number} · {s.class} - {s.section}</p>
                  </div>
                </div>
                <HiOutlineChevronRight className="w-5 h-5 text-gray-500 flex-shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Results tab, step 2: one student's dashboard (view/add/edit/delete their results)
  const renderStudentDashboard = () => (
    <div>
      <button
        onClick={() => setSelectedStudent(null)}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm mb-5"
      >
        <HiOutlineArrowLeft className="w-4 h-4" /> Back to students
      </button>

      <div className="glass-card mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-primary flex items-center justify-center text-white text-xl font-bold flex-shrink-0">
            {selectedStudent.name.charAt(0)}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">{selectedStudent.name}</h2>
            <p className="text-sm text-gray-400 font-mono">
              {selectedStudent.roll_number} · {selectedStudent.class} - {selectedStudent.section}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : !results.length ? (
        <div className="glass-card text-center py-12">
          <p className="text-gray-400">No results yet for this student. Click "Add New" to create one.</p>
        </div>
      ) : (
        <>
          {(() => {
            const resultSemesters = [...new Set(results.map((r) => r.semester))].sort((a, b) => a - b);
            const filteredResults = resultSemesterFilter
              ? results.filter((r) => String(r.semester) === String(resultSemesterFilter))
              : results;

            return (
              <>
                {resultSemesters.length > 1 && (
                  <div className="flex items-center gap-3 mb-4">
                    <label className="text-sm text-gray-400">Semester:</label>
                    <select
                      value={resultSemesterFilter}
                      onChange={(e) => setResultSemesterFilter(e.target.value)}
                      className="input-glass !w-auto"
                    >
                      <option value="" className="bg-dark-800">All Semesters</option>
                      {resultSemesters.map((sem) => (
                        <option key={sem} value={sem} className="bg-dark-800">Semester {sem}</option>
                      ))}
                    </select>
                  </div>
                )}

                {!filteredResults.length ? (
                  <div className="glass-card text-center py-12">
                    <p className="text-gray-400">No results for this semester.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-glass">
                      <thead>
                        <tr>
                          <th>#</th><th>Subject</th><th>Marks</th><th>Grade</th><th>Status</th><th>Sem</th><th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredResults.map((r, i) => (
                          <tr key={r._id}>
                            <td className="text-gray-500">{i + 1}</td>
                            <td>
                              <span className="text-gray-300 text-sm">{r.subject_id?.subject_name}</span><br />
                              <span className="text-xs text-gray-500 font-mono">{r.subject_id?.subject_code}</span>
                            </td>
                            <td className="text-white font-semibold">{r.marks_obtained}/{r.total_marks}</td>
                            <td><span className={`grade-badge ${gradeBadgeClass(r.grade)}`}>{r.grade}</span></td>
                            <td><span className={r.status === 'Pass' ? 'status-pass' : 'status-fail'}>{r.status}</span></td>
                            <td className="text-gray-300">{r.semester}</td>
                            <td>
                              <div className="flex gap-2">
                                <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-400 transition-colors"><HiOutlinePencil className="w-4 h-4" /></button>
                                <button onClick={() => handleDelete(r._id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-400 transition-colors"><HiOutlineTrash className="w-4 h-4" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}
    </div>
  );

  // "Add New" is hidden on the plain student-picker screen — you need to
  // pick a student first before adding a result for them.
  const showAddButton = activeTab !== 'results' || selectedStudent;

  return (
    <div className="min-h-screen py-10 px-4">
      <div className="max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Manage <span className="gradient-text">Records</span></h1>
            <p className="text-gray-400 mt-1">Add, update, or delete students, subjects, and results</p>
          </div>
          {showAddButton && (
            <button onClick={openAdd} className="btn-gradient flex items-center gap-2">
              <HiOutlinePlus className="w-5 h-5" />Add New
            </button>
          )}
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8 p-1 rounded-xl bg-dark-800/50 border border-white/10 w-fit">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 ${activeTab === tab.id ? 'bg-gradient-primary text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
              <tab.icon className="w-4 h-4" />{tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'results'
          ? (selectedStudent ? renderStudentDashboard() : renderStudentPicker())
          : renderTable()}

        {/* Modal — rendered via portal directly into document.body so it
            always overlays the full viewport, regardless of any transformed
            or animated ancestor (e.g. Framer Motion page wrappers), and
            always sits above the page footer. */}
        {createPortal(
          <AnimatePresence>
            {showModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setShowModal(false);
                }}
              >
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="glass-card !p-8 w-full max-w-lg max-h-[90vh] overflow-y-auto relative"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl" style={{ background: 'linear-gradient(90deg, #06b6d4, #8b5cf6)' }} />
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-display font-bold text-white">
                      {editingItem ? 'Edit' : 'Add'} {activeTab === 'students' ? 'Student' : activeTab === 'subjects' ? 'Subject' : 'Result'}
                      {activeTab === 'results' && selectedStudent && !editingItem && (
                        <span className="block text-sm font-normal text-gray-400 mt-1">for {selectedStudent.name}</span>
                      )}
                    </h2>
                    <button onClick={() => setShowModal(false)} className="p-2 rounded-lg hover:bg-white/10 text-gray-400 transition-colors"><HiOutlineX className="w-5 h-5" /></button>
                  </div>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {renderForm()}
                    <div className="flex gap-3 pt-4">
                      <button type="submit" className="btn-gradient flex-1">{editingItem ? 'Update' : 'Create'}</button>
                      <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">Cancel</button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
      </div>
    </div>
  );
};

const FormField = ({ label, name, type = 'text', value, onChange, placeholder }) => (
  <div>
    <label className="block text-sm font-medium text-gray-300 mb-2">{label}</label>
    <input type={type} name={name} value={value} onChange={onChange} placeholder={placeholder} className="input-glass" required />
  </div>
);

export default ManageResults;
