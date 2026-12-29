import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Student, AttendanceStatus } from '../types';
import { isSundayDate } from '../utils/dateUtils';
import { StudentDetailModal } from '../components/StudentDetailModal';
import { StudentEditModal } from '../components/StudentEditModal';
import { ProfilePhotoModal } from '../components/ProfilePhotoModal';
import { MonthlyAttendanceReportModal } from '../components/MonthlyAttendanceReportModal';
import { Attendance30DayReport } from '../components/Attendance30DayReport';
import { MonthlyAbsentDashboardPanel } from '../components/MonthlyAbsentDashboardPanel';
import { ClassWiseMonthlyRegister } from '../components/ClassWiseMonthlyRegister';
import { toClassId } from '../utils/permissions';
import {
  GraduationCap,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Calendar,
  CalendarDays,
  Send,
  Plus,
  CheckCheck,
  AlertTriangle,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Edit3,
  RefreshCw,
  LogIn,
  LogOut,
  Camera,
  Save,
  Search,
  Lock,
  ShieldCheck,
  UserX,
} from 'lucide-react';

type AttendanceSubTab =
  | 'student'
  | 'class-register'
  | 'student-30day'
  | 'faculty'
  | 'faculty-30day'
  | 'absent-lists';

export const AttendanceView: React.FC = () => {
  const {
    students,
    teachers,
    classes,
    selectedClass,
    setSelectedClass,
    setIsClassModalOpen,
    todayDateStr,
    selectedAttendanceDate,
    setAttendanceDate,
    resetAttendanceToToday,
    currentDateLabel,
    shiftDate,
    studentAttendanceHistory,
    studentAttendanceAudit,
    calendarEvents,
    workingDayOverrides,
    setWorkingDayOverride,
    updateStudentAttendance,
    recordFacultyAttendance,
    markAllPresent,
    filterDefaultersOnly,
    setFilterDefaultersOnly,
    showToast,
    institution,
    openDispatchModal,
    saveAllData,
    updateTeacher,
    lastSavedAt,
    permissions,
    userRole,
    loggedInUser,
    assignedClassIds,
    hasAdminAccess,
  } = useApp();

  const visibleClasses = useMemo(() => {
    if (userRole === 'Teacher / Faculty' && assignedClassIds.length > 0) {
      return classes.filter(
        c => assignedClassIds.includes(c.id) || assignedClassIds.includes(toClassId(c.name))
      );
    }
    return classes;
  }, [classes, userRole, assignedClassIds]);

  const [activeSubTab, setActiveSubTab] = useState<AttendanceSubTab>('student');
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');
  const [focusedStudentId, setFocusedStudentId] = useState<string | undefined>(undefined);
  const [focusedTeacherId, setFocusedTeacherId] = useState<string | undefined>(undefined);
  const [inspectStudent, setInspectStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isNewStudent, setIsNewStudent] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isMonthlyReportOpen, setIsMonthlyReportOpen] = useState(false);
  const [photoTeacherId, setPhotoTeacherId] = useState<string | null>(null);
  const photoTeacher = teachers.find(t => t.id === photoTeacherId) || null;

  const canMarkStudents = permissions.canManageAttendance;
  const canMarkTeachers = permissions.canManageFaculty;
  const canToggleWorkingDay = permissions.canManageCalendar;

  // Helper function to extract base class and section
  const parseClassSec = (str: string): { base: string; section: string } => {
    if (!str) return { base: '', section: '' };
    const clean = str.trim();
    const dashMatch = clean.match(/^(.*?)\s*[-–—]\s*([A-Za-z0-9\s]+)$/);
    if (dashMatch) {
      return { base: dashMatch[1].trim(), section: dashMatch[2].trim().toUpperCase() };
    }
    const parenMatch = clean.match(/^(.*?)\s*\(([A-Za-z0-9\s]+)\)$/);
    if (parenMatch) {
      return { base: parenMatch[1].trim(), section: parenMatch[2].trim().toUpperCase() };
    }
    const suffixMatch = clean.match(/^(.*?)\s+([A-D]|Science|Commerce|Arts)$/i);
    if (suffixMatch) {
      return { base: suffixMatch[1].trim(), section: suffixMatch[2].trim().toUpperCase() };
    }
    return { base: clean, section: '' };
  };

  const availableSections = useMemo(() => {
    const secSet = new Set<string>();
    ['A', 'B', 'C', 'D'].forEach(s => secSet.add(s));

    if (selectedClass !== 'ALL') {
      const parsedSel = parseClassSec(selectedClass);
      if (parsedSel.section) secSet.add(parsedSel.section);
      const matchedClassObj = classes.find(c => c.name === selectedClass);
      if (matchedClassObj?.section) secSet.add(matchedClassObj.section);

      students.forEach(s => {
        const sParsed = parseClassSec(s.classSec);
        if (
          sParsed.base.toLowerCase() === parsedSel.base.toLowerCase() ||
          s.classSec.toLowerCase().startsWith(parsedSel.base.toLowerCase())
        ) {
          if (sParsed.section) secSet.add(sParsed.section);
        }
      });
    } else {
      classes.forEach(c => {
        if (c.section) secSet.add(c.section);
      });
      ['Science', 'Commerce', 'Batch A', 'Doctoral'].forEach(s => secSet.add(s));
    }
    return Array.from(secSet);
  }, [classes, selectedClass, students]);

  const filteredByClass = useMemo(() => {
    const q = studentSearchQuery.trim().toLowerCase();
    return students.filter(s => {
      if (userRole === 'Teacher / Faculty' && assignedClassIds.length > 0) {
        const sClassId = s.classId || toClassId(s.classSec);
        if (!assignedClassIds.includes(sClassId)) return false;
      }

      if (selectedClass !== 'ALL') {
        const selParsed = parseClassSec(selectedClass);
        const sClassParsed = parseClassSec(s.classSec || '');
        const sGradeParsed = parseClassSec(s.gradeLevel || '');

        const targetBase = selParsed.base.toLowerCase().trim();
        const sBase = sClassParsed.base.toLowerCase().trim();
        const sGradeBase = sGradeParsed.base.toLowerCase().trim();

        const isExactMatch =
          s.classSec.toLowerCase().trim() === selectedClass.toLowerCase().trim() ||
          (s.gradeLevel || '').toLowerCase().trim() === selectedClass.toLowerCase().trim();

        const isBaseMatch =
          sBase === targetBase ||
          sGradeBase === targetBase ||
          sBase.replace(/^class\s*/i, '') === targetBase.replace(/^class\s*/i, '');

        if (!isExactMatch && !isBaseMatch) return false;
      }

      if (selectedSection !== 'ALL') {
        const targetSec = selectedSection.trim().toUpperCase();
        const sClassParsed = parseClassSec(s.classSec || '');
        const sGradeParsed = parseClassSec(s.gradeLevel || '');

        const matchesParsedSec =
          sClassParsed.section === targetSec || sGradeParsed.section === targetSec;

        const rawUpper = (s.classSec || '').trim().toUpperCase();
        const matchesSuffix =
          rawUpper.endsWith(`-${targetSec}`) ||
          rawUpper.endsWith(` ${targetSec}`) ||
          rawUpper.endsWith(`(${targetSec})`);

        if (!matchesParsedSec && !matchesSuffix) return false;
      }

      if (q) {
        const matchesQuery =
          s.name.toLowerCase().includes(q) ||
          s.rollNo.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          s.classSec.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [students, selectedClass, selectedSection, studentSearchQuery, userRole, assignedClassIds]);

  const displayStudents = filterDefaultersOnly
    ? filteredByClass.filter(s => s.attendancePct < institution.defaulterThreshold)
    : filteredByClass;

  const filteredTeachers = useMemo(() => {
    if (userRole === 'Teacher / Faculty' && !canMarkTeachers) {
      const idQ = (loggedInUser || '').trim().toLowerCase();
      const digits = idQ.replace(/\D/g, '');
      const self = teachers.find(
        t =>
          t.email.toLowerCase() === idQ ||
          t.name.toLowerCase().includes(idQ) ||
          t.id.toLowerCase() === idQ ||
          (digits && (t.phone || '').replace(/\D/g, '').includes(digits))
      );
      return self ? [self] : teachers.slice(0, 1);
    }
    const q = teacherSearchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      t =>
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q)
    );
  }, [teachers, teacherSearchQuery, userRole, canMarkTeachers, loggedInUser]);

  const isViewingToday = selectedAttendanceDate === todayDateStr;
  const dayHistory = studentAttendanceHistory[selectedAttendanceDate] || {};
  const dayAudit = studentAttendanceAudit[selectedAttendanceDate] || {};

  const getStudentStatusForDate = (student: Student): AttendanceStatus | undefined => {
    if (dayHistory[student.id]) return dayHistory[student.id];
    return isViewingToday ? student.todayStatus : undefined;
  };

  const getTeacherStatusForDate = (teacherId: string, fallbackStatus: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    const entry = teacher?.monthlyAttendanceHistory?.[selectedAttendanceDate];
    if (entry) return entry.status;
    if (isViewingToday) {
      if (fallbackStatus === 'In Campus') return 'P';
      if (fallbackStatus === 'On Duty (Exam)') return 'OD';
      if (fallbackStatus === 'On Leave') return 'L';
    }
    return undefined;
  };

  const dayCalendarEvents = useMemo(
    () => calendarEvents.filter(ev => ev.date === selectedAttendanceDate),
    [calendarEvents, selectedAttendanceDate]
  );
  const isSunday = isSundayDate(selectedAttendanceDate);
  const hasHolidayEvent = dayCalendarEvents.some(ev => ev.type === 'holiday' || ev.type === 'sunday');
  const dayOverride = workingDayOverrides[selectedAttendanceDate];
  const isWorkingOverride = dayOverride === 'working';
  const isNonWorkingDay = (isSunday || hasHolidayEvent || dayOverride === 'holiday') && !isWorkingOverride;

  const countP = filteredByClass.filter(s => getStudentStatusForDate(s) === 'P').length;
  const countA = filteredByClass.filter(s => getStudentStatusForDate(s) === 'A').length;
  const countL = filteredByClass.filter(s => getStudentStatusForDate(s) === 'L').length;
  const countHD = filteredByClass.filter(s => getStudentStatusForDate(s) === 'HD').length;
  const defaulterCount = filteredByClass.filter(s => s.attendancePct < institution.defaulterThreshold).length;

  const teacherDayStats = useMemo(() => {
    let p = 0;
    let a = 0;
    let od = 0;
    let lhd = 0;
    teachers.forEach(t => {
      const st = getTeacherStatusForDate(t.id, t.status);
      if (st === 'P') p += 1;
      else if (st === 'A') a += 1;
      else if (st === 'OD') od += 1;
      else if (st === 'L' || st === 'HD') lhd += 1;
    });
    return { p, a, od, lhd };
  }, [teachers, selectedAttendanceDate, isViewingToday]);

  const handlePushSheet = async () => {
    setIsPushing(true);
    saveAllData();
    await new Promise(r => setTimeout(r, 350));
    setIsPushing(false);
  };

  const handleOpenWhatsApp = (student: Student) => {
    openDispatchModal({
      title: `Daily Attendance Update: ${student.name}`,
      reportCategory: 'attendance-register',
      defaultFormat: 'pdf',
      defaultRecipientType: 'parent',
      targetStudent: student,
    });
  };

  const handleDefaulterAlert = (student: Student) => {
    openDispatchModal({
      title: `Urgent Defaulter Warning: ${student.name}`,
      reportCategory: 'attendance-register',
      defaultFormat: 'pdf',
      defaultRecipientType: 'parent',
      targetStudent: student,
    });
  };

  const activeTargetClassSec = useMemo(() => {
    if (selectedClass === 'ALL') {
      const fallback = visibleClasses[0]?.name || classes[0]?.name || 'Class 10-A';
      return selectedSection !== 'ALL' ? `Class 10-${selectedSection}` : fallback;
    }
    const selParsed = parseClassSec(selectedClass);
    if (selectedSection !== 'ALL') {
      return `${selParsed.base}-${selectedSection}`;
    }
    return selParsed.section ? `${selParsed.base}-${selParsed.section}` : `${selParsed.base}-A`;
  }, [selectedClass, selectedSection, visibleClasses, classes]);

  const openStudent30DayReport = (studentId?: string) => {
    setFocusedStudentId(studentId);
    setActiveSubTab('student-30day');
  };

  const openTeacher30DayReport = (teacherId?: string) => {
    setFocusedTeacherId(teacherId);
    setActiveSubTab('faculty-30day');
  };

  const isDailyView = activeSubTab === 'student' || activeSubTab === 'faculty';

  return (
    <div className="flex flex-col w-full text-left max-w-7xl mx-auto px-2.5 sm:px-4">
      {/* Top Controls Banner */}
      <div className="py-2.5 sm:py-3 flex flex-col gap-2.5">
        {/* 6-Tab Attendance Dashboard Switcher */}
        <div className="p-1 bg-[#dbe8fb] rounded-2xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1 shadow-inner">
          <button
            onClick={() => setActiveSubTab('student')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 ${
              activeSubTab === 'student'
                ? 'bg-white text-[#0b5fff] shadow-xs'
                : 'text-[#434655] hover:text-[#081226]'
            }`}
            type="button"
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span className="truncate">Student Attendance</span>
          </button>

          <button
            onClick={() => setActiveSubTab('class-register')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 ${
              activeSubTab === 'class-register'
                ? 'bg-white text-[#0b5fff] shadow-xs'
                : 'text-[#434655] hover:text-[#081226]'
            }`}
            type="button"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span className="truncate">Class Register</span>
          </button>

          <button
            onClick={() => openStudent30DayReport(focusedStudentId)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 ${
              activeSubTab === 'student-30day'
                ? 'bg-white text-[#0b5fff] shadow-xs'
                : 'text-[#434655] hover:text-[#081226]'
            }`}
            type="button"
          >
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span className="truncate">30-Day Student Report</span>
          </button>

          <button
            onClick={() => setActiveSubTab('faculty')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 ${
              activeSubTab === 'faculty'
                ? 'bg-white text-[#0b5fff] shadow-xs'
                : 'text-[#434655] hover:text-[#081226]'
            }`}
            type="button"
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">Teacher Attendance</span>
          </button>

          <button
            onClick={() => openTeacher30DayReport(focusedTeacherId)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 ${
              activeSubTab === 'faculty-30day'
                ? 'bg-white text-[#0b5fff] shadow-xs'
                : 'text-[#434655] hover:text-[#081226]'
            }`}
            type="button"
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span className="truncate">30-Day Teacher Report</span>
          </button>

          <button
            onClick={() => setActiveSubTab('absent-lists')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 ${
              activeSubTab === 'absent-lists'
                ? 'bg-white text-[#ba1a1a] shadow-xs'
                : 'text-[#434655] hover:text-[#081226]'
            }`}
            type="button"
          >
            <UserX className="w-4 h-4 shrink-0" />
            <span className="truncate">Absent Lists</span>
          </button>
        </div>

        {/* Date Navigator + Global Actions (Shown on Daily Student & Daily Teacher tabs) */}
        {isDailyView && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between bg-white p-3 rounded-2xl shadow-xs border border-[#dbe8fb] gap-2.5">
            <div className="flex flex-col gap-1.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => shiftDate(-1)}
                  className="w-10 h-10 rounded-xl bg-[#edf4ff] flex items-center justify-center text-[#737686] hover:text-[#0b5fff] transition-colors shrink-0 active:scale-95"
                  type="button"
                  title="Previous Day"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="flex flex-wrap items-center justify-center gap-1.5 min-w-0">
                  <label
                    className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#edf4ff] hover:bg-[#dbe8fb] border border-[#c8dcf8] cursor-pointer transition-colors min-w-0"
                    title="Pick any date from the calendar"
                  >
                    <Calendar className="w-4 h-4 text-[#0b5fff] shrink-0" />
                    <span className="font-bold text-xs sm:text-sm text-[#081226] truncate">{currentDateLabel}</span>
                    {isViewingToday && (
                      <span className="w-2 h-2 rounded-full bg-[#007d55] animate-pulse shrink-0" title="Live calendar date"></span>
                    )}
                    <input
                      type="date"
                      aria-label="Select attendance date"
                      value={selectedAttendanceDate}
                      onChange={e => {
                        if (e.target.value) setAttendanceDate(e.target.value);
                      }}
                      className="sr-only"
                    />
                  </label>
                  {!isViewingToday && (
                    <button
                      type="button"
                      onClick={resetAttendanceToToday}
                      className="h-8 px-2.5 rounded-lg bg-[#0b5fff] hover:bg-[#2563eb] text-white text-[11px] font-bold shrink-0 active:scale-95 transition-all"
                      title="Jump back to today's calendar date"
                    >
                      Today
                    </button>
                  )}
                </div>
                <button
                  onClick={() => shiftDate(1)}
                  className="w-10 h-10 rounded-xl bg-[#edf4ff] flex items-center justify-center text-[#737686] hover:text-[#0b5fff] transition-colors shrink-0 active:scale-95"
                  type="button"
                  title="Next Day"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {(dayCalendarEvents.length > 0 || isSunday || isWorkingOverride) && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold">
                  {dayCalendarEvents.length > 0 ? (
                    dayCalendarEvents.map(ev => (
                      <span
                        key={ev.id}
                        className={`px-2.5 py-0.5 rounded-lg border ${
                          ev.type === 'holiday' || ev.type === 'sunday'
                            ? 'bg-red-50 text-[#ba1a1a] border-red-200'
                            : ev.type === 'exam'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-[#d6e6ff] text-[#0b5fff] border-[#c4d1ff]'
                        }`}
                      >
                        {ev.title}
                      </span>
                    ))
                  ) : isSunday ? (
                    <span className="px-2.5 py-0.5 rounded-lg bg-red-50 text-[#ba1a1a] border border-red-200">
                      Sunday (Weekly Holiday)
                    </span>
                  ) : null}

                  {isWorkingOverride && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Configured as Working Day
                    </span>
                  )}

                  {canToggleWorkingDay && (isSunday || hasHolidayEvent || isWorkingOverride) && (
                    <button
                      type="button"
                      onClick={() =>
                        setWorkingDayOverride(selectedAttendanceDate, isWorkingOverride ? 'default' : 'working')
                      }
                      className="px-2.5 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-bold transition-colors"
                    >
                      {isWorkingOverride ? 'Restore Holiday' : 'Mark Working Day'}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsMonthlyReportOpen(true)}
                className="min-h-[40px] px-3.5 bg-[#0b5fff] hover:bg-[#081b44] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 active:scale-95 transition-all"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>Monthly Report</span>
              </button>

              {activeSubTab === 'student' && permissions.canSendMessages && (
                <button
                  onClick={() =>
                    openDispatchModal({
                      title: `Attendance Register: ${selectedClass} (${selectedSection})`,
                      reportCategory: 'attendance-register',
                      defaultFormat: 'pdf',
                      defaultRecipientType: 'principal',
                      targetClass: selectedClass,
                    })
                  }
                  className="min-h-[40px] px-3 bg-gradient-to-r from-[#0b5fff] to-[#081b44] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 active:scale-95 transition-all"
                  type="button"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Push Report</span>
                </button>
              )}

              {activeSubTab === 'student' && permissions.canManageStudents && (
                <button
                  onClick={() => {
                    setEditingStudent(null);
                    setIsNewStudent(true);
                    setIsEditModalOpen(true);
                  }}
                  className="min-h-[40px] px-3 bg-[#007d55] hover:bg-[#006644] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 active:scale-95 shadow-xs col-span-2 sm:col-span-1"
                  type="button"
                  title={`Add New Student to ${activeTargetClassSec}`}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Add Student</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dynamic Class, Section & Search Bar for Daily Student View */}
        {activeSubTab === 'student' && (
          <div className="bg-white p-3 rounded-2xl border border-[#dbe8fb] shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
              {/* Search by Name or Roll No */}
              <div className="flex items-center gap-2 bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
                <Search className="w-4 h-4 text-[#0b5fff] shrink-0" />
                <div className="flex flex-col min-w-0 flex-1">
                  <label className="text-[9px] font-bold uppercase text-[#737686] leading-none mb-0.5">
                    Search Student / Roll No
                  </label>
                  <input
                    type="search"
                    value={studentSearchQuery}
                    onChange={e => setStudentSearchQuery(e.target.value)}
                    placeholder="Name or roll number..."
                    className="bg-transparent text-xs font-semibold text-[#081226] placeholder:text-[#737686]/70 outline-none w-full"
                  />
                </div>
              </div>

              {/* Class Dropdown */}
              <div className="flex items-center gap-2 bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
                <GraduationCap className="w-4 h-4 text-[#0b5fff] shrink-0" />
                <div className="flex flex-col min-w-0 flex-1">
                  <label className="text-[9px] font-bold uppercase text-[#737686] leading-none mb-0.5">
                    Class Filter
                  </label>
                  <select
                    value={selectedClass}
                    onChange={e => {
                      setSelectedClass(e.target.value);
                      setSelectedSection('ALL');
                      showToast(`Selected class: ${e.target.value}`);
                    }}
                    className="bg-transparent text-xs font-bold text-[#081226] outline-none cursor-pointer w-full"
                  >
                    <option value="ALL">
                      {userRole === 'Teacher / Faculty'
                        ? `My Assigned Classes (${visibleClasses.length})`
                        : 'All Academic Classes (KG to PhD)'}
                    </option>
                    {visibleClasses.map(cls => (
                      <option key={cls.id} value={cls.name}>
                        {cls.name} {cls.section ? `• Sec ${cls.section}` : ''} ({cls.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Section Selector */}
              <div className="flex items-center gap-2 bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
                <span className="text-xs font-bold text-[#0b5fff] shrink-0">Sec:</span>
                <div className="flex flex-col min-w-0 flex-1">
                  <label className="text-[9px] font-bold uppercase text-[#737686] leading-none mb-0.5">
                    Section Filter
                  </label>
                  <select
                    value={selectedSection}
                    onChange={e => setSelectedSection(e.target.value)}
                    className="bg-transparent text-xs font-bold text-[#081226] outline-none cursor-pointer w-full"
                  >
                    <option value="ALL">All Sections</option>
                    {availableSections.map(sec => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {hasAdminAccess && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setIsClassModalOpen(true)}
                  className="min-h-[40px] px-3 bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center gap-1 whitespace-nowrap active:scale-95 transition-all"
                  type="button"
                >
                  <span>Manage Classes</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: DAILY STUDENT ATTENDANCE */}
      {activeSubTab === 'student' && (
        <div className="flex flex-col w-full pb-32">
          {isNonWorkingDay && (
            <div className="mb-3 bg-amber-50 border border-amber-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                <strong>Non-Working Calendar Day:</strong>{' '}
                {dayCalendarEvents[0]?.title || 'Sunday (Weekly Holiday)'}. Sundays and official holidays are excluded from school days unless configured as a working day.
              </span>
            </div>
          )}

          {/* Realtime Metric Ticker */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mb-2.5">
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center shadow-xs border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Present</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#007d55]">{countP}</span>
            </div>
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center shadow-xs border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Absent</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#ba1a1a]">{countA}</span>
            </div>
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center shadow-xs border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Leave</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#4648d4]">{countL}</span>
            </div>
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center shadow-xs border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Half-Day</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#0b5fff]">{countHD}</span>
            </div>
          </div>

          {/* Quick Action Ribbon */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {canMarkStudents && (
                <button
                  onClick={markAllPresent}
                  className="flex-1 sm:flex-initial min-h-[40px] px-3.5 bg-[#2563eb] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap active:scale-95 transition-all"
                  type="button"
                >
                  <CheckCheck className="w-4 h-4 shrink-0" />
                  <span>Mark All Present</span>
                </button>
              )}

              <button
                onClick={() => setFilterDefaultersOnly(prev => !prev)}
                className={`flex-1 sm:flex-initial min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap transition-all active:scale-95 ${
                  filterDefaultersOnly
                    ? 'bg-[#ba1a1a] text-white'
                    : 'bg-[#ffdad6] text-[#93000a] hover:bg-[#ffdad6]/80'
                }`}
                type="button"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>&lt;{institution.defaulterThreshold}%</span>
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold tabular-nums ${
                    filterDefaultersOnly ? 'bg-white text-[#ba1a1a]' : 'bg-[#ba1a1a] text-white'
                  }`}
                >
                  {defaulterCount}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 w-full sm:w-auto sm:ml-auto">
              <button
                onClick={() => openStudent30DayReport(displayStudents[0]?.id)}
                className="min-h-[40px] px-3 bg-[#0b5fff] hover:bg-[#081b44] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 transition-all"
                type="button"
              >
                <CalendarDays className="w-4 h-4 shrink-0" />
                <span>30-Day View</span>
              </button>
              <button
                onClick={() =>
                  openDispatchModal({
                    title: 'Attendance Register Spreadsheet',
                    reportCategory: 'attendance-register',
                    defaultFormat: 'excel',
                    defaultRecipientType: 'principal',
                  })
                }
                className="min-h-[40px] px-3 bg-white border border-[#c8dcf8] text-[#434655] rounded-xl text-xs font-semibold flex items-center justify-center gap-1 hover:bg-[#edf4ff] whitespace-nowrap active:scale-95 transition-all"
                type="button"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#007d55] shrink-0" />
                <span>Excel</span>
              </button>
              <button
                onClick={() =>
                  openDispatchModal({
                    title: 'Official Attendance Register PDF',
                    reportCategory: 'attendance-register',
                    defaultFormat: 'pdf',
                    defaultRecipientType: 'principal',
                  })
                }
                className="min-h-[40px] px-3 bg-white border border-[#c8dcf8] text-[#434655] rounded-xl text-xs font-semibold flex items-center justify-center gap-1 hover:bg-[#edf4ff] whitespace-nowrap active:scale-95 transition-all"
                type="button"
              >
                <FileText className="w-4 h-4 text-[#ba1a1a] shrink-0" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          {/* Student Roster Cards */}
          <div className="flex flex-col gap-2.5">
            {displayStudents.map(student => {
              const isDefaulter = student.attendancePct < institution.defaulterThreshold;
              const currentCode = getStudentStatusForDate(student);
              const auditInfo = dayAudit[student.id];

              return (
                <div
                  key={student.id}
                  className={`bg-white p-3.5 rounded-2xl shadow-xs border transition-all flex flex-col gap-2.5 ${
                    isDefaulter ? 'border-[#ba1a1a]/40 bg-[#fffbfa]' : 'border-[#dbe8fb]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                      onClick={() => setInspectStudent(student)}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs font-mono shrink-0 ${
                          isDefaulter ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#d6e6ff] text-[#0b5fff]'
                        }`}
                      >
                        {student.rollNo}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs sm:text-sm text-[#081226] truncate">{student.name}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-md font-mono tabular-nums text-[10px] font-bold shrink-0 ${
                              isDefaulter ? 'bg-[#ba1a1a] text-white' : 'bg-[#edf4ff] text-[#434655]'
                            }`}
                          >
                            {student.attendancePct}%
                          </span>
                        </div>
                        <span
                          className={`text-[11px] truncate ${
                            isDefaulter ? 'text-[#ba1a1a] font-semibold' : 'text-[#737686]'
                          }`}
                        >
                          {student.classSec} · {student.parentName}
                          {auditInfo?.updatedBy ? ` · Updated by ${auditInfo.updatedBy}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openStudent30DayReport(student.id)}
                        className="h-9 px-2.5 rounded-xl bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap active:scale-95 transition-all"
                        title={`View 30-day attendance report for ${student.name}`}
                      >
                        <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                        <span>30-Day</span>
                      </button>

                      {permissions.canSendMessages &&
                        (isDefaulter ? (
                          <button
                            onClick={() => handleDefaulterAlert(student)}
                            className="h-9 px-2.5 rounded-xl bg-[#ba1a1a] text-white flex items-center gap-1 text-[11px] font-bold shadow-xs active:scale-95 transition-transform"
                            type="button"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Alert</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleOpenWhatsApp(student)}
                            className="h-9 px-2.5 rounded-xl bg-[#007d55] text-white flex items-center gap-1 text-[11px] font-bold hover:bg-[#006644] transition-colors active:scale-95"
                            type="button"
                            title="WhatsApp Parent"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">WA</span>
                          </button>
                        ))}

                      {permissions.canManageStudents && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudent(student);
                            setIsNewStudent(false);
                            setIsEditModalOpen(true);
                          }}
                          className="w-9 h-9 rounded-xl bg-[#edf4ff] hover:bg-[#dbe8fb] flex items-center justify-center text-[#0b5fff] border border-[#c8dcf8] shrink-0 active:scale-95 transition-all"
                          title="Edit Student"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Segmented Buttons (P / A / L / HD) */}
                  {canMarkStudents && (
                    <div className="grid grid-cols-4 bg-[#edf4ff] p-1 rounded-xl gap-1 border border-[#c8dcf8]/50">
                      {(['P', 'A', 'L', 'HD'] as const).map(code => {
                        const isActive = currentCode === code;
                        let activeClass = 'bg-[#007d55] text-white font-bold shadow-xs';
                        if (code === 'A') activeClass = 'bg-[#ba1a1a] text-white font-bold shadow-xs';
                        if (code === 'L') activeClass = 'bg-[#4648d4] text-white font-bold shadow-xs';
                        if (code === 'HD') activeClass = 'bg-[#0b5fff] text-white font-bold shadow-xs';

                        const label =
                          code === 'P' ? 'Present' : code === 'A' ? 'Absent' : code === 'L' ? 'Leave' : 'Half-Day';

                        return (
                          <button
                            key={code}
                            onClick={() => updateStudentAttendance(student.id, code)}
                            className={`h-10 sm:h-9 rounded-lg text-xs font-semibold text-center transition-all flex items-center justify-center active:scale-95 ${
                              isActive ? activeClass : 'text-[#434655] hover:bg-white/80'
                            }`}
                            type="button"
                          >
                            <span className="sm:hidden">{code}</span>
                            <span className="hidden sm:inline">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {displayStudents.length === 0 && (
              <div className="bg-white rounded-2xl border border-[#dbe8fb] p-8 text-center text-xs text-[#737686]">
                No students match your current search or class/section filter.
              </div>
            )}
          </div>

          {/* Sticky Bottom Save & Sync Dock */}
          <div className="fixed bottom-14 sm:bottom-16 lg:bottom-4 left-0 right-0 lg:left-64 z-30 px-3 sm:px-4 py-2 bg-[#f4f8ff]/90 backdrop-blur-md">
            <div className="max-w-xl mx-auto bg-[#1e293b] text-[#eef0ff] p-2.5 sm:p-3 rounded-2xl shadow-xl flex items-center justify-between gap-2 border border-white/10">
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#6ffbbe] animate-pulse shrink-0"></span>
                  <span className="text-xs font-bold text-white truncate">
                    {lastSavedAt ? `Saved at ${lastSavedAt}` : 'Auto-saved to School Register'}
                  </span>
                </div>
                <span className="text-[10px] text-[#c3c6d7] truncate">{institution.shortName} Attendance Database</span>
              </div>
              <button
                onClick={handlePushSheet}
                disabled={isPushing}
                className="h-9 px-3.5 bg-[#0b5fff] hover:bg-[#2563eb] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all shrink-0"
                type="button"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isPushing ? 'animate-spin' : ''}`} />
                <span>{isPushing ? 'Saving...' : 'Save & Sync'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INDIVIDUAL 30-DAY STUDENT ATTENDANCE REPORT */}
      {activeSubTab === 'student-30day' && (
        <div className="pb-24">
          <Attendance30DayReport
            mode="student"
            canEdit={canMarkStudents}
            canToggleWorkingDay={canToggleWorkingDay}
            initialPersonId={focusedStudentId}
          />
        </div>
      )}

      {/* TAB 3: TEACHER DAILY ATTENDANCE MANAGEMENT */}
      {activeSubTab === 'faculty' && (
        <div className="flex flex-col gap-3 pb-28">
          {!canMarkTeachers && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start sm:items-center gap-2.5 text-xs text-amber-900">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Teacher Attendance Restricted:</strong> Only <strong>Admin</strong> and <strong>Principal</strong> can mark or edit teacher attendance records. You can inspect your 30-day attendance report in read-only mode.
              </span>
            </div>
          )}

          {/* Teacher Search + Summary Ribbon */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#dbe8fb] shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            {canMarkTeachers ? (
              <div className="flex items-center gap-2 bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8] flex-1">
                <Search className="w-4 h-4 text-[#0b5fff] shrink-0" />
                <input
                  type="search"
                  value={teacherSearchQuery}
                  onChange={e => setTeacherSearchQuery(e.target.value)}
                  placeholder="Search teacher by name, ID, or department..."
                  className="bg-transparent text-xs font-semibold text-[#081226] placeholder:text-[#737686] outline-none w-full"
                />
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#434655]">
                Showing Your Teacher Attendance Record (View-Only)
              </span>
            )}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openTeacher30DayReport(filteredTeachers[0]?.id)}
                className="min-h-[40px] px-3.5 bg-[#0b5fff] hover:bg-[#081b44] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
              >
                <CalendarDays className="w-4 h-4 shrink-0" />
                <span>30-Day Teacher Report</span>
              </button>
              {canMarkTeachers && (
                <button
                  type="button"
                  onClick={saveAllData}
                  className="min-h-[40px] px-3 bg-white border border-[#c8dcf8] hover:bg-[#dbe8fb] text-[#081226] rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5 text-[#0b5fff]" />
                  <span>Save All</span>
                </button>
              )}
            </div>
          </div>

          {/* Daily Teacher Stats Strip */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Present</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#007d55]">{teacherDayStats.p}</span>
            </div>
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Absent</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#ba1a1a]">{teacherDayStats.a}</span>
            </div>
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">On Duty</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#0b5fff]">{teacherDayStats.od}</span>
            </div>
            <div className="bg-white p-2.5 rounded-2xl flex flex-col items-center justify-center border border-[#dbe8fb]">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Leave / HD</span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#4648d4]">{teacherDayStats.lhd}</span>
            </div>
          </div>

          {filteredTeachers.map(tch => {
            const codeForDate = getTeacherStatusForDate(tch.id, tch.status);
            const dateMeta = tch.monthlyAttendanceHistory?.[selectedAttendanceDate];

            return (
              <div
                key={tch.id}
                className="bg-white p-3.5 sm:p-4 rounded-2xl shadow-xs border border-[#dbe8fb] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={tch.avatarUrl}
                        alt={tch.name}
                        className="w-11 h-11 rounded-2xl object-cover ring-2 ring-[#0b5fff]/20"
                      />
                      {canMarkTeachers && (
                        <button
                          type="button"
                          onClick={() => setPhotoTeacherId(tch.id)}
                          aria-label={`Add or take photo for ${tch.name}`}
                          title="Take or Upload Photo"
                          className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#007d55] hover:bg-[#006644] text-white flex items-center justify-center shadow border border-white"
                        >
                          <Camera className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs sm:text-sm text-[#081226] truncate">{tch.name}</h4>
                      <span className="text-[11px] text-[#737686] truncate block">
                        ID: <span className="font-mono">{tch.id}</span> · {tch.subject} · {tch.designation}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openTeacher30DayReport(tch.id)}
                      className="h-9 px-2.5 rounded-xl bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
                    >
                      <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                      <span>30-Day</span>
                    </button>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${
                        codeForDate === 'P'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : codeForDate === 'OD'
                          ? 'bg-blue-50 text-blue-800 border border-blue-200'
                          : codeForDate === 'A'
                          ? 'bg-red-50 text-red-800 border border-red-200'
                          : codeForDate === 'L' || codeForDate === 'HD'
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {codeForDate === 'P'
                        ? 'Present'
                        : codeForDate === 'A'
                        ? 'Absent'
                        : codeForDate === 'OD'
                        ? 'On Duty'
                        : codeForDate === 'HD'
                        ? 'Half-Day'
                        : codeForDate === 'L'
                        ? 'Leave'
                        : isNonWorkingDay
                        ? isSunday
                          ? 'Sunday'
                          : 'Holiday'
                        : 'Not Marked'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-[#edf4ff] p-2.5 rounded-xl text-xs text-[#081226]">
                  <div>
                    <span className="text-[10px] text-[#737686] block">Biometric In</span>
                    <span className="font-bold font-mono flex items-center gap-1 text-[#007d55] text-xs">
                      <LogIn className="w-3.5 h-3.5 shrink-0" />
                      <span>{tch.biometricCheckIn}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#737686] block">Scheduled Out</span>
                    <span className="font-bold font-mono flex items-center gap-1 text-[#434655] text-xs">
                      <LogOut className="w-3.5 h-3.5 shrink-0" />
                      <span>{tch.scheduledOut}</span>
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-[#737686] block">Authorization</span>
                    <span className="text-[11px] font-medium text-[#081226] flex items-center gap-1 truncate">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0b5fff] shrink-0" />
                      <span className="truncate">{dateMeta?.authorizedBy || 'Pending mark'}</span>
                    </span>
                  </div>
                </div>

                {/* Mark / Edit Teacher Attendance Buttons — Strictly Admin & Principal Only */}
                {canMarkTeachers && (
                  <div className="grid grid-cols-5 bg-[#edf4ff] p-1 rounded-xl gap-1 border border-[#c8dcf8]/50">
                    {(
                      [
                        { code: 'P', label: 'Present' },
                        { code: 'A', label: 'Absent' },
                        { code: 'OD', label: 'On Duty' },
                        { code: 'HD', label: 'Half-Day' },
                        { code: 'L', label: 'Leave' },
                      ] as const
                    ).map(item => {
                      const isActive = codeForDate === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() =>
                            recordFacultyAttendance(
                              tch.id,
                              item.code,
                              `Marked ${item.label} on ${selectedAttendanceDate}`,
                              true,
                              `${loggedInUser || userRole} (${userRole})`,
                              selectedAttendanceDate
                            )
                          }
                          className={`h-10 sm:h-9 rounded-lg text-[11px] font-bold transition-all active:scale-95 ${
                            isActive
                              ? item.code === 'P'
                                ? 'bg-[#007d55] text-white'
                                : item.code === 'A'
                                ? 'bg-[#ba1a1a] text-white'
                                : 'bg-[#0b5fff] text-white'
                              : 'text-[#434655] hover:bg-white/80'
                          }`}
                        >
                          <span className="sm:hidden">{item.code}</span>
                          <span className="hidden sm:inline">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: INDIVIDUAL 30-DAY TEACHER ATTENDANCE REPORT */}
      {activeSubTab === 'faculty-30day' && (
        <div className="pb-24">
          <Attendance30DayReport
            mode="teacher"
            canEdit={canMarkTeachers}
            canToggleWorkingDay={canToggleWorkingDay}
            initialPersonId={focusedTeacherId}
          />
        </div>
      )}

      {/* TAB 2: CLASS-WISE MONTHLY ATTENDANCE REGISTER */}
      {activeSubTab === 'class-register' && (
        <div className="pb-24">
          <ClassWiseMonthlyRegister />
        </div>
      )}

      {/* TAB 6: MONTHLY ABSENT STUDENTS, ABSENT TEACHERS & SUMMARY */}
      {activeSubTab === 'absent-lists' && (
        <div className="pb-24">
          <MonthlyAbsentDashboardPanel mode="full" showSummarySection={true} />
        </div>
      )}

      {/* Inspector Modal */}
      <StudentDetailModal student={inspectStudent} onClose={() => setInspectStudent(null)} />

      {/* Student Edit Modal */}
      {permissions.canManageStudents && (
        <StudentEditModal
          student={editingStudent}
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          isNew={isNewStudent}
          defaultClassSec={activeTargetClassSec}
        />
      )}

      {/* Faculty Quick Photo Modal */}
      {canMarkTeachers && (
        <ProfilePhotoModal
          isOpen={!!photoTeacher}
          onClose={() => setPhotoTeacherId(null)}
          title="Faculty / Staff Photo"
          subtitle={photoTeacher ? `${photoTeacher.name} • ${photoTeacher.designation}` : undefined}
          personName={photoTeacher?.name || 'Faculty'}
          avatarUrl={photoTeacher?.avatarUrl}
          onSavePhoto={(photoDataUrl, source) => {
            if (!photoTeacher) return;
            updateTeacher(photoTeacher.id, { avatarUrl: photoDataUrl });
            if (source === 'camera') showToast(`Photo captured for ${photoTeacher.name}!`);
            else if (source === 'upload') showToast(`Photo added for ${photoTeacher.name}!`);
            else showToast(`Reset photo for ${photoTeacher.name}`);
          }}
          onError={msg => showToast(msg, 'warning')}
        />
      )}

      {/* Monthly Attendance Report Generator */}
      <MonthlyAttendanceReportModal
        isOpen={isMonthlyReportOpen}
        onClose={() => setIsMonthlyReportOpen(false)}
        defaultScope={activeSubTab.startsWith('faculty') ? 'faculty' : 'both'}
      />
    </div>
  );
};
