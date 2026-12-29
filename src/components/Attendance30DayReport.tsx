import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { AttendanceStatus } from '../types';
import {
  buildStudentMonthlyReport,
  buildTeacherMonthlyReport,
  DailyAttendanceRow,
  DetailedDayStatus,
  exportIndividual30DayExcel,
  exportIndividual30DayPDF,
  getCurrentMonthValue,
  parseClassAndSection,
} from '../utils/attendanceUtils';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  FileSpreadsheet,
  FileText,
  Lock,
  MinusCircle,
  Search,
  Sparkles,
  Sun,
  User,
  XCircle,
  Briefcase,
} from 'lucide-react';

interface Attendance30DayReportProps {
  mode: 'student' | 'teacher';
  canEdit: boolean;
  canToggleWorkingDay?: boolean;
  lockedStudentId?: string;
  initialPersonId?: string;
  monthValue?: string;
  onMonthChange?: (month: string) => void;
}

const STATUS_STYLES: Record<
  DetailedDayStatus,
  { badgeClass: string; rowTint: string; icon: React.ReactNode }
> = {
  Present: {
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    rowTint: '',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  },
  Absent: {
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
    rowTint: 'bg-red-50/25',
    icon: <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
  },
  Leave: {
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    rowTint: '',
    icon: <Clock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />,
  },
  'Half-Day': {
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    rowTint: '',
    icon: <MinusCircle className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
  },
  'On Duty': {
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    rowTint: '',
    icon: <Briefcase className="w-3.5 h-3.5 text-blue-600 shrink-0" />,
  },
  Sunday: {
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    rowTint: 'bg-slate-50/90',
    icon: <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  },
  Holiday: {
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    rowTint: 'bg-amber-50/35',
    icon: <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  },
  'Not Marked': {
    badgeClass: 'bg-slate-50 text-slate-500 border-slate-200',
    rowTint: '',
    icon: <MinusCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
  },
};

