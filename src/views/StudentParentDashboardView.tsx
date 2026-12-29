import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chart, registerables } from 'chart.js';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { CLASS_TIMETABLE, PortalSectionId, toClassId } from '../utils/permissions';
import { Attendance30DayReport } from '../components/Attendance30DayReport';
import { MonthlyAbsentDashboardPanel } from '../components/MonthlyAbsentDashboardPanel';
import { t } from '../utils/i18n';
import {
  User,
  Users,
  CalendarCheck,
  Award,
  FileText,
  Wallet,
  Bell,
  BookOpen,
  Clock,
  GraduationCap,
  Calendar,
  Eye,
  Printer,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MinusCircle,
  ArrowLeftRight,
} from 'lucide-react';

Chart.register(...registerables);

function getGrade(pct: number): { grade: string; remark: string } {
  if (pct >= 91) return { grade: 'A1', remark: 'Outstanding' };
  if (pct >= 81) return { grade: 'A2', remark: 'Excellent' };
  if (pct >= 71) return { grade: 'B1', remark: 'Very Good' };
  if (pct >= 61) return { grade: 'B2', remark: 'Good' };
  if (pct >= 51) return { grade: 'C1', remark: 'Satisfactory' };
  if (pct >= 41) return { grade: 'C2', remark: 'Needs Practice' };
  if (pct >= 33) return { grade: 'D', remark: 'Pass' };
  return { grade: 'E', remark: 'Support Needed' };
}

const SECTION_TABS: { id: PortalSectionId; labelEn: string; labelHi: string }[] = [
  { id: 'overview', labelEn: 'Overview', labelHi: 'अवलोकन' },
  { id: 'profile', labelEn: 'Profile', labelHi: 'प्रोफ़ाइल' },
  { id: 'attendance', labelEn: 'Attendance', labelHi: 'उपस्थिति' },
  { id: 'marks', labelEn: 'Marks & Results', labelHi: 'अंक व परिणाम' },
  { id: 'report-card', labelEn: 'Report Card', labelHi: 'रिपोर्ट कार्ड' },
  { id: 'fees', labelEn: 'Fee Status', labelHi: 'फीस स्थिति' },
  { id: 'notices', labelEn: 'Notices', labelHi: 'सूचनाएँ' },
  { id: 'homework', labelEn: 'Homework', labelHi: 'गृहकार्य' },
  { id: 'timetable', labelEn: 'Timetable', labelHi: 'समय-सारणी' },
  { id: 'teachers', labelEn: 'Teachers', labelHi: 'शिक्षक' },
  { id: 'updates', labelEn: 'School Updates', labelHi: 'स्कूल अपडेट' },
];

