import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  HiOutlineUserGroup,
  HiOutlineDocumentText,
  HiOutlineCheckCircle,
  HiOutlineChartBar,
  HiOutlineDotsVertical,
  HiOutlineClock,
  HiOutlinePlusCircle
} from 'react-icons/hi';
import { HiOutlineTrophy } from 'react-icons/hi2';




import { adminAPI } from '../services/api';
import { Link } from 'react-router-dom';

const PASS_FAIL_COLORS = { Pass: '#06b6d4', Fail: '#ec4899' };

// Custom tooltip so recharts matches the dark glass theme
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-dark-900/95 border border-white/10 rounded-lg px-3 py-2 shadow-xl backdrop-blur-sm">
      {label && <p className="text-xs text-gray-400 mb-1">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey} className="text-sm font-medium text-white">
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
};

const StatCardSkeleton = () => (
  <div className="glass-card !p-5 animate-pulse">
    <div className="w-10 h-10 rounded-xl bg-white/5 mb-4" />
    <div className="h-6 w-20 bg-white/5 rounded mb-2" />
    <div className="h-3 w-24 bg-white/5 rounded" />
  </div>
);

const ChartSkeleton = ({ className = '' }) => (
  <div className={`glass-card !p-6 animate-pulse ${className}`}>
    <div className="h-4 w-40 bg-white/5 rounded mb-2" />
    <div className="h-3 w-56 bg-white/5 rounded mb-6" />
    <div className="h-64 bg-white/5 rounded" />
  </div>
);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [leaderboardScope, setLeaderboardScope] = useState('overall'); // 'overall' | semester number as string

  useEffect(() => {
    let mounted = true;

    const fetchStats = async () => {
      try {
        setLoading(true);
        const { data } = await adminAPI.getStats();
        if (mounted && data.success) {
          setStats(data.data);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          const message =
            err.response?.data?.message || 'Failed to load dashboard data';
          setError(message);
          toast.error(message);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchStats();
    return () => {
      mounted = false;
    };
  }, []);

  // Derive a genuine month-over-month change from the trend data
  // (no fabricated percentages — only what we can actually compute)
  const trends = stats?.trends || [];

  const lastMonth = trends[trends.length - 1];
  const prevMonth = trends[trends.length - 2];


  const scoreDelta =
    lastMonth && prevMonth
      ? Number((lastMonth.avgScore - prevMonth.avgScore).toFixed(1))
      : null;



  const submissionsDelta =
    lastMonth && prevMonth
      ? lastMonth.submissions - prevMonth.submissions
      : null;



  const statCards = stats
    ? [
      {
        label: 'Total Students',
        value: stats.totalStudents.toLocaleString(),
        sublabel: `+${stats.newStudentsThisMonth} this month`,
        icon: HiOutlineUserGroup,
      },
      {
        label: 'Results Published',
        value: stats.totalResults.toLocaleString(),
        sublabel: `+${stats.resultsThisMonth} this month`,
        icon: HiOutlineDocumentText,
      },
      {
        label: 'Pass Rate',
        value: `${stats.passRate}%`,
        sublabel:
          scoreDelta === null
            ? 'Overall'
            : `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} pts vs last month`,
        icon: HiOutlineCheckCircle,
      },
      {
        label: 'Average Score',
        value: stats.averageScore,
        sublabel:
          submissionsDelta === null
            ? 'Overall'
            : `${submissionsDelta >= 0 ? '+' : ''}${submissionsDelta} results vs last month`,
        icon: HiOutlineChartBar,
      },
    ]
    : [];

  const passFailData = (stats?.passFail || []).map((d) => ({
    ...d,
    color: PASS_FAIL_COLORS[d.name] || '#8b5cf6',
  }));

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-7xl mx-auto"
      >
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white">
            Dashboard
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Results and performance at a glance
          </p>
        </div>

        {error && !loading && (
          <div className="glass-card !p-5 mb-6 border border-pink-500/30">
            <p className="text-sm text-pink-300">
              Couldn't load dashboard data: {error}
            </p>
          </div>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 ">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))
            : statCards.map(({ label, value, sublabel, icon: Icon }) => (
              <div key={label} className="glass-card !p-5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(6,182,212,0.15), rgba(139,92,246,0.15))',
                  }}
                >
                  <Icon className="w-5 h-5 text-accent-cyan" />
                </div>
                <p className="text-2xl font-display font-bold text-white">
                  {value}
                </p>
                <p className="text-gray-400 text-xs mt-1">{label}</p>
                <p className="text-gray-500 text-xs mt-2">{sublabel}</p>
              </div>
            ))}
        </div>


        {/* Quick actions row */}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10 "
        >
          {[
            // {
            //   icon: HiOutlinePlusCircle,
            //   title: 'Add Student',
            //   desc: 'Register a new student in the system',
            //   link: '/admin/manage',
            //   gradient: 'from-cyan-500/20 to-cyan-500/5',
            // },
            // {
            //   icon: HiOutlinePlusCircle,
            //   title: 'Add Subject',
            //   desc: 'Create a new subject entry',
            //   link: '/admin/manage',
            //   gradient: 'from-violet-500/20 to-violet-500/5',
            // },
            // {
            //   icon: HiOutlinePlusCircle,
            //   title: 'Add Result',
            //   desc: 'Enter marks for a student',
            //   link: '/admin/manage',
            //   gradient: 'from-emerald-500/20 to-emerald-500/5',
            // },

            // add this to navigate to the correct tab with the correct query param, so that the modal opens on the right tab

            {
              icon: HiOutlinePlusCircle,
              title: 'Add Student',
              desc: 'Register a new student in the system',
              link: '/admin/manage?tab=students',
              gradient: 'from-cyan-500/20 to-cyan-500/5',
            },
            {
              icon: HiOutlinePlusCircle,
              title: 'Add Subject',
              desc: 'Create a new subject entry',
              link: '/admin/manage?tab=subjects',
              gradient: 'from-violet-500/20 to-violet-500/5',
            },
            {
              icon: HiOutlinePlusCircle,
              title: 'Add Result',
              desc: 'Enter marks for a student',
              link: '/admin/manage?tab=results',
              gradient: 'from-emerald-500/20 to-emerald-500/5',
            },

          ].map((action, index) => (
            <Link
              key={action.title}
              to={action.link}
              className={`glass-card bg-gradient-to-br ${action.gradient} group`}
            >
              <action.icon className="w-8 h-8 text-gray-400 group-hover:text-white transition-colors mb-3" />
              <h3 className="font-semibold text-white mb-1">{action.title}</h3>
              <p className="text-sm text-gray-400">{action.desc}</p>
            </Link>
          ))}
        </motion.div>


        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6 ">
          {loading ? (
            <>
              <ChartSkeleton className="lg:col-span-2" />
              <ChartSkeleton />
            </>
          ) : (
            <>
              {/* Results trend */}
              <div className="glass-card !p-6 lg:col-span-2">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-white font-semibold">
                      Results &amp; average score trend
                    </h2>
                    <p className="text-gray-400 text-xs mt-0.5">
                      Submissions and average score, last 6 months
                    </p>
                  </div>
                  <button className="text-gray-500 hover:text-gray-300 transition-colors">
                    <HiOutlineDotsVertical className="w-5 h-5" />
                  </button>
                </div>

                {trends.length === 0 ? (
                  <p className="text-gray-500 text-sm py-16 text-center">
                    No results recorded in the last 6 months yet.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={trends}>
                      <defs>
                        <linearGradient
                          id="scoreGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#06b6d4"
                            stopOpacity={0.4}
                          />
                          <stop
                            offset="100%"
                            stopColor="#06b6d4"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        stroke="rgba(255,255,255,0.4)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="rgba(255,255,255,0.4)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="avgScore"
                        name="Avg score"
                        stroke="#06b6d4"
                        strokeWidth={2}
                        fill="url(#scoreGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Pass / fail donut */}
              <div className="glass-card !p-6">
                <h2 className="text-white font-semibold mb-1">
                  Pass vs fail
                </h2>
                <p className="text-gray-400 text-xs mb-2">
                  All recorded results
                </p>

                {!passFailData.length ||
                  passFailData.every((d) => d.value === 0) ? (
                  <p className="text-gray-500 text-sm py-16 text-center">
                    No results yet.
                  </p>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={passFailData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={60}
                          outerRadius={85}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {passFailData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>

                    <div className="flex items-center justify-center gap-6 mt-2">
                      {passFailData.map((d) => (
                        <div key={d.name} className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ background: d.color }}
                          />
                          <span className="text-xs text-gray-400">
                            {d.name} · {d.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Subject performance + activity feed */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 ">
          {loading ? (
            <>
              <ChartSkeleton className="lg:col-span-2" />
              <ChartSkeleton />
            </>
          ) : (
            <>
              <div className="glass-card !p-6 lg:col-span-2">
                <h2 className="text-white font-semibold mb-1">
                  Subject-wise average
                </h2>
                <p className="text-gray-400 text-xs mb-6">
                  Average score by subject, all recorded results
                </p>

                {!stats?.subjectPerformance?.length ? (
                  <p className="text-gray-500 text-sm py-16 text-center">
                    No subject results recorded yet.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={stats.subjectPerformance} barSize={36}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="subject"
                        stroke="rgba(255,255,255,0.4)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="rgba(255,255,255,0.4)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      />
                      <defs>
                        <linearGradient
                          id="barGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#8b5cf6" />
                          <stop offset="100%" stopColor="#06b6d4" />
                        </linearGradient>
                      </defs>
                      <Bar
                        dataKey="score"
                        name="Avg score"
                        fill="url(#barGradient)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {/* Subject toppers — highest scorer in each subject */}
                {!!stats?.subjectToppers?.length && (
                  <div className="mt-6 pt-5 border-t border-white/5">
                    <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                      <HiOutlineTrophy className="w-4 h-4 text-yellow-400" />
                      Subject toppers
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {stats.subjectToppers.map((t) => (
                        <div
                          key={t.subjectCode}
                          className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-gray-400 truncate">
                              {t.subject} <span className="text-gray-600">({t.subjectCode})</span>
                            </p>
                            <p className="text-sm text-white font-medium truncate">
                              {t.studentName}
                              <span className="text-gray-500 font-normal"> · {t.rollNumber}</span>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-emerald-400 font-bold text-sm">
                              {t.marksObtained}/{t.totalMarks}
                            </span>
                            <p className="text-xs text-gray-500">{t.percentage}%</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Recent activity */}
              <div className="glass-card !p-6">
                <h2 className="text-white font-semibold mb-1">
                  Recent activity
                </h2>
                <p className="text-gray-400 text-xs mb-5">
                  Latest actions on GradeVault
                </p>

                {!stats?.recentActivity?.length ? (
                  <p className="text-gray-500 text-sm py-8 text-center">
                    No recent activity.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {stats.recentActivity.map((item, i) => (
                      <div key={item.id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{
                              background:
                                'linear-gradient(135deg, #06b6d4, #8b5cf6)',
                            }}
                          />
                          {i !== stats.recentActivity.length - 1 && (
                            <span className="w-px flex-1 bg-white/10 mt-1" />
                          )}
                        </div>
                        <div className="pb-1">
                          <p className="text-sm text-gray-200 leading-snug">
                            {item.text}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                            <HiOutlineClock className="w-3 h-3" />
                            {item.time}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Top 3 performers by overall GPA */}
        <div className="grid grid-cols-1 gap-4 mt-4">
          {loading ? (
            <ChartSkeleton />
          ) : (
            <div className="glass-card !p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
                <h2 className="text-white font-semibold flex items-center gap-2">
                  <HiOutlineTrophy className="w-5 h-5 text-yellow-400" />
                  Top 10 performers
                </h2>

                {/* All / per-semester dropdown — same input-glass select used on the Result page */}
                <div className="relative">
                  <select
                    value={leaderboardScope}
                    onChange={(e) => setLeaderboardScope(e.target.value)}
                    className="input-glass !py-1.5 !px-3 !pr-9 text-xs appearance-none cursor-pointer min-w-[130px]"
                  >
                    <option value="overall" className="bg-dark-800">All Semesters</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={String(sem)} className="bg-dark-800">
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
              <p className="text-gray-400 text-xs mb-6">
                {leaderboardScope === 'overall'
                  ? 'Ranked by overall GPA across all recorded results'
                  : `Ranked by GPA within Semester ${leaderboardScope} only`}
              </p>

              {(() => {
                const list =
                  leaderboardScope === 'overall'
                    ? stats?.topPerformers || []
                    : stats?.topPerformersBySemester?.[leaderboardScope] || [];

                if (!list.length) {
                  return (
                    <p className="text-gray-500 text-sm py-8 text-center">
                      No results recorded yet{leaderboardScope !== 'overall' ? ` for Semester ${leaderboardScope}` : ''}.
                    </p>
                  );
                }

                return (
                  <div className="space-y-2">
                    {list.map((student, i) => {
                      const MEDALS = [
                        { badge: 'bg-yellow-400 text-dark-900', ring: 'ring-yellow-400/60' },
                        { badge: 'bg-slate-300 text-dark-900', ring: 'ring-slate-300/60' },
                        { badge: 'bg-amber-600 text-dark-900', ring: 'ring-amber-600/60' },
                      ];
                      const style = MEDALS[i] || { badge: 'bg-white/10 text-gray-300', ring: 'ring-white/10' };

                      return (
                        <div
                          key={student.studentId}
                          className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2.5"
                        >
                          <span
                            className={`w-7 h-7 shrink-0 rounded-full text-xs font-bold flex items-center justify-center ${style.badge}`}
                          >
                            {i + 1}
                          </span>
                          <div
                            className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center font-bold text-sm text-white ring-2 ${style.ring}`}
                            style={{ background: 'linear-gradient(135deg, #06b6d4, #8b5cf6)' }}
                          >
                            {student.name?.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-white font-medium truncate">{student.name}</p>
                            <p className="text-xs text-gray-400 truncate">
                              {student.roll_number} · {student.class}
                              {student.section ? ` - ${student.section}` : ''}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-cyan-400 font-bold">{student.gpa}</span>
                            <span className="text-gray-500 text-xs"> /4.0</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default AdminDashboard;