export const Attendance30DayReport: React.FC<Attendance30DayReportProps> = ({
  mode,
  canEdit,
  canToggleWorkingDay = false,
  lockedStudentId,
  initialPersonId,
  monthValue,
  onMonthChange,
}) => {
  const {
    students,
    teachers,
    classes,
    institution,
    todayDateStr,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    facultyAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    setWorkingDayOverride,
    updateStudentAttendance,
    syncStudentMonthlyDatabase,
    recordFacultyAttendance,
    userRole,
    loggedInUser,
    showToast,
  } = useApp();

  const [localMonth, setLocalMonth] = useState<string>(getCurrentMonthValue);
  const selectedMonth = monthValue || localMonth;
  const setMonth = (next: string) => {
    const val = next || getCurrentMonthValue();
    if (onMonthChange) onMonthChange(val);
    else setLocalMonth(val);
  };

  const [selectedYearPart, selectedMonthPart] = useMemo(() => {
    const parts = selectedMonth.split('-');
    const now = new Date();
    return [parts[0] || String(now.getFullYear()), parts[1] || String(now.getMonth() + 1).padStart(2, '0')];
  }, [selectedMonth]);

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DetailedDayStatus>('ALL');
  const [isSyncingMonthDb, setIsSyncingMonthDb] = useState(false);

  // If a Teacher is viewing the Teacher 30-day report without Faculty edit permission,
  // auto-select and lock to their matching teacher profile.
  const isTeacherSelfLocked = mode === 'teacher' && userRole === 'Teacher / Faculty' && !canEdit;
  const matchedTeacherId = useMemo(() => {
    if (mode !== 'teacher') return '';
    const q = (loggedInUser || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    if (!q) return teachers[0]?.id || '';
    const found = teachers.find(
      t =>
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase() === q ||
        t.id.toLowerCase() === q ||
        (digits && (t.phone || '').replace(/\D/g, '').includes(digits))
    );
    return found?.id || teachers[0]?.id || '';
  }, [mode, loggedInUser, teachers]);

  const isLockedPerson = Boolean(lockedStudentId) || isTeacherSelfLocked;

  const [selectedPersonId, setSelectedPersonId] = useState<string>(() => {
    if (mode === 'student') return lockedStudentId || initialPersonId || students[0]?.id || '';
    if (isTeacherSelfLocked) return matchedTeacherId || teachers[0]?.id || '';
    return initialPersonId || matchedTeacherId || teachers[0]?.id || '';
  });

  useEffect(() => {
    if (lockedStudentId) {
      setSelectedPersonId(lockedStudentId);
      return;
    }
    if (isTeacherSelfLocked && matchedTeacherId) {
      setSelectedPersonId(matchedTeacherId);
      return;
    }
    if (initialPersonId) {
      setSelectedPersonId(initialPersonId);
    }
  }, [lockedStudentId, isTeacherSelfLocked, matchedTeacherId, initialPersonId]);

  const studentClassOptions = useMemo(() => {
    if (mode !== 'student') return [];
    const set = new Set<string>();
    classes.forEach(c => {
      const parsed = parseClassAndSection(c.name);
      if (parsed.className && parsed.className !== '—') set.add(parsed.className);
    });
    students.forEach(s => {
      const parsed = parseClassAndSection(s.classSec);
      if (parsed.className && parsed.className !== '—') set.add(parsed.className);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [mode, classes, students]);

  const studentSectionOptions = useMemo(() => {
    if (mode !== 'student') return [];
    const set = new Set<string>();
    students.forEach(s => {
      const parsed = parseClassAndSection(s.classSec);
      if (classFilter === 'ALL' || parsed.className === classFilter) {
        if (parsed.section && parsed.section !== '—') set.add(parsed.section);
      }
    });
    classes.forEach(c => {
      const parsed = parseClassAndSection(c.name);
      if (classFilter === 'ALL' || parsed.className === classFilter) {
        if (c.section) set.add(c.section.toUpperCase());
        if (parsed.section && parsed.section !== '—') set.add(parsed.section);
      }
    });
    return Array.from(set).sort();
  }, [mode, students, classes, classFilter]);

  const filteredStudents = useMemo(() => {
    if (mode !== 'student') return [];
    const q = searchQuery.trim().toLowerCase();
    return students.filter(s => {
      const parsed = parseClassAndSection(s.classSec);
      if (classFilter !== 'ALL' && parsed.className !== classFilter) {
        return false;
      }
      if (sectionFilter !== 'ALL' && parsed.section !== sectionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.classSec.toLowerCase().includes(q)
      );
    });
  }, [mode, students, classFilter, sectionFilter, searchQuery]);

  const filteredTeachers = useMemo(() => {
    if (mode !== 'teacher') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      t =>
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q)
    );
  }, [mode, teachers, searchQuery]);

  // Keep selectedPersonId valid when filters change (unless locked)
  useEffect(() => {
    if (isLockedPerson) return;
    if (mode === 'student') {
      if (filteredStudents.length > 0 && !filteredStudents.some(s => s.id === selectedPersonId)) {
        setSelectedPersonId(filteredStudents[0].id);
      }
    } else {
      if (filteredTeachers.length > 0 && !filteredTeachers.some(t => t.id === selectedPersonId)) {
        setSelectedPersonId(filteredTeachers[0].id);
      }
    }
  }, [mode, isLockedPerson, filteredStudents, filteredTeachers, selectedPersonId]);

  const activeStudent = useMemo(
    () =>
      mode === 'student'
        ? students.find(s => s.id === (lockedStudentId || selectedPersonId)) || filteredStudents[0] || students[0] || null
        : null,
    [mode, students, lockedStudentId, selectedPersonId, filteredStudents]
  );

  const activeTeacher = useMemo(
    () =>
      mode === 'teacher'
        ? teachers.find(t => t.id === (isTeacherSelfLocked ? matchedTeacherId : selectedPersonId)) ||
          filteredTeachers[0] ||
          teachers[0] ||
          null
        : null,
    [mode, teachers, isTeacherSelfLocked, matchedTeacherId, selectedPersonId, filteredTeachers]
  );

  const summary = useMemo(() => {
    if (mode === 'student' && activeStudent) {
      return buildStudentMonthlyReport({
        student: activeStudent,
        monthValue: selectedMonth,
        studentAttendanceHistory,
        studentAttendanceAudit,
        studentAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
        todayDateStr,
      });
    }
    if (mode === 'teacher' && activeTeacher) {
      return buildTeacherMonthlyReport({
        teacher: activeTeacher,
        monthValue: selectedMonth,
        facultyAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
      });
    }
    return null;
  }, [
    mode,
    activeStudent,
    activeTeacher,
    selectedMonth,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    facultyAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    todayDateStr,
  ]);

  const visibleRows = useMemo(() => {
    if (!summary) return [];
    if (statusFilter === 'ALL') return summary.rows;
    return summary.rows.filter(r => r.status === statusFilter);
  }, [summary, statusFilter]);

  const handleMarkStudentDay = (row: DailyAttendanceRow, code: AttendanceStatus) => {
    if (!canEdit || !activeStudent) return;
    updateStudentAttendance(activeStudent.id, code, row.dateStr);
  };

  const handleMarkTeacherDay = (row: DailyAttendanceRow, code: 'P' | 'A' | 'L' | 'HD' | 'OD') => {
    if (!canEdit || !activeTeacher) return;
    const editorName = loggedInUser || userRole;
    recordFacultyAttendance(
      activeTeacher.id,
      code,
      `Marked ${code} for ${row.dateStr} (${row.dayName})`,
      true,
      `${editorName} (${userRole})`,
      row.dateStr
    );
  };

  const handleToggleWorkingDay = (row: DailyAttendanceRow) => {
    if (!canToggleWorkingDay) return;
    if (row.isWorkingOverride) {
      setWorkingDayOverride(row.dateStr, 'default');
    } else {
      setWorkingDayOverride(row.dateStr, 'working');
    }
  };

  const handleExportPDF = () => {
    if (!summary) return;
    if (mode === 'student' && activeStudent) {
      const file = exportIndividual30DayPDF({
        personType: 'student',
        personName: activeStudent.name,
        personCode: `Roll #${activeStudent.rollNo} · ${activeStudent.id}`,
        subtitle: activeStudent.classSec,
        summary,
        institution,
      });
      showToast(`Exported PDF: ${file}`);
    } else if (mode === 'teacher' && activeTeacher) {
      const file = exportIndividual30DayPDF({
        personType: 'teacher',
        personName: activeTeacher.name,
        personCode: activeTeacher.id,
        subtitle: `${activeTeacher.subject} · ${activeTeacher.designation}`,
        summary,
        institution,
      });
      showToast(`Exported PDF: ${file}`);
    }
  };

  const handleExportExcel = () => {
    if (!summary) return;
    if (mode === 'student' && activeStudent) {
      const file = exportIndividual30DayExcel({
        personType: 'student',
        personName: activeStudent.name,
        personCode: `Roll #${activeStudent.rollNo} · ${activeStudent.id}`,
        subtitle: activeStudent.classSec,
        summary,
        institution,
      });
      showToast(`Exported Excel: ${file}`);
    } else if (mode === 'teacher' && activeTeacher) {
      const file = exportIndividual30DayExcel({
        personType: 'teacher',
        personName: activeTeacher.name,
        personCode: activeTeacher.id,
        subtitle: `${activeTeacher.subject} · ${activeTeacher.designation}`,
        summary,
        institution,
      });
      showToast(`Exported Excel: ${file}`);
    }
  };

  if (!summary || (mode === 'student' && !activeStudent) || (mode === 'teacher' && !activeTeacher)) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        No {mode === 'student' ? 'student' : 'teacher'} records available to display.
      </div>
    );
  }

  const personAvatar =
    mode === 'student' ? activeStudent?.avatarUrl || APP_LOGO_URL : activeTeacher?.avatarUrl || APP_LOGO_URL;
  const personName = mode === 'student' ? activeStudent!.name : activeTeacher!.name;

  return (
    <div className="space-y-4 text-left">
      {/* Read-Only Permission Banner when editing is locked */}
      {!canEdit && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:px-4 flex items-start sm:items-center gap-2.5 text-xs text-slate-700">
          <Lock className="w-4 h-4 text-[#081b44] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong className="text-slate-900">View-Only Report:</strong>{' '}
            {mode === 'teacher'
              ? 'Only Admin and Principal can mark or modify teacher attendance. You can view and export attendance records.'
              : 'Attendance records are strictly read-only for Students and Parents.'}
          </span>
        </div>
      )}

      {/* Filter & Month Control Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
        {mode === 'student' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {!isLockedPerson && (
              <>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                    Class
                  </label>
                  <select
                    value={classFilter}
                    onChange={e => {
                      setClassFilter(e.target.value);
                      setSectionFilter('ALL');
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                  >
                    <option value="ALL">All Classes ({students.length})</option>
                    {studentClassOptions.map(cls => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                    Section
                  </label>
                  <select
                    value={sectionFilter}
                    onChange={e => setSectionFilter(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                  >
                    <option value="ALL">All Sections</option>
                    {studentSectionOptions.map(sec => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#081b44]" />
                    <span>Student</span>
                  </label>
                  <select
                    value={activeStudent?.id || ''}
                    onChange={e => setSelectedPersonId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                  >
                    {filteredStudents.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} (Roll #{s.rollNo} · {s.classSec})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#081b44]" />
                <span>Month</span>
              </label>
              <select
                value={selectedMonthPart}
                onChange={e => setMonth(`${selectedYearPart}-${e.target.value}`)}
                aria-label="Select attendance month"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              >
                {[
                  { v: '01', l: 'January' },
                  { v: '02', l: 'February' },
                  { v: '03', l: 'March' },
                  { v: '04', l: 'April' },
                  { v: '05', l: 'May' },
                  { v: '06', l: 'June' },
                  { v: '07', l: 'July' },
                  { v: '08', l: 'August' },
                  { v: '09', l: 'September' },
                  { v: '10', l: 'October' },
                  { v: '11', l: 'November' },
                  { v: '12', l: 'December' },
                ].map(m => (
                  <option key={m.v} value={m.v}>
                    {m.l}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                Year
              </label>
              <select
                value={selectedYearPart}
                onChange={e => setMonth(`${e.target.value}-${selectedMonthPart}`)}
                aria-label="Select attendance year"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              >
                {[
                  Number(selectedYearPart) - 2,
                  Number(selectedYearPart) - 1,
                  Number(selectedYearPart),
                  Number(selectedYearPart) + 1,
                  Number(selectedYearPart) + 2,
                ]
                  .filter((v, idx, arr) => arr.indexOf(v) === idx)
                  .map(yr => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
              </select>
            </div>

            {!isLockedPerson && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                  <Search className="w-3.5 h-3.5 text-[#081b44]" />
                  <span>Search Student / Roll No</span>
                </label>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Name or roll number..."
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                Day Status Filter
              </label>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as 'ALL' | DetailedDayStatus)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              >
                <option value="ALL">All Days ({summary.daysInMonth} Days)</option>
                <option value="Present">Present ({summary.totalPresentDays})</option>
                <option value="Absent">Absent ({summary.totalAbsentDays})</option>
                <option value="Sunday">Sundays ({summary.totalSundays})</option>
                <option value="Holiday">Holidays ({summary.totalHolidays})</option>
                <option value="Not Marked">Not Marked ({summary.totalNotMarkedDays})</option>
                <option value="Leave">Leave ({summary.totalLeaveDays})</option>
                <option value="Half-Day">Half-Day ({summary.totalHalfDays})</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Month & Year Picker */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#081b44]" />
                <span>Month &amp; Year</span>
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={e => setMonth(e.target.value)}
                aria-label="Select attendance month and year"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              />
            </div>

            {!isLockedPerson && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                  <Search className="w-3.5 h-3.5 text-[#081b44]" />
                  <span>Search Teacher / ID</span>
                </label>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Name, ID, department..."
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                />
              </div>
            )}

            {!isLockedPerson && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-[#081b44]" />
                  <span>Select Teacher</span>
                </label>
                <select
                  value={activeTeacher?.id || ''}
                  onChange={e => setSelectedPersonId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
                >
                  {filteredTeachers.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.id} · {t.subject})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                Day Status Filter
              </label>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as 'ALL' | DetailedDayStatus)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              >
                <option value="ALL">All Days ({summary.daysInMonth} Days)</option>
                <option value="Present">Present ({summary.totalPresentDays})</option>
                <option value="Absent">Absent ({summary.totalAbsentDays})</option>
                <option value="Sunday">Sundays ({summary.totalSundays})</option>
                <option value="Holiday">Holidays ({summary.totalHolidays})</option>
                <option value="Not Marked">Not Marked ({summary.totalNotMarkedDays})</option>
                <option value="Leave">Leave ({summary.totalLeaveDays})</option>
                <option value="Half-Day">Half-Day ({summary.totalHalfDays})</option>
                <option value="On Duty">On Duty ({summary.totalOnDutyDays})</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Individual Profile Card + Summary KPI Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={personAvatar}
              alt={personName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover border border-slate-200 bg-slate-50 shrink-0"
            />
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">{personName}</h3>
              {mode === 'student' && activeStudent ? (
                <>
                  <p className="text-xs text-slate-600 truncate">
                    Roll Number: <span className="font-mono font-semibold text-slate-900">#{activeStudent.rollNo}</span>
                    {' · '}
                    ID: <span className="font-mono text-slate-700">{activeStudent.id}</span>
                    {' · '}
                    Class &amp; Section: <span className="font-semibold text-slate-900">{activeStudent.classSec}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Selected Month &amp; Year: <span className="font-semibold text-[#081b44]">{summary.monthLabel}</span>
                    {' · '}
                    {summary.daysInMonth} Calendar Days
                  </p>
                </>
              ) : (
                activeTeacher && (
                  <>
                    <p className="text-xs text-slate-600 truncate">
                      Teacher ID: <span className="font-mono font-semibold text-slate-900">{activeTeacher.id}</span>
                      {' · '}
                      Department: <span className="font-semibold text-slate-900">{activeTeacher.subject}</span>
                      {' · '}
                      Designation: <span className="font-semibold text-slate-900">{activeTeacher.designation}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Selected Month &amp; Year: <span className="font-semibold text-[#081b44]">{summary.monthLabel}</span>
                      {' · '}
                      {summary.daysInMonth} Calendar Days
                    </p>
                  </>
                )
              )}
            </div>
          </div>

          {/* Export & Database Sync Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {mode === 'student' && canEdit && (
              <button
                type="button"
                disabled={isSyncingMonthDb}
                onClick={async () => {
                  setIsSyncingMonthDb(true);
                  const targetIds =
                    filteredStudents.length > 0
                      ? filteredStudents.map(s => s.id)
                      : activeStudent
                      ? [activeStudent.id]
                      : [];
                  await syncStudentMonthlyDatabase(selectedMonth, targetIds);
                  setIsSyncingMonthDb(false);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
                title="Save Day 1 to Day 30/31 daily records (including Sundays and Holidays) into the Student Attendance Database"
              >
                <Database className="w-4 h-4 shrink-0" />
                <span>{isSyncingMonthDb ? 'Saving...' : 'Save Month DB'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#081b44] hover:bg-[#1e40af] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        {mode === 'student' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-medium text-slate-500 block">Calendar Days</span>
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
                {summary.daysInMonth}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
              <span className="text-[11px] font-medium text-slate-700 block">Total Sundays</span>
              <span className="text-xl font-bold text-slate-800 font-mono tabular-nums mt-1 block">
                {summary.totalSundays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <span className="text-[11px] font-medium text-amber-900 block">Total Holidays</span>
              <span className="text-xl font-bold text-amber-900 font-mono tabular-nums mt-1 block">
                {summary.totalHolidays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-medium text-slate-600 block">Working Days</span>
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
                {summary.totalWorkingDays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <span className="text-[11px] font-medium text-emerald-800 block">Present Days</span>
              <span className="text-xl font-bold text-emerald-800 font-mono tabular-nums mt-1 block">
                {summary.totalPresentDays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-red-50/70 border border-red-200/80">
              <span className="text-[11px] font-medium text-red-800 block">Absent Days</span>
              <span className="text-xl font-bold text-red-800 font-mono tabular-nums mt-1 block">
                {summary.totalAbsentDays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200/80 col-span-2 sm:col-span-2 lg:col-span-1">
              <span className="text-[11px] font-medium text-[#081b44] block">Attendance %</span>
              <span className="text-xl font-bold text-[#081b44] font-mono tabular-nums mt-1 block">
                {summary.attendancePercentage}%
              </span>
              <span className="text-[10px] text-slate-600 tabular-nums">
                {summary.totalPresentDays} / {summary.totalWorkingDays} working days
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-medium text-slate-500 block">Total Working Days</span>
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
                {summary.totalWorkingDays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <span className="text-[11px] font-medium text-emerald-800 block">Total Present Days</span>
              <span className="text-xl font-bold text-emerald-800 font-mono tabular-nums mt-1 block">
                {summary.totalPresentDays + summary.totalOnDutyDays}
              </span>
              {summary.totalOnDutyDays > 0 && (
                <span className="text-[10px] text-emerald-700 tabular-nums">
                  incl. {summary.totalOnDutyDays} On Duty
                </span>
              )}
            </div>
            <div className="p-3 rounded-xl bg-red-50/70 border border-red-200/80">
              <span className="text-[11px] font-medium text-red-800 block">Total Absent Days</span>
              <span className="text-xl font-bold text-red-800 font-mono tabular-nums mt-1 block">
                {summary.totalAbsentDays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
              <span className="text-[11px] font-medium text-slate-700 block">Sundays</span>
              <span className="text-xl font-bold text-slate-800 font-mono tabular-nums mt-1 block">
                {summary.totalSundays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <span className="text-[11px] font-medium text-amber-900 block">Official Holidays</span>
              <span className="text-xl font-bold text-amber-900 font-mono tabular-nums mt-1 block">
                {summary.totalHolidays}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200/80">
              <span className="text-[11px] font-medium text-[#081b44] block">Attendance %</span>
              <span className="text-xl font-bold text-[#081b44] font-mono tabular-nums mt-1 block">
                {summary.attendancePercentage}%
              </span>
              <span className="text-[10px] text-slate-600 tabular-nums">
                {summary.markedDays} of {summary.totalWorkingDays} days marked
              </span>
            </div>
          </div>
        )}

        {/* Exact Date-Wise Breakdown Lists (Present Dates, Absent Dates, Sundays, Holidays) */}
        {(() => {
          const presentList = summary.rows.filter(
            r => r.status === 'Present' || r.status === 'On Duty' || r.status === 'Half-Day'
          );
          const absentList = summary.rows.filter(r => r.status === 'Absent');
          const sundayList = summary.rows.filter(r => r.status === 'Sunday');
          const holidayList = summary.rows.filter(r => r.status === 'Holiday');

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/70 space-y-1.5">
                <span className="font-semibold text-emerald-900 block">
                  Present Dates ({presentList.length})
                </span>
                {presentList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {presentList.map(r => (
                      <span
                        key={r.dateStr}
                        className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-800 font-mono tabular-nums text-[11px]"
                      >
                        {r.dayNumber} ({r.shortDayName})
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-500">No present dates marked in {summary.monthLabel}.</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-red-50/50 border border-red-200/70 space-y-1.5">
                <span className="font-semibold text-red-900 block">
                  Absent Dates ({absentList.length})
                </span>
                {absentList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {absentList.map(r => (
                      <span
                        key={r.dateStr}
                        className="px-2 py-0.5 rounded-md bg-white border border-red-200 text-red-800 font-mono tabular-nums text-[11px]"
                      >
                        {r.dayNumber} ({r.shortDayName})
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-500">Zero absent dates recorded in {summary.monthLabel}.</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="font-semibold text-slate-800 block">
                  Sundays ({sundayList.length})
                </span>
                {sundayList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {sundayList.map(r => (
                      <span
                        key={r.dateStr}
                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-mono tabular-nums text-[11px]"
                      >
                        {r.dayNumber} ({r.dateStr})
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-500">All Sundays configured as working days.</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70 space-y-1.5">
                <span className="font-semibold text-amber-900 block">
                  Official Holidays ({holidayList.length})
                </span>
                {holidayList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {holidayList.map(r => (
                      <span
                        key={r.dateStr}
                        className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-amber-900 text-[11px]"
                      >
                        <span className="font-mono tabular-nums font-semibold">{r.dayNumber}</span>{' '}
                        · {r.holidayTitle || 'Official Holiday'}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-500">No official holidays in {summary.monthLabel}.</span>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Complete 28-31 Day Calendar Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Complete {summary.daysInMonth}-Day Attendance Register ({summary.monthLabel})
            </h4>
            <p className="text-xs text-slate-500">
              Sundays and official calendar holidays are excluded from working days unless configured as a working day.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            Showing {visibleRows.length} of {summary.daysInMonth} days
          </span>
        </div>

        <div className="responsive-table-container">
          <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[540px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="py-3 px-4 w-28">Date</th>
                <th className="py-3 px-3 w-32">Day</th>
                <th className="py-3 px-3">Attendance Status</th>
                <th className="py-3 px-3">Recorded Info</th>
                {(canEdit || canToggleWorkingDay) && (
                  <th className="py-3 px-4 text-right whitespace-nowrap">Update</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map(row => {
                const style = STATUS_STYLES[row.status];
                const isOffDay = row.status === 'Sunday' || row.status === 'Holiday';
                const isToday = row.dateStr === todayDateStr;

                return (
                  <tr
                    key={row.dateStr}
                    className={`${style.rowTint} ${isToday ? 'ring-1 ring-inset ring-[#081b44]/30' : ''} hover:bg-slate-50/80 transition-colors`}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className="font-bold text-slate-900 mr-1.5">{row.dayNumber}</span>
                      <span className="text-[11px] text-slate-500">({row.dateStr})</span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                      {row.dayName}
                      {isToday && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#081b44]">· Today</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${style.badgeClass}`}
                        >
                          {style.icon}
                          <span>{row.status}</span>
                        </span>
                        {row.holidayTitle && (
                          <span className="text-xs text-slate-600">{row.holidayTitle}</span>
                        )}
                        {row.isWorkingOverride && (
                          <span className="text-[11px] font-medium text-[#081b44]">
                            Configured as Working Day
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500">
                      {row.updatedBy ? (
                        <span className="block truncate max-w-[220px]" title={`${row.updatedBy} · ${row.updatedAt || ''}`}>
                          By {row.updatedBy}
                          {row.updatedAt ? ` · ${row.updatedAt}` : ''}
                        </span>
                      ) : isOffDay ? (
                        <span className="text-slate-400">Calendar Non-Working Day</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {(canEdit || canToggleWorkingDay) && (
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {canEdit && !isOffDay && (
                            <>
                              {(mode === 'student'
                                ? (['P', 'A', 'L', 'HD'] as const)
                                : (['P', 'A', 'OD', 'HD', 'L'] as const)
                              ).map(code => {
                                const isActive = row.rawCode === code;
                                return (
                                  <button
                                    key={code}
                                    type="button"
                                    onClick={() =>
                                      mode === 'student'
                                        ? handleMarkStudentDay(row, code as AttendanceStatus)
                                        : handleMarkTeacherDay(row, code)
                                    }
                                    className={`min-h-[34px] min-w-[34px] px-2 rounded-lg text-[11px] font-bold transition-all active:scale-95 ${
                                      isActive
                                        ? code === 'P'
                                          ? 'bg-emerald-700 text-white'
                                          : code === 'A'
                                          ? 'bg-red-700 text-white'
                                          : 'bg-[#081b44] text-white'
                                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                    }`}
                                    title={`Mark ${code} on ${row.dateStr}`}
                                  >
                                    {code}
                                  </button>
                                );
                              })}
                            </>
                          )}
                          {canToggleWorkingDay && (row.isSunday || row.isOfficialHoliday || row.isWorkingOverride) && (
                            <button
                              type="button"
                              onClick={() => handleToggleWorkingDay(row)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold whitespace-nowrap shrink-0"
                            >
                              {row.isWorkingOverride ? 'Restore Holiday' : 'Set Working Day'}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