export const StudentParentDashboardView: React.FC = () => {
  const {
    userRole,
    loggedInUser,
    isSuperAdminSession,
    portalSection,
    setPortalSection,
    students,
    teachers,
    notices,
    syllabus,
    calendarEvents,
    feeTransactions,
    getFeeForStudent,
    institution,
    academicSession,
    todayDateStr,
    selectedAttendanceDate,
    setAttendanceDate,
    resetAttendanceToToday,
    currentDateLabel,
    shiftDate,
    studentAttendanceHistory,
    language,
    homeworkDocs,
    linkedStudentIds,
    activeChildStudentId,
    setActiveChildStudentId,
    authorizedPhoneDoc,
    activeProfile,
    reopenProfileSelector,
  } = useApp();

  const isParent = userRole === 'Parent';

  // Strict RBAC ward/student resolution: never expose unrelated students for Student/Parent
  const matchedWards = useMemo(() => {
    if (isSuperAdminSession) return students;

    if (linkedStudentIds.length > 0) {
      const linked = students.filter(s => linkedStudentIds.includes(s.id));
      if (linked.length > 0) return linked;
    }

    const phoneSource = authorizedPhoneDoc?.phoneNumber || loggedInUser || '';
    const query = phoneSource.trim().toLowerCase();
    const cleanDigits = query.replace(/\D/g, '');
    if (!query) return [];

    return students.filter(s => {
      if (activeProfile?.studentId && s.id === activeProfile.studentId) return true;
      const pPhone = (s.parentPhone || '').replace(/\D/g, '');
      const pWa = (s.parentWhatsApp || '').replace(/\D/g, '');
      const sPhone = (s.studentPhone || '').replace(/\D/g, '');
      if (
        cleanDigits.length >= 7 &&
        ((pPhone && pPhone.includes(cleanDigits)) ||
          (pWa && pWa.includes(cleanDigits)) ||
          (sPhone && sPhone.includes(cleanDigits)))
      ) {
        return true;
      }
      return s.rollNo.toLowerCase() === query || s.id.toLowerCase() === query;
    });
  }, [students, isSuperAdminSession, linkedStudentIds, authorizedPhoneDoc, loggedInUser, activeProfile]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    () => activeChildStudentId || matchedWards[0]?.id || ''
  );

  useEffect(() => {
    if (activeChildStudentId && matchedWards.some(w => w.id === activeChildStudentId)) {
      if (selectedStudentId !== activeChildStudentId) {
        setSelectedStudentId(activeChildStudentId);
      }
      return;
    }
    if (userRole === 'Student') {
      const targetId = activeProfile?.studentId && matchedWards.some(w => w.id === activeProfile.studentId)
        ? activeProfile.studentId
        : matchedWards[0]?.id || '';
      if (selectedStudentId !== targetId) setSelectedStudentId(targetId);
    } else if (userRole === 'Parent') {
      if (!matchedWards.some(w => w.id === selectedStudentId)) {
        setSelectedStudentId(matchedWards[0]?.id || '');
      }
    } else if (isSuperAdminSession) {
      if (!students.some(s => s.id === selectedStudentId) && students[0]) {
        setSelectedStudentId(students[0].id);
      }
    }
  }, [userRole, isSuperAdminSession, activeChildStudentId, activeProfile, matchedWards, students, selectedStudentId]);

  const student = useMemo(() => {
    if (isSuperAdminSession) {
      return students.find(s => s.id === selectedStudentId) || students[0] || null;
    }
    return matchedWards.find(s => s.id === selectedStudentId) || matchedWards[0] || null;
  }, [isSuperAdminSession, students, matchedWards, selectedStudentId]);

  const studentClassHomework = useMemo(() => {
    if (!student) return homeworkDocs;
    const sidClassId = student.classId || toClassId(student.classSec);
    return homeworkDocs.filter(hw => hw.classId === sidClassId);
  }, [homeworkDocs, student]);

  const feeRecord = useMemo(
    () => (student ? getFeeForStudent(student.id, student.classSec) : null),
    [student, getFeeForStudent]
  );

  const studentTransactions = useMemo(() => {
    if (!student) return [];
    return feeTransactions.filter(tx => tx.studentId === student.id);
  }, [student, feeTransactions]);

  // Classmate attendance totals (aggregate read-only summary)
  const classSummary = useMemo(() => {
    if (!student) return { total: 0, present: 0, absent: 0, leave: 0, halfDay: 0 };
    const peers = students.filter(s => s.classSec === student.classSec);
    const dayMap = studentAttendanceHistory[selectedAttendanceDate] || {};
    const isToday = selectedAttendanceDate === todayDateStr;
    const statusOf = (id: string, fallback: string) => dayMap[id] || (isToday ? fallback : '');
    return {
      total: peers.length,
      present: peers.filter(s => statusOf(s.id, s.todayStatus) === 'P').length,
      absent: peers.filter(s => statusOf(s.id, s.todayStatus) === 'A').length,
      leave: peers.filter(s => statusOf(s.id, s.todayStatus) === 'L').length,
      halfDay: peers.filter(s => statusOf(s.id, s.todayStatus) === 'HD').length,
    };
  }, [student, students, studentAttendanceHistory, selectedAttendanceDate, todayDateStr]);

  const studentDayStatus = useMemo(() => {
    if (!student) return '';
    const dayMap = studentAttendanceHistory[selectedAttendanceDate] || {};
    if (dayMap[student.id]) return dayMap[student.id];
    return selectedAttendanceDate === todayDateStr ? student.todayStatus : '—';
  }, [student, studentAttendanceHistory, selectedAttendanceDate, todayDateStr]);

  // Subject marks breakdown across exams
  const marksRows = useMemo(() => {
    if (!student) return [];
    const ut1 = student.marks?.ut1 || { math: 0, sci: 0, eng: 0 };
    const ut2 = student.marks?.ut2 || { math: 0, sci: 0, eng: 0 };
    const mid = student.marks?.midTerm || { math: 0, sci: 0, eng: 0 };
    const fin = student.marks?.finalExam || { math: 0, sci: 0, eng: 0 };

    const coreSubjects: { key: 'math' | 'sci' | 'eng'; label: string }[] = [
      { key: 'math', label: 'Mathematics' },
      { key: 'sci', label: 'Science' },
      { key: 'eng', label: 'English' },
    ];

    return coreSubjects.map(subj => {
      const ut1Val = Number(ut1[subj.key] ?? 0);
      const ut2Val = Number(ut2[subj.key] ?? 0);
      const midVal = Number(mid[subj.key] ?? 0);
      const finVal = Number(fin[subj.key] ?? 0);
      const weighted = parseFloat(
        (
          (ut1Val / 50) * 100 * 0.2 +
          (ut2Val / 50) * 100 * 0.2 +
          (midVal / 80) * 100 * 0.3 +
          (finVal / 80) * 100 * 0.3
        ).toFixed(1)
      );
      return {
        subject: subj.label,
        ut1: ut1Val,
        ut2: ut2Val,
        midTerm: midVal,
        finalExam: finVal,
        weightedPct: weighted,
        ...getGrade(weighted),
      };
    });
  }, [student]);

  const overallPct = useMemo(() => {
    if (marksRows.length === 0) return 0;
    return parseFloat(
      (marksRows.reduce((acc, row) => acc + row.weightedPct, 0) / marksRows.length).toFixed(1)
    );
  }, [marksRows]);

  const overallStanding = getGrade(overallPct);

  // Visible notices filtered safely for Student / Parent audiences
  const visibleNotices = useMemo(() => {
    return notices.filter(n => {
      const aud = (n.targetAudience || '').toLowerCase();
      if (isParent) {
        return !aud.includes('teacher') || aud.includes('all') || aud.includes('parent');
      }
      return !aud.includes('teacher') || aud.includes('all') || aud.includes('student');
    });
  }, [notices, isParent]);

  // Assigned teachers for student's class (fallback to all faculty)
  const visibleTeachers = useMemo(() => {
    if (!student) return teachers;
    const assigned = teachers.filter(t =>
      t.classesAssigned?.some(c =>
        c.toLowerCase().includes(student.classSec.toLowerCase()) ||
        student.classSec.toLowerCase().includes(c.toLowerCase())
      )
    );
    return assigned.length > 0 ? assigned : teachers;
  }, [student, teachers]);

  // Upcoming calendar events / school updates
  const upcomingEvents = useMemo(() => {
    return [...calendarEvents]
      .filter(ev => ev.type !== 'sunday')
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 10);
  }, [calendarEvents]);

  // Chart.js refs for Overview & Marks sections
  const marksChartRef = useRef<HTMLCanvasElement | null>(null);
  const marksChartInstance = useRef<Chart | null>(null);
  const attendanceChartRef = useRef<HTMLCanvasElement | null>(null);
  const attendanceChartInstance = useRef<Chart | null>(null);

  useEffect(() => {
    if (portalSection !== 'overview' && portalSection !== 'marks') return;
    if (!marksChartRef.current || marksRows.length === 0) return;

    if (marksChartInstance.current) {
      marksChartInstance.current.destroy();
    }

    marksChartInstance.current = new Chart(marksChartRef.current, {
      type: 'bar',
      data: {
        labels: marksRows.map(r => r.subject),
        datasets: [
          {
            label: 'Weighted Score (%)',
            data: marksRows.map(r => r.weightedPct),
            backgroundColor: ['#081b44', '#0284c7', '#0f766e'],
            borderRadius: 8,
            maxBarThickness: 48,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => `${ctx.parsed.y}%`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: 'rgba(15, 23, 42, 0.06)' },
            ticks: { font: { size: 11 }, callback: value => `${value}%` },
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 11, weight: 'bold' } },
          },
        },
      },
    });

    return () => {
      marksChartInstance.current?.destroy();
    };
  }, [portalSection, marksRows]);

  useEffect(() => {
    if (portalSection !== 'overview' && portalSection !== 'attendance') return;
    if (!attendanceChartRef.current || !student) return;

    if (attendanceChartInstance.current) {
      attendanceChartInstance.current.destroy();
    }

    const absentDays = Math.max(0, student.totalWorkingDays - student.totalPresent);
    attendanceChartInstance.current = new Chart(attendanceChartRef.current, {
      type: 'doughnut',
      data: {
        labels: ['Present', 'Absent / Leave'],
        datasets: [
          {
            data: [student.totalPresent, absentDays],
            backgroundColor: ['#16a34a', '#e2e8f0'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 10, font: { size: 11 } },
          },
        },
      },
    });

    return () => {
      attendanceChartInstance.current?.destroy();
    };
  }, [portalSection, student]);

  const statusMeta = (code: string) => {
    if (code === 'P') return { label: 'Present', icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />, cls: 'text-emerald-700' };
    if (code === 'A') return { label: 'Absent', icon: <XCircle className="w-4 h-4 text-red-600" />, cls: 'text-red-700' };
    if (code === 'L') return { label: 'On Leave', icon: <AlertCircle className="w-4 h-4 text-amber-600" />, cls: 'text-amber-700' };
    if (code === 'HD') return { label: 'Half Day', icon: <MinusCircle className="w-4 h-4 text-sky-600" />, cls: 'text-sky-700' };
    return { label: 'Not Marked', icon: <Clock className="w-4 h-4 text-slate-400" />, cls: 'text-slate-500' };
  };

  if (!student) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 space-y-2">
          <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">No Student Record Available</h2>
          <p className="text-xs text-slate-500">
            Please contact your school administrator to link your account to a student profile.
          </p>
        </div>
      </div>
    );
  }

  const todayStatusInfo = statusMeta(studentDayStatus);

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 pb-24 lg:pb-10 text-left">
      {/* Clean Role-Specific Header Banner */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={student.avatarUrl || APP_LOGO_URL}
              alt={student.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover bg-slate-100 border border-slate-200 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">
                  {isParent ? 'Parent Portal' : 'Student Portal'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <Eye className="w-3.5 h-3.5" />
                  View-Only
                </span>
                <span aria-hidden="true">·</span>
                <span>{academicSession}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
                {isParent ? `${student.name} — Ward Dashboard` : `Welcome, ${student.name}`}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 truncate">
                {institution.name} · {student.classSec} · Roll #{student.rollNo}
              </p>
            </div>
          </div>

          {/* Strict Role Privacy: Student is locked to their own record; Parent sees their own wards */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authorizedPhoneDoc && authorizedPhoneDoc.profiles.length > 1 && (
              <button
                type="button"
                onClick={reopenProfileSelector}
                className="h-10 px-3 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[#0b5fff] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{t(language, 'switchProfile')}</span>
              </button>
            )}

            {userRole === 'Student' ? (
              <div className="w-full md:w-auto shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                <GraduationCap className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {language === 'hi'
                    ? `सत्यापित छात्र रिकॉर्ड · रोल #${student.rollNo}`
                    : `Verified Student Record · Roll #${student.rollNo}`}
                </span>
              </div>
            ) : isParent ? (
              matchedWards.length > 1 ? (
                <div className="w-full md:w-auto shrink-0">
                  <label className="block text-[11px] font-bold text-[#0b5fff] mb-1">
                    {t(language, 'switchChild')} ({matchedWards.length})
                  </label>
                  <select
                    value={student.id}
                    onChange={e => {
                      setSelectedStudentId(e.target.value);
                      setActiveChildStudentId(e.target.value);
                    }}
                    aria-label="Select ward profile to view"
                    className="w-full md:w-60 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                  >
                    {matchedWards.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.classSec} · #{w.rollNo})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="w-full md:w-auto shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
                  <Users className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>
                    {language === 'hi'
                      ? `बच्चा: ${student.name} (${student.classSec})`
                      : `Verified Ward: ${student.name} (${student.classSec})`}
                  </span>
                </div>
              )
            ) : isSuperAdminSession ? (
              <div className="w-full md:w-auto shrink-0">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Admin Previewing Student
                </label>
                <select
                  value={student.id}
                  onChange={e => {
                    setSelectedStudentId(e.target.value);
                    setActiveChildStudentId(e.target.value);
                  }}
                  aria-label="Select student profile to preview"
                  className="w-full md:w-56 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                >
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.classSec} · #{s.rollNo})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Scrollable Horizontal Section Navigation (mobile & desktop friendly) */}
      <nav
        aria-label="Portal sections"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-slate-200"
      >
        {SECTION_TABS.map(tab => {
          const isActive = portalSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPortalSection(tab.id)}
              className={`min-h-[40px] px-3.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-t-lg border-b-2 transition-colors ${
                isActive
                  ? 'border-[#081b44] text-[#081b44] font-semibold bg-white/70'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              {language === 'hi' ? tab.labelHi : tab.labelEn}
            </button>
          );
        })}
      </nav>

      {/* SECTION: OVERVIEW */}
      {portalSection === 'overview' && (
        <div className="space-y-5">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setPortalSection('attendance')}
              className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Daily Attendance</span>
                {todayStatusInfo.icon}
              </div>
              <div className={`mt-2 text-lg sm:text-xl font-bold tabular-nums ${todayStatusInfo.cls}`}>
                {todayStatusInfo.label}
              </div>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {student.attendancePct}% overall ({student.totalPresent}/{student.totalWorkingDays} days)
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPortalSection('marks')}
              className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Academic Standing</span>
                <Award className="w-4 h-4 text-[#081b44]" />
              </div>
              <div className="mt-2 text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums">
                {overallPct}%
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Grade {overallStanding.grade} · {overallStanding.remark}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPortalSection('fees')}
              className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Fee Status</span>
                <Wallet className="w-4 h-4 text-emerald-700" />
              </div>
              <div
                className={`mt-2 text-lg sm:text-xl font-bold ${
                  (feeRecord?.balanceDue ?? 0) <= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {(feeRecord?.balanceDue ?? 0) <= 0 ? 'Paid' : 'Pending'}
              </div>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Balance: {institution.currencySymbol}
                {(feeRecord?.balanceDue ?? 0).toLocaleString()}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPortalSection('notices')}
              className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>School Notices</span>
                <Bell className="w-4 h-4 text-slate-600" />
              </div>
              <div className="mt-2 text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums">
                {visibleNotices.length}
              </div>
              <p className="mt-1 text-xs text-slate-500 truncate">
                {visibleNotices[0]?.title || 'No recent announcements'}
              </p>
            </button>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                    Subject-Wise Performance
                  </h2>
                  <p className="text-xs text-slate-500">Weighted percentage across Unit Tests, Mid-Term &amp; Final</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPortalSection('report-card')}
                  className="text-xs font-medium text-[#081b44] hover:underline whitespace-nowrap shrink-0"
                >
                  View Report Card
                </button>
              </div>
              <div className="relative h-56 sm:h-64 w-full">
                <canvas ref={marksChartRef} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                Attendance Overview
              </h2>
              <p className="text-xs text-slate-500 mb-3">
                Class {student.classSec} · {classSummary.present} present, {classSummary.absent} absent today
              </p>
              <div className="relative h-48 sm:h-56 w-full my-auto">
                <canvas ref={attendanceChartRef} />
              </div>
            </div>
          </div>

          {/* Two-Column Summary: Notices & Homework (Parent prioritizes Fees + Notices; Student prioritizes Homework + Updates) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Latest School Notices
                </h2>
                <button
                  type="button"
                  onClick={() => setPortalSection('notices')}
                  className="text-xs font-medium text-[#081b44] hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {visibleNotices.slice(0, 3).map(n => (
                  <div key={n.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-medium text-slate-900 truncate">{n.title}</h3>
                      <span className="text-[11px] text-slate-400 font-mono shrink-0">{n.publishedAt}</span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{n.content}</p>
                  </div>
                ))}
                {visibleNotices.length === 0 && (
                  <p className="text-xs text-slate-500 py-4">No notices published yet.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  {isParent ? 'Fee Summary & Upcoming Updates' : 'Current Homework & Syllabus'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPortalSection(isParent ? 'fees' : 'homework')}
                  className="text-xs font-medium text-[#081b44] hover:underline"
                >
                  Open
                </button>
              </div>

              {isParent && feeRecord ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Total Fee</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {institution.currencySymbol}{feeRecord.totalBilled.toLocaleString()}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Paid</span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {institution.currencySymbol}{feeRecord.totalPaid.toLocaleString()}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Pending</span>
                      <span className="font-mono font-semibold text-amber-700 tabular-nums">
                        {institution.currencySymbol}{feeRecord.balanceDue.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {upcomingEvents.slice(0, 2).map(ev => (
                      <div key={ev.id} className="py-2 flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-slate-800 truncate">{ev.title}</span>
                        <span className="font-mono text-slate-500 shrink-0">{ev.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {syllabus.chapters.slice(0, 3).map(ch => (
                    <div key={ch.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          Unit {ch.unitNumber}. {ch.name}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">{ch.status}</span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        Homework: {ch.assignedHomework || 'Check class notes'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: PROFILE */}
      {portalSection === 'profile' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
            <img
              src={student.avatarUrl || APP_LOGO_URL}
              alt={student.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900">{student.name}</h2>
              <p className="text-xs text-slate-500">
                {student.classSec} · Roll Number #{student.rollNo} · {institution.name}
              </p>
              <p className="text-xs text-slate-400">
                Profile information is read-only. Contact the school office for updates.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            {[
              { label: 'Full Name', value: student.name },
              { label: 'Class & Section', value: student.classSec },
              { label: 'Roll Number', value: `#${student.rollNo}` },
              { label: 'Guardian Name', value: `${student.parentName} (${student.parentRelation})` },
              { label: 'Guardian Contact', value: student.parentPhone || '—' },
              { label: 'Guardian Email', value: student.parentEmail || '—' },
              { label: 'Date of Birth', value: student.dob || '—' },
              { label: 'Blood Group', value: student.bloodGroup || '—' },
              { label: 'Address', value: student.address || '—' },
            ].map(item => (
              <div key={item.label} className="space-y-0.5">
                <span className="text-xs text-slate-500 block">{item.label}</span>
                <span className="font-medium text-slate-900 break-words">{item.value}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION: ATTENDANCE */}
      {portalSection === 'attendance' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                aria-label="Previous day"
                className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <ChevronLeft className="w-4 h-4 text-slate-700" />
              </button>
              <label className="flex items-center gap-2 px-3 h-10 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer min-w-0">
                <Calendar className="w-4 h-4 text-[#081b44] shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                  {currentDateLabel}
                </span>
                <input
                  type="date"
                  value={selectedAttendanceDate}
                  onChange={e => e.target.value && setAttendanceDate(e.target.value)}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => shiftDate(1)}
                aria-label="Next day"
                className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <ChevronRight className="w-4 h-4 text-slate-700" />
              </button>
            </div>
            {selectedAttendanceDate !== todayDateStr && (
              <button
                type="button"
                onClick={resetAttendanceToToday}
                className="h-10 px-4 rounded-xl bg-[#081b44] text-white text-xs font-medium self-start sm:self-auto"
              >
                Today
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Status on Selected Date</span>
              <div className={`mt-1.5 flex items-center gap-1.5 text-base font-bold ${todayStatusInfo.cls}`}>
                {todayStatusInfo.icon}
                <span>{todayStatusInfo.label}</span>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Attendance Percentage</span>
              <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
                {student.attendancePct}%
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Class Present ({student.classSec})</span>
              <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700">
                {classSummary.present}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Class Absent ({student.classSec})</span>
              <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-red-700">
                {classSummary.absent}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Overall Term Attendance Split</h2>
            <div className="relative h-48 max-w-xs mx-auto">
              <canvas ref={attendanceChartRef} />
            </div>
          </div>

          {/* Complete 30-Day Detailed Student Attendance History (Strictly View-Only) */}
          <Attendance30DayReport
            mode="student"
            canEdit={false}
            canToggleWorkingDay={false}
            lockedStudentId={student.id}
          />

          {/* Monthly Absent Dates & Attendance Summary for This Student Only (Strictly View-Only) */}
          <MonthlyAbsentDashboardPanel
            mode="student-only"
            lockedStudentId={student.id}
            showSummarySection={true}
          />
        </div>
      )}

      {/* SECTION: MARKS & EXAM RESULTS */}
      {portalSection === 'marks' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 mb-3">
              Subject-Wise Marks Chart
            </h2>
            <div className="relative h-60 w-full">
              <canvas ref={marksChartRef} />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                Examination Results Summary
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Overall Weighted: {overallPct}% · Grade {overallStanding.grade}
              </span>
            </div>

            <div className="responsive-table-container">
              <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[560px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Subject</th>
                    <th className="py-2.5 px-3 font-medium text-right">UT-1 (50)</th>
                    <th className="py-2.5 px-3 font-medium text-right">UT-2 (50)</th>
                    <th className="py-2.5 px-3 font-medium text-right">Mid-Term (80)</th>
                    <th className="py-2.5 px-3 font-medium text-right">Final (80)</th>
                    <th className="py-2.5 px-3 font-medium text-right">Weighted %</th>
                    <th className="py-2.5 pl-3 font-medium">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {marksRows.map(row => (
                    <tr key={row.subject}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{row.subject}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">{row.ut1}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">{row.ut2}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">{row.midTerm}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">{row.finalExam}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#081b44]">
                        {row.weightedPct}%
                      </td>
                      <td className="py-3 pl-3 font-semibold text-slate-800">{row.grade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: REPORT CARD */}
      {portalSection === 'report-card' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={institution.logoUrl || APP_LOGO_URL}
                alt={institution.name}
                className="w-14 h-14 rounded-xl object-contain border border-slate-200 p-1 bg-white shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {institution.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Official Academic Report Card · {academicSession} · View-Only Copy
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="print:hidden h-10 px-4 rounded-xl bg-[#081b44] hover:bg-[#1e40af] text-white text-xs font-medium inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Printer className="w-4 h-4" />
              Print Report Card
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Student</span>
              <span className="font-semibold text-slate-900">{student.name}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Class / Roll No.</span>
              <span className="font-semibold text-slate-900">{student.classSec} · #{student.rollNo}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Attendance</span>
              <span className="font-semibold font-mono tabular-nums text-slate-900">{student.attendancePct}%</span>
            </div>
            <div>
              <span className="text-slate-500 block">Final Grade</span>
              <span className="font-semibold text-emerald-700">{overallStanding.grade} ({overallPct}%)</span>
            </div>
          </div>

          <div className="responsive-table-container">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[520px]">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-2.5 px-3 font-medium">Subject</th>
                  <th className="py-2.5 px-3 font-medium text-right">UT-1 / 50</th>
                  <th className="py-2.5 px-3 font-medium text-right">UT-2 / 50</th>
                  <th className="py-2.5 px-3 font-medium text-right">Mid / 80</th>
                  <th className="py-2.5 px-3 font-medium text-right">Final / 80</th>
                  <th className="py-2.5 px-3 font-medium text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {marksRows.map(r => (
                  <tr key={r.subject}>
                    <td className="py-3 px-3 font-medium text-slate-900">{r.subject}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.ut1}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.ut2}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.midTerm}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{r.finalExam}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {r.weightedPct}% · {r.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <p className="max-w-md">
              Remark: <span className="font-medium text-slate-900">{overallStanding.remark}</span>. This digital copy is issued for viewing and printing only and cannot be altered.
            </p>
            <div className="text-left sm:text-right shrink-0">
              <p className="font-semibold text-slate-900">{institution.principalName}</p>
              <p className="text-slate-500">{institution.principalDesignation} · {institution.shortName}</p>
            </div>
          </div>
        </section>
      )}

      {/* SECTION: FEE STATUS */}
      {portalSection === 'fees' && feeRecord && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Total Annual Fee</span>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {institution.currencySymbol}{feeRecord.totalBilled.toLocaleString()}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Total Paid</span>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
                {institution.currencySymbol}{feeRecord.totalPaid.toLocaleString()}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Balance Pending</span>
              <div className={`mt-1 text-xl font-bold font-mono tabular-nums ${feeRecord.balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {institution.currencySymbol}{feeRecord.balanceDue.toLocaleString()}
              </div>
              <span className="text-xs text-slate-500">Status: {feeRecord.status}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">Payment History</h2>
              <span className="text-xs text-slate-500">View-only · Visit school accounts office for payments</span>
            </div>
            <div className="responsive-table-container">
              <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[520px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Receipt No.</th>
                    <th className="py-2.5 px-3 font-medium">Date</th>
                    <th className="py-2.5 px-3 font-medium">Mode</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentTransactions.map(tx => (
                    <tr key={tx.id}>
                      <td className="py-3 pr-4 font-mono text-slate-800">{tx.receiptNo}</td>
                      <td className="py-3 px-3 font-mono text-slate-600">{tx.date}</td>
                      <td className="py-3 px-3 text-slate-700">{tx.paymentMode}</td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {institution.currencySymbol}{tx.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {studentTransactions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        No payment receipts recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: NOTICES */}
      {portalSection === 'notices' && (
        <div className="space-y-3">
          {visibleNotices.map(notice => (
            <article key={notice.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500">
                <span>
                  {notice.category} · {notice.priority} Priority · {notice.targetAudience}
                </span>
                <span className="font-mono">{notice.publishedAt}</span>
              </div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">{notice.title}</h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {notice.content}
              </p>
              <p className="text-xs text-slate-400">Published by {notice.publishedBy}</p>
            </article>
          ))}
          {visibleNotices.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No school notices available right now.
            </div>
          )}
        </div>
      )}

      {/* SECTION: HOMEWORK & ACADEMIC INFORMATION */}
      {portalSection === 'homework' && (
        <div className="space-y-4">
          {studentClassHomework.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0b5fff]" />
                  <span>
                    {language === 'hi'
                      ? `${student.classSec} का नया गृहकार्य (Homework)`
                      : `Assigned Class Homework — ${student.classSec}`}
                  </span>
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0b5fff] text-xs font-bold">
                  {studentClassHomework.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {studentClassHomework.map(hw => (
                  <div key={hw.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#0b5fff]">{hw.subject}</span>
                      <span className="font-mono text-slate-500">Due: {hw.dueDate}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{hw.title}</h3>
                    <p className="text-xs text-slate-600">{hw.description}</p>
                    <p className="text-[11px] text-slate-400">Posted by {hw.postedByName}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  {syllabus.subject} — {language === 'hi' ? 'गृहकार्य व पाठ्यक्रम प्रगति' : 'Homework & Syllabus Progress'}
                </h2>
                <p className="text-xs text-slate-500">
                  Teacher: {syllabus.teacherName} · {syllabus.overallCompletion}% complete · {syllabus.statusText}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {syllabus.completedChapters}/{syllabus.totalChapters} units
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {syllabus.chapters.map(ch => (
                <div key={ch.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Unit {ch.unitNumber}. {ch.name}
                    </h3>
                    <span className="text-xs text-slate-500">{ch.status}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Assigned Homework:</span>{' '}
                    {ch.assignedHomework || 'No homework assigned'}
                  </p>
                  {ch.lessonNotes && (
                    <p className="text-xs text-slate-500">Notes: {ch.lessonNotes}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: CLASS TIMETABLE */}
      {portalSection === 'timetable' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              Weekly Class Timetable — {student.classSec}
            </h2>
            <p className="text-xs text-slate-500">Swipe horizontally on smaller screens to view all weekdays.</p>
          </div>
          <div className="responsive-table-container">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-2.5 px-3 font-medium">Period</th>
                  <th className="py-2.5 px-3 font-medium">Time</th>
                  <th className="py-2.5 px-3 font-medium">Monday</th>
                  <th className="py-2.5 px-3 font-medium">Tuesday</th>
                  <th className="py-2.5 px-3 font-medium">Wednesday</th>
                  <th className="py-2.5 px-3 font-medium">Thursday</th>
                  <th className="py-2.5 px-3 font-medium">Friday</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CLASS_TIMETABLE.map(slot => (
                  <tr key={slot.period} className={slot.period === 'Break' ? 'bg-slate-50/80 text-slate-500' : ''}>
                    <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">{slot.period}</td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">{slot.time}</td>
                    <td className="py-3 px-3 whitespace-nowrap">{slot.monday}</td>
                    <td className="py-3 px-3 whitespace-nowrap">{slot.tuesday}</td>
                    <td className="py-3 px-3 whitespace-nowrap">{slot.wednesday}</td>
                    <td className="py-3 px-3 whitespace-nowrap">{slot.thursday}</td>
                    <td className="py-3 px-3 whitespace-nowrap">{slot.friday}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: TEACHERS (View-Only, zero messaging buttons) */}
      {portalSection === 'teachers' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleTeachers.map(tch => (
            <div key={tch.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={tch.avatarUrl || APP_LOGO_URL}
                  alt={tch.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 truncate">{tch.name}</h3>
                  <p className="text-xs text-slate-500 truncate">{tch.designation}</p>
                </div>
              </div>
              <div className="space-y-1 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <p><span className="text-slate-400">Subject:</span> {tch.subject}</p>
                <p><span className="text-slate-400">Qualification:</span> {tch.qualification}</p>
                <p className="truncate"><span className="text-slate-400">Office Email:</span> {tch.email}</p>
                <p><span className="text-slate-400">Office Hours:</span> {tch.biometricCheckIn} – {tch.scheduledOut}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION: SCHOOL UPDATES & CALENDAR */}
      {portalSection === 'updates' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900">
            School Updates &amp; Academic Calendar
          </h2>
          <div className="divide-y divide-slate-100">
            {upcomingEvents.map(ev => (
              <div key={ev.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <h3 className="text-sm font-medium text-slate-900">{ev.title}</h3>
                  {ev.description && <p className="text-xs text-slate-500">{ev.description}</p>}
                </div>
                <div className="text-xs text-slate-500 shrink-0 sm:text-right">
                  <span className="font-mono tabular-nums text-slate-700">{ev.date}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize">{ev.type}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
