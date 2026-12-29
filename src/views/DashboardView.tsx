import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Chart, registerables } from 'chart.js';
import { StudentDetailModal } from '../components/StudentDetailModal';
import { SchoolLogoModal } from '../components/SchoolLogoModal';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { Student } from '../types';
import {
  ShieldCheck,
  Send,
  Users,
  UserCheck,
  CalendarCheck,
  BookOpen,
  ClipboardCheck,
  Award,
  FileDown,
  Palette,
  TrendingUp,
  AlertTriangle,
  MessageCircle,
  Eye,
  Wallet,
  Calendar,
  BellRing,
  Camera,
} from 'lucide-react';

Chart.register(...registerables);

export const DashboardView: React.FC = () => {
  const {
    students,
    teachers,
    syllabus,
    institution,
    academicSession,
    setActiveTab,
    openDispatchModal,
    openFeeReminderModal,
    userRole,
    hasAdminAccess,
    permissions,
    metricsKey,
    serverAccounts,
  } = useApp();

  const pendingApprovalsCount = serverAccounts.filter(
    u =>
      (u.role === 'Principal' || u.role === 'Teacher / Faculty') &&
      (u.approvalStatus || 'approved') === 'pending'
  ).length;

  const roleHeadline =
    userRole === 'Principal'
      ? 'Executive Oversight Dashboard'
      : userRole === 'Teacher / Faculty'
      ? 'Classroom & Faculty Workspace'
      : 'Administration Control Center';

  const [inspectStudent, setInspectStudent] = useState<Student | null>(null);
  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);

  const attendanceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const syllabusCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const attendanceChartInstance = useRef<Chart | null>(null);
  const syllabusChartInstance = useRef<Chart | null>(null);

  // Dynamic real-time metrics calculations
  const totalEnrolled = students.length;
  const activeFaculty = teachers.filter(t => t.status === 'In Campus' || t.status === 'On Duty (Exam)').length;
  const presentCount = students.filter(s => s.todayStatus === 'P').length;
  const absentCount = students.filter(s => s.todayStatus === 'A').length;
  const leaveCount = students.filter(s => s.todayStatus === 'L').length;
  const halfDayCount = students.filter(s => s.todayStatus === 'HD').length;
  const presencePct = totalEnrolled > 0 ? ((presentCount + halfDayCount * 0.5) / totalEnrolled) * 100 : 0;

  const defaultersList = students.filter(s => s.attendancePct < institution.defaulterThreshold);

  // Class 10-A, 10-B, 9-A averages calculated reactively
  const classStats = ['10-A', '10-B', '9-A'].map(cls => {
    const classStudents = students.filter(s => s.gradeLevel === cls);
    const avgAtt = classStudents.length > 0
      ? classStudents.reduce((acc, s) => acc + s.attendancePct, 0) / classStudents.length
      : 0;
    return { class: `Class ${cls}`, avgAtt: parseFloat(avgAtt.toFixed(1)), count: classStudents.length };
  });

  // Re-render Charts Reactively
  useEffect(() => {
    // 1. Real-time Attendance Trend Chart
    if (attendanceCanvasRef.current) {
      if (attendanceChartInstance.current) {
        attendanceChartInstance.current.destroy();
      }
      
      const todayPct = parseFloat(presencePct.toFixed(1));
      const trendData = [91.5, 93.0, 90.8, 94.2, 95.0, 93.4, todayPct];

      attendanceChartInstance.current = new Chart(attendanceCanvasRef.current, {
        type: 'line',
        data: {
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today (Live)'],
          datasets: [
            {
              label: 'Attendance %',
              data: trendData,
              borderColor: institution.primaryColor || '#0b5fff',
              backgroundColor: 'rgba(11, 95, 255, 0.10)',
              fill: true,
              tension: 0.35,
              borderWidth: 2.5,
              pointBackgroundColor: institution.primaryColor || '#0b5fff',
              pointRadius: 4,
              pointHoverRadius: 7,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: ctx => ` Live Attendance: ${ctx.parsed.y}%`,
              },
            },
          },
          scales: {
            y: {
              min: 70,
              max: 100,
              grid: { color: 'rgba(115, 118, 134, 0.1)' },
              ticks: {
                font: { size: 10, family: 'Plus Jakarta Sans' },
                color: '#737686',
                callback: v => `${v}%`,
              },
            },
            x: {
              grid: { display: false },
              ticks: { font: { size: 10, family: 'Plus Jakarta Sans' }, color: '#737686' },
            },
          },
        },
      });
    }

    // 2. Syllabus & Class Attendance Bar Chart
    if (syllabusCanvasRef.current) {
      if (syllabusChartInstance.current) {
        syllabusChartInstance.current.destroy();
      }

      syllabusChartInstance.current = new Chart(syllabusCanvasRef.current, {
        type: 'bar',
        data: {
          labels: classStats.map(c => c.class),
          datasets: [
            {
              label: 'Attendance Average %',
              data: classStats.map(c => c.avgAtt),
              backgroundColor: [
                classStats[0]?.avgAtt >= institution.defaulterThreshold ? '#0b5fff' : '#ba1a1a',
                classStats[1]?.avgAtt >= institution.defaulterThreshold ? '#0284c7' : '#ba1a1a',
                classStats[2]?.avgAtt >= institution.defaulterThreshold ? '#0ea5e9' : '#ba1a1a',
              ],
              borderRadius: 8,
              barThickness: 28,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: ctx => ` Class Average: ${ctx.parsed.y}%`,
              },
            },
          },
          scales: {
            y: {
              min: 50,
              max: 100,
              grid: { color: 'rgba(115, 118, 134, 0.1)' },
              ticks: {
                font: { size: 10, family: 'Plus Jakarta Sans' },
                color: '#737686',
                callback: v => `${v}%`,
              },
            },
            x: {
              grid: { display: false },
              ticks: { font: { size: 11, family: 'Plus Jakarta Sans', weight: 'bold' }, color: '#081226' },
            },
          },
        },
      });
    }

    return () => {
      if (attendanceChartInstance.current) attendanceChartInstance.current.destroy();
      if (syllabusChartInstance.current) syllabusChartInstance.current.destroy();
    };
  }, [metricsKey, students, syllabus, teachers, presencePct, institution]);

  return (
    <div className="flex flex-col w-full px-3 sm:px-4 space-y-3 sm:space-y-4 py-2 sm:py-3 max-w-7xl mx-auto text-left">
      {hasAdminAccess && pendingApprovalsCount > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="tabular-nums">
              {pendingApprovalsCount} Principal / Teacher portal access{' '}
              {pendingApprovalsCount === 1 ? 'request is' : 'requests are'} awaiting your approval.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('access')}
            className="h-8 px-3 rounded-lg bg-[#0b5fff] hover:bg-[#0844ba] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Review &amp; Give Access
          </button>
        </div>
      )}

      {/* Welcome Banner with Dynamic Institution Branding & Quick Push Button */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#edf4ff] via-[#f4f8ff] to-[#e0edff] dark:from-[#071226] dark:via-[#0a1836] dark:to-[#0d2147] rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-xs border border-[#c8dcf8]/80 dark:border-[#19305c]">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#040812] border border-[#38bdf8]/45 shadow-[0_0_18px_rgba(56,189,248,0.22)] p-1 flex items-center justify-center overflow-hidden">
                <img
                  src={institution.logoUrl || APP_LOGO_URL}
                  alt={institution.name}
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              {hasAdminAccess && (
                <button
                  type="button"
                  onClick={() => setIsLogoModalOpen(true)}
                  aria-label="Upload or change school logo"
                  title="Upload / Change School Logo"
                  className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0b5fff] hover:bg-[#2563eb] text-white border-2 border-white dark:border-[#0a1326] shadow-sm flex items-center justify-center active:scale-95 transition-all"
                >
                  <Camera className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[#0b5fff] dark:text-[#7dd3fc]">
                <span>{userRole} Mode</span>
                <span aria-hidden="true" className="text-[#94a3b8]">·</span>
                <span className="text-[#0284c7] dark:text-[#38bdf8]">
                  {institution.boardName.split(' ')[0]} Verified
                </span>
                {hasAdminAccess && (
                  <>
                    <span aria-hidden="true" className="text-[#94a3b8]">·</span>
                    <button
                      type="button"
                      onClick={() => setIsLogoModalOpen(true)}
                      className="font-bold text-[#0b5fff] dark:text-[#38bdf8] hover:underline"
                    >
                      Change Logo
                    </button>
                  </>
                )}
              </div>

              <h1 className="text-base sm:text-xl md:text-2xl font-bold text-[#081226] dark:text-white tracking-tight truncate">
                {institution.name}
              </h1>
              <p className="text-[11px] sm:text-xs text-[#526380] dark:text-slate-300 flex items-center gap-1.5 truncate">
                <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0b5fff] dark:text-[#38bdf8] shrink-0" />
                <span className="truncate">
                  {roleHeadline} · {institution.principalName} · {academicSession}
                </span>
              </p>
            </div>
          </div>

          {/* Quick Push Document & WhatsApp Trigger Button */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() =>
                openDispatchModal({
                  title: `Executive Master Audit - ${institution.shortName}`,
                  reportCategory: 'master-audit',
                  defaultFormat: 'pdf',
                  defaultRecipientType: 'principal',
                })
              }
              className="w-full sm:w-auto h-10 sm:h-11 px-3.5 sm:px-4 bg-gradient-to-r from-[#0b5fff] to-[#06183b] hover:opacity-95 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all flex items-center justify-center gap-2"
              type="button"
            >
              <Send className="w-4 h-4 shrink-0 text-[#7dd3fc]" />
              <span className="truncate">Push PDF / Excel / WhatsApp</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Stat Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Stat 1: Total Enrolled */}
        <div
          onClick={() => setActiveTab('students')}
          className="bg-white dark:bg-[#0a1326] p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] dark:border-[#192f59] flex flex-col justify-between cursor-pointer hover:border-[#0b5fff]/50 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-[#edf4ff] dark:bg-[#102247] flex items-center justify-center text-[#0b5fff] dark:text-[#38bdf8] group-hover:scale-105 transition-transform">
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <span className="text-[10px] font-bold text-[#0b5fff] dark:text-[#7dd3fc]">
              {permissions.canManageStudents ? '+ Manage' : 'View'}
            </span>
          </div>
          <div className="mt-2.5 sm:mt-3">
            <span className="text-2xl sm:text-3xl font-bold text-[#081226] dark:text-white leading-none block tabular-nums">{totalEnrolled}</span>
            <span className="text-[11px] sm:text-xs text-[#526380] dark:text-slate-400 font-medium block mt-1 truncate">Pupils in Database</span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-[#526380] dark:text-slate-300 mt-2 pt-1.5 sm:pt-2 bg-[#edf4ff] dark:bg-[#101e3b] px-2 sm:px-2.5 py-1 rounded-xl truncate tabular-nums">
            {classStats.map(c => `${c.class.replace('Class ', '')}: ${c.count}`).join(' · ')}
          </p>
        </div>

        {/* Stat 2: Active Faculty */}
        <div
          onClick={() => setActiveTab('teachers')}
          className="bg-white dark:bg-[#0a1326] p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] dark:border-[#192f59] flex flex-col justify-between cursor-pointer hover:border-[#007d55]/50 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-[#007d55] dark:text-emerald-400 group-hover:scale-105 transition-transform">
              <UserCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <span className="text-[10px] font-bold text-[#007d55] dark:text-emerald-400 tabular-nums">
              {teachers.length} Faculty
            </span>
          </div>
          <div className="mt-2.5 sm:mt-3">
            <span className="text-2xl sm:text-3xl font-bold text-[#081226] dark:text-white leading-none block tabular-nums">{activeFaculty}</span>
            <span className="text-[11px] sm:text-xs text-[#526380] dark:text-slate-400 font-medium block mt-1 truncate">Faculty on Duty</span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-[#007d55] dark:text-emerald-300 font-semibold mt-2 pt-1.5 sm:pt-2 bg-[#edf4ff] dark:bg-[#101e3b] px-2 sm:px-2.5 py-1 rounded-xl truncate">
            {activeFaculty === teachers.length ? 'Zero Staff Absences' : `${teachers.length - activeFaculty} on Leave`}
          </p>
        </div>

        {/* Stat 3: Live Attendance */}
        <div
          onClick={() => setActiveTab('attendance')}
          className="bg-white dark:bg-[#0a1326] p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] dark:border-[#192f59] flex flex-col justify-between cursor-pointer hover:border-[#0b5fff]/50 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-[#dbe8fb] dark:bg-[#102247] flex items-center justify-center text-[#0b5fff] dark:text-[#38bdf8] group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <span className="text-[10px] font-bold text-[#0284c7] dark:text-[#38bdf8]">
              Live Today
            </span>
          </div>
          <div className="mt-2.5 sm:mt-3">
            <span className="text-2xl sm:text-3xl font-bold text-[#081226] dark:text-white leading-none block tabular-nums">{presencePct.toFixed(1)}%</span>
            <span className="text-[11px] sm:text-xs text-[#526380] dark:text-slate-400 font-medium block mt-1 truncate">Today&apos;s Presence</span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-[#526380] dark:text-slate-300 mt-2 pt-1.5 sm:pt-2 bg-[#edf4ff] dark:bg-[#101e3b] px-2 sm:px-2.5 py-1 rounded-xl truncate tabular-nums">
            {presentCount} P · {absentCount} A · {leaveCount} L · {halfDayCount} HD
          </p>
        </div>

        {/* Stat 4: Syllabus Term Completion */}
        <div
          onClick={() => setActiveTab('syllabus')}
          className="bg-white dark:bg-[#0a1326] p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] dark:border-[#192f59] flex flex-col justify-between cursor-pointer hover:border-[#0284c7]/50 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-[#0284c7] dark:text-[#38bdf8] group-hover:scale-105 transition-transform">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <span className="text-[10px] font-bold text-[#526380] dark:text-slate-300 truncate tabular-nums">
              {syllabus.completedChapters}/{syllabus.totalChapters} Units
            </span>
          </div>
          <div className="mt-2.5 sm:mt-3">
            <span className="text-2xl sm:text-3xl font-bold text-[#081226] dark:text-white leading-none block tabular-nums">{syllabus.overallCompletion}%</span>
            <span className="text-[11px] sm:text-xs text-[#526380] dark:text-slate-400 font-medium block mt-1 truncate">Curriculum Delivery</span>
          </div>
          <div className="mt-2 pt-1">
            <div className="w-full bg-[#dbe8fb] dark:bg-[#15284f] rounded-full h-1.5 sm:h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#0b5fff] to-[#38bdf8] h-full rounded-full transition-all duration-300"
                style={{ width: `${syllabus.overallCompletion}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation Hub */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="font-bold text-xs sm:text-sm text-[#081226]">Database Actions & Shortcuts</span>
          <span className="text-[11px] sm:text-xs text-[#0b5fff] font-medium">Instant Synced</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
          <button
            onClick={() => setActiveTab('attendance')}
            className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xs border border-[#dbe8fb] active:scale-95 transition-all hover:border-[#0b5fff]/30"
            type="button"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#d6e6ff] flex items-center justify-center text-[#0b5fff] shrink-0">
              <ClipboardCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="text-left min-w-0">
              <span className="text-xs font-bold text-[#081226] block truncate">Daily Register</span>
              <span className="text-[10px] text-[#737686] truncate block">Take roll & mark</span>
            </div>
          </button>

          {permissions.canManageFees && (
            <>
              <button
                onClick={() => setActiveTab('fees')}
                className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xs border border-[#dbe8fb] active:scale-95 transition-all hover:border-[#007d55]/30"
                type="button"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#bdffdb]/50 flex items-center justify-center text-[#007d55] shrink-0">
                  <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-bold text-[#081226] block truncate">Student Fees</span>
                  <span className="text-[10px] text-[#737686] truncate block">Dues & receipts</span>
                </div>
              </button>

              <button
                onClick={() => openFeeReminderModal(undefined, 'parents')}
                className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-[#ffdad6]/40 rounded-2xl shadow-xs border border-[#ffdad6] active:scale-95 transition-all hover:border-[#ba1a1a]/40"
                type="button"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#ffdad6] flex items-center justify-center text-[#ba1a1a] shrink-0">
                  <BellRing className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-bold text-[#ba1a1a] block truncate">Fee Reminders</span>
                  <span className="text-[10px] text-[#737686] truncate block">1-Click popup</span>
                </div>
              </button>
            </>
          )}
          {!permissions.canManageFees && (
            <button
              onClick={() => setActiveTab('syllabus')}
              className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xs border border-[#dbe8fb] active:scale-95 transition-all hover:border-[#4648d4]/30"
              type="button"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#e1e0ff] flex items-center justify-center text-[#4648d4] shrink-0">
                <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="text-left min-w-0">
                <span className="text-xs font-bold text-[#081226] block truncate">Syllabus</span>
                <span className="text-[10px] text-[#737686] truncate block">Chapters & units</span>
              </div>
            </button>
          )}

          <button
            onClick={() => setActiveTab('calendar')}
            className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xs border border-[#dbe8fb] active:scale-95 transition-all hover:border-[#0b5fff]/30"
            type="button"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#d6e6ff] flex items-center justify-center text-[#0b5fff] shrink-0">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="text-left min-w-0">
              <span className="text-xs font-bold text-[#081226] block truncate">2026 Calendar</span>
              <span className="text-[10px] text-[#737686] truncate block">Sundays & holidays</span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('notices')}
            className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xs border border-[#dbe8fb] active:scale-95 transition-all hover:border-[#007d55]/30"
            type="button"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#bdffdb]/50 flex items-center justify-center text-[#007d55] shrink-0">
              <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="text-left min-w-0">
              <span className="text-xs font-bold text-[#081226] block truncate">Notice Board</span>
              <span className="text-[10px] text-[#737686] truncate block">Broadcast parents</span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('exams')}
            className="flex items-center gap-2 sm:gap-2.5 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xs border border-[#dbe8fb] active:scale-95 transition-all hover:border-[#4648d4]/30"
            type="button"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#e1e0ff] flex items-center justify-center text-[#4648d4] shrink-0">
              <Award className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="text-left min-w-0">
              <span className="text-xs font-bold text-[#081226] block truncate">Marks & Exams</span>
              <span className="text-[10px] text-[#737686] truncate block">Grades & reports</span>
            </div>
          </button>
        </div>
      </div>

      {/* Real-time Reactive Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Attendance Trend Chart */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#081226]">Attendance Trend (Live Synced)</h2>
              <p className="text-[10px] sm:text-xs text-[#737686]">Updates within 1s of register modification</p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#6ffbbe] text-[#002113] text-[11px] sm:text-xs font-bold flex items-center gap-1 shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{presencePct.toFixed(1)}%</span>
            </span>
          </div>
          <div className="relative w-full h-40 sm:h-44">
            <canvas ref={attendanceCanvasRef}></canvas>
          </div>
        </div>

        {/* Class Breakdown Attendance Chart */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#081226]">Class Performance Ledger</h2>
              <p className="text-[10px] sm:text-xs text-[#737686]">Average compliance across sections</p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#d6e6ff] text-[#0b5fff] text-[10px] sm:text-xs font-bold shrink-0">
              Threshold: {institution.defaulterThreshold}%
            </span>
          </div>
          <div className="relative w-full h-40 sm:h-44">
            <canvas ref={syllabusCanvasRef}></canvas>
          </div>
          <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-[#edf4ff] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#007d55] shrink-0"></span>
              <span className="text-[11px] sm:text-xs text-[#081226] font-medium truncate">
                {classStats.filter(c => c.avgAtt >= institution.defaulterThreshold).length} of {classStats.length} Classes Above Compliance
              </span>
            </div>
            <button
              onClick={() => setActiveTab('attendance')}
              className="text-[#0b5fff] text-[11px] sm:text-xs font-bold hover:underline shrink-0"
              type="button"
            >
              Take Roll
            </button>
          </div>
        </div>
      </div>

      {/* Attendance Defaulters Card & One-Click WhatsApp Push to Parents */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#dbe8fb] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#ffdad6] text-[#ba1a1a] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-[#081226] truncate">
                Attendance Defaulters (&lt;{institution.defaulterThreshold}%)
              </h3>
              <p className="text-[10px] sm:text-[11px] text-[#737686] truncate">
                {defaultersList.length} students require mandatory parent notification
              </p>
            </div>
          </div>
          {defaultersList.length > 0 && (
            <button
              onClick={() =>
                openDispatchModal({
                  title: 'Defaulters Compliance Dispatch',
                  reportCategory: 'attendance-register',
                  defaultFormat: 'pdf',
                  defaultRecipientType: 'all-parents',
                })
              }
              className="h-8 px-2.5 sm:px-3 bg-[#007d55] text-white rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Notify All Defaulters</span>
              <span className="sm:hidden">Notify All</span>
            </button>
          )}
        </div>

        {defaultersList.length === 0 ? (
          <div className="p-3.5 rounded-2xl bg-[#bdffdb]/30 text-center text-xs text-[#002113] font-semibold">
            All students are currently above the {institution.defaulterThreshold}% compliance threshold!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {defaultersList.map(student => (
              <div
                key={student.id}
                className="bg-[#edf4ff] p-2.5 sm:p-3 rounded-2xl flex items-center justify-between gap-2 border border-[#c8dcf8]/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover shrink-0 ring-1 ring-[#ba1a1a]/30"
                    alt={student.name}
                    src={student.avatarUrl}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#081226] truncate">{student.name}</p>
                    <p className="text-[10px] sm:text-[11px] text-[#ba1a1a] font-semibold">
                      {student.attendancePct}% Attendance ({student.classSec})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() =>
                      openDispatchModal({
                        title: `Parent Report: ${student.name}`,
                        reportCategory: 'student-report',
                        defaultFormat: 'pdf',
                        defaultRecipientType: 'parent',
                        targetStudent: student,
                      })
                    }
                    className="h-8 px-2 sm:px-2.5 bg-[#007d55] text-white rounded-xl text-xs font-semibold flex items-center gap-1 active:scale-95 transition-transform shadow-xs"
                    type="button"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Send WA</span>
                  </button>
                  <button
                    onClick={() => setInspectStudent(student)}
                    className="h-8 w-8 bg-white border border-[#c8dcf8] rounded-xl text-[#081226] flex items-center justify-center hover:bg-[#dbe8fb] active:scale-95 transition-all"
                    type="button"
                    title="View Profile"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Student Inspector Modal */}
      <StudentDetailModal
        student={inspectStudent}
        onClose={() => setInspectStudent(null)}
      />

      {/* Quick School Logo Upload & Change Modal */}
      <SchoolLogoModal
        isOpen={isLogoModalOpen}
        onClose={() => setIsLogoModalOpen(false)}
      />
    </div>
  );
};
