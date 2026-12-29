import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AttendanceStatus } from '../types';
import {
  buildClassWiseStudentRegister,
  ClassWiseDayHeader,
  ClassWiseStudentRegisterRow,
  exportClassWiseRegisterExcel,
  exportClassWiseRegisterPDF,
  exportIndividual30DayExcel,
  exportIndividual30DayPDF,
  getCurrentMonthValue,
  parseClassAndSection,
  RegisterDayCellCode,
} from '../utils/attendanceUtils';
import { parseLocalDateStr } from '../utils/dateUtils';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Search,
  Sparkles,
  Sun,
  UserCheck,
  UserX,
  X,
  XCircle,
} from 'lucide-react';

const MONTH_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const CODE_CELL_STYLE: Record<RegisterDayCellCode, string> = {
  P: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  A: 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100',
  S: 'bg-slate-100 text-slate-700 border-slate-300',
  H: 'bg-amber-50 text-amber-900 border-amber-200',
  L: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
  HD: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
  NM: 'bg-white text-slate-400 border-slate-200 hover:bg-[#edf4ff]',
};

export const ClassWiseMonthlyRegister: React.FC = () => {
  const {
    students,
    classes,
    selectedClass,
    institution,
    todayDateStr,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    setWorkingDayOverride,
    addCalendarEvent,
    deleteCalendarEvent,
    updateStudentAttendance,
    syncStudentMonthlyDatabase,
    permissions,
    showToast,
  } = useApp();

  const canEdit = permissions.canManageAttendance && !permissions.readOnly;
  const canConfigureHolidays = permissions.canManageCalendar && !permissions.readOnly;

  const currentMonth = getCurrentMonthValue();
  const [defaultYearStr, defaultMonthStr] = currentMonth.split('-');
  const [selectedYear, setSelectedYear] = useState<string>(defaultYearStr || '2026');
  const [selectedMonthNum, setSelectedMonthNum] = useState<string>(defaultMonthStr || '01');
  const monthValue = `${selectedYear}-${selectedMonthNum}`;

  const [classFilter, setClassFilter] = useState<string>(() => {
    if (selectedClass && selectedClass !== 'ALL') {
      return parseClassAndSection(selectedClass).className;
    }
    return 'ALL';
  });
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Date-wise absent list date selector
  const [absentDate, setAbsentDate] = useState<string>(todayDateStr);

  // Holiday configuration toolbar state (Admin & Principal)
  const [holidayDate, setHolidayDate] = useState<string>(todayDateStr);
  const [holidayTitle, setHolidayTitle] = useState<string>('');

  // Individual Student Attendance Details Modal
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const [isSyncingDb, setIsSyncingDb] = useState(false);

  const yearOptions = useMemo(() => {
    const base = Number(defaultYearStr) || new Date().getFullYear();
    return [String(base - 2), String(base - 1), String(base), String(base + 1), String(base + 2)];
  }, [defaultYearStr]);

  const classOptions = useMemo(() => {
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
  }, [classes, students]);

  const sectionOptions = useMemo(() => {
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
  }, [students, classes, classFilter]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter(s => {
      const parsed = parseClassAndSection(s.classSec);
      if (classFilter !== 'ALL' && parsed.className !== classFilter) return false;
      if (sectionFilter !== 'ALL' && parsed.section !== sectionFilter) return false;
      if (q) {
        const hit =
          s.name.toLowerCase().includes(q) ||
          s.rollNo.toLowerCase().includes(q) ||
          s.classSec.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [students, classFilter, sectionFilter, searchQuery]);

  const classLabel = useMemo(() => {
    if (classFilter === 'ALL' && sectionFilter === 'ALL') return 'All Classes';
    if (classFilter !== 'ALL' && sectionFilter !== 'ALL') return `${classFilter} (${sectionFilter})`;
    if (classFilter !== 'ALL') return `${classFilter} — All Sections`;
    return `Section ${sectionFilter}`;
  }, [classFilter, sectionFilter]);

  const register = useMemo(
    () =>
      buildClassWiseStudentRegister({
        students: filteredStudents,
        monthValue,
        studentAttendanceHistory,
        studentAttendanceAudit,
        studentAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
        todayDateStr,
      }),
    [
      filteredStudents,
      monthValue,
      studentAttendanceHistory,
      studentAttendanceAudit,
      studentAttendanceLogs,
      calendarEvents,
      workingDayOverrides,
      todayDateStr,
    ]
  );

  // Sync Date-Wise Absent panel using real records for the chosen date & class/section filter
  const dateWiseSnapshot = useMemo(() => {
    const targetMonth = absentDate.slice(0, 7);
    const targetRegister =
      targetMonth === monthValue
        ? register
        : buildClassWiseStudentRegister({
            students: filteredStudents,
            monthValue: targetMonth,
            studentAttendanceHistory,
            studentAttendanceAudit,
            studentAttendanceLogs,
            calendarEvents,
            workingDayOverrides,
            todayDateStr,
          });

    const header = targetRegister.headers.find(h => h.dateStr === absentDate);
    let presentCount = 0;
    let absentCount = 0;
    let leaveOrHalfCount = 0;
    let notMarkedCount = 0;
    const absentRows: ClassWiseStudentRegisterRow[] = [];

    targetRegister.rows.forEach(row => {
      const code = row.dayCodes[absentDate] || 'NM';
      if (code === 'P') presentCount += 1;
      else if (code === 'A') {
        absentCount += 1;
        absentRows.push(row);
      } else if (code === 'L' || code === 'HD') {
        leaveOrHalfCount += 1;
        if (code === 'HD') presentCount += 1;
      } else if (code === 'NM') {
        notMarkedCount += 1;
      }
    });

    const totalStudents = targetRegister.rows.length;
    const markedTotal = presentCount + absentCount + (leaveOrHalfCount > 0 ? 0 : 0);
    const attendancePct =
      markedTotal > 0 ? parseFloat(((presentCount / markedTotal) * 100).toFixed(1)) : 0;

    const dateObj = parseLocalDateStr(absentDate);
    const formattedDate = dateObj.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });

    return {
      formattedDate,
      dayName,
      header,
      totalStudents,
      presentCount,
      absentCount,
      notMarkedCount,
      attendancePct,
      absentRows,
    };
  }, [
    absentDate,
    monthValue,
    register,
    filteredStudents,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    todayDateStr,
  ]);

  // Month-level holidays for Admin/Principal quick management chips
  const monthHolidays = useMemo(
    () => register.headers.filter(h => h.isOfficialHoliday || h.isWorkingOverride),
    [register.headers]
  );

  const selectedDetailRow = useMemo(
    () => (detailStudentId ? register.rows.find(r => r.student.id === detailStudentId) || null : null),
    [detailStudentId, register.rows]
  );

  const handleCellClick = (row: ClassWiseStudentRegisterRow, header: ClassWiseDayHeader) => {
    if (!canEdit) return;
    const code = row.dayCodes[header.dateStr] || 'NM';
    if (code === 'S' || code === 'H') {
      showToast(
        `${header.dateStr} is a ${code === 'S' ? 'Sunday' : 'Official Holiday'}. Configure it as a Working Day first if school was open.`,
        'warning'
      );
      return;
    }
    const nextCode: AttendanceStatus = code === 'P' ? 'A' : 'P';
    updateStudentAttendance(
      row.student.id,
      nextCode,
      header.dateStr,
      `Marked ${nextCode === 'P' ? 'Present' : 'Absent'} in Class Register`
    );
  };

  const handleAddHoliday = () => {
    if (!canConfigureHolidays || !holidayDate) return;
    const title = holidayTitle.trim() || 'Official School Holiday';
    addCalendarEvent({
      title,
      date: holidayDate,
      type: 'holiday',
      isGazetted: false,
    });
    setWorkingDayOverride(holidayDate, 'holiday');
    setHolidayTitle('');
    const [y, m] = holidayDate.split('-');
    if (y && m) {
      setSelectedYear(y);
      setSelectedMonthNum(m);
    }
  };

  const handleMarkWorkingDay = () => {
    if (!canConfigureHolidays || !holidayDate) return;
    setWorkingDayOverride(holidayDate, 'working');
    const [y, m] = holidayDate.split('-');
    if (y && m) {
      setSelectedYear(y);
      setSelectedMonthNum(m);
    }
  };

  const handleResetDateRule = (dateStr: string) => {
    if (!canConfigureHolidays || !dateStr) return;
    setWorkingDayOverride(dateStr, 'default');
    const matchingHolidayEvents = calendarEvents.filter(
      ev => ev.date === dateStr && ev.type === 'holiday' && !ev.isGazetted
    );
    matchingHolidayEvents.forEach(ev => deleteCalendarEvent(ev.id));
  };

  const handleExportRegisterExcel = () => {
    const file = exportClassWiseRegisterExcel({
      register,
      classLabel,
      institution,
    });
    showToast(`Downloaded ${file}`);
  };

  const handleExportRegisterPDF = () => {
    const file = exportClassWiseRegisterPDF({
      register,
      classLabel,
      institution,
    });
    showToast(`Downloaded ${file}`);
  };

  const formatShortDateChip = (dateStr: string, shortDay: string) => {
    const d = parseLocalDateStr(dateStr);
    const label = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return `${label} (${shortDay})`;
  };

  return (
    <div className="flex flex-col gap-4 pb-24 w-full text-left">
      {/* Header & Register Filter Controls */}
      <div className="bg-white rounded-2xl border border-[#dbe8fb] shadow-xs p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#081226] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#0b5fff] shrink-0" />
              <span>Class-Wise Monthly Student Attendance Register</span>
            </h2>
            <p className="text-xs text-[#737686] mt-0.5">
              Day-by-day calendar register for {classLabel} · {register.monthLabel}. Click any student&apos;s name for full attendance details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                disabled={isSyncingDb || filteredStudents.length === 0}
                onClick={async () => {
                  setIsSyncingDb(true);
                  try {
                    await syncStudentMonthlyDatabase(
                      monthValue,
                      filteredStudents.map(s => s.id)
                    );
                  } finally {
                    setIsSyncingDb(false);
                  }
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#007d55] hover:bg-[#006644] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all shadow-xs"
              >
                <Database className="w-4 h-4 shrink-0" />
                <span>{isSyncingDb ? 'Saving DB...' : 'Save Month DB'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportRegisterExcel}
              className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#c8dcf8] hover:bg-[#edf4ff] text-[#081226] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#007d55] shrink-0" />
              <span>Register Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportRegisterPDF}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#0b5fff] hover:bg-[#081b44] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all shadow-xs"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Register PDF</span>
            </button>
          </div>
        </div>

        {/* Selectors: Class, Section, Month, Year, Search */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <div className="flex flex-col bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
            <label className="text-[10px] font-bold uppercase text-[#737686] mb-0.5">Class</label>
            <select
              value={classFilter}
              onChange={e => {
                setClassFilter(e.target.value);
                setSectionFilter('ALL');
              }}
              className="bg-transparent text-xs font-bold text-[#081226] outline-none cursor-pointer w-full"
            >
              <option value="ALL">All Classes</option>
              {classOptions.map(cls => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
            <label className="text-[10px] font-bold uppercase text-[#737686] mb-0.5">Section</label>
            <select
              value={sectionFilter}
              onChange={e => setSectionFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-[#081226] outline-none cursor-pointer w-full"
            >
              <option value="ALL">All Sections</option>
              {sectionOptions.map(sec => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
            <label className="text-[10px] font-bold uppercase text-[#737686] mb-0.5">Month</label>
            <select
              value={selectedMonthNum}
              onChange={e => setSelectedMonthNum(e.target.value)}
              className="bg-transparent text-xs font-bold text-[#081226] outline-none cursor-pointer w-full"
            >
              {MONTH_OPTIONS.map(m => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
            <label className="text-[10px] font-bold uppercase text-[#737686] mb-0.5">Year</label>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              className="bg-transparent text-xs font-bold text-[#081226] outline-none cursor-pointer w-full tabular-nums"
            >
              {yearOptions.map(yr => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-2 lg:col-span-1 flex items-center gap-2 bg-[#edf4ff] px-3 py-2 rounded-xl border border-[#c8dcf8]">
            <Search className="w-4 h-4 text-[#0b5fff] shrink-0" />
            <div className="flex flex-col flex-1 min-w-0">
              <label className="text-[10px] font-bold uppercase text-[#737686] mb-0.5">Find Student</label>
              <input
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Name or roll no..."
                className="bg-transparent text-xs font-semibold text-[#081226] placeholder:text-[#737686]/70 outline-none w-full"
              />
            </div>
          </div>
        </div>

        {/* Summary KPI Strip + Attendance Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="bg-[#f8f9ff] border border-[#dbe8fb] rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-[#737686] block">Students in Register</span>
            <span className="text-lg font-extrabold text-[#081226] tabular-nums">{register.rows.length}</span>
          </div>
          <div className="bg-[#f8f9ff] border border-[#dbe8fb] rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-[#737686] block">Working Days ({register.monthLabel})</span>
            <span className="text-lg font-extrabold text-[#0b5fff] tabular-nums">{register.totalWorkingDays}</span>
          </div>
          <div className="bg-[#f8f9ff] border border-[#dbe8fb] rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-[#737686] block">Sundays (S)</span>
            <span className="text-lg font-extrabold text-slate-700 tabular-nums">{register.totalSundays}</span>
          </div>
          <div className="bg-[#f8f9ff] border border-[#dbe8fb] rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-[#737686] block">Official Holidays (H)</span>
            <span className="text-lg font-extrabold text-amber-800 tabular-nums">{register.totalHolidays}</span>
          </div>
        </div>

        {/* Code Legend & Editing Tip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-semibold text-[#434655] border-t border-[#dbe8fb]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-800 border-emerald-200">
              P = Present
            </span>
            <span className="px-2 py-0.5 rounded-md border bg-red-50 text-red-800 border-red-200">
              A = Absent
            </span>
            <span className="px-2 py-0.5 rounded-md border bg-slate-100 text-slate-700 border-slate-300">
              S = Sunday
            </span>
            <span className="px-2 py-0.5 rounded-md border bg-amber-50 text-amber-900 border-amber-200">
              H = Official Holiday
            </span>
            <span className="px-2 py-0.5 rounded-md border bg-white text-slate-500 border-slate-200">
              NM = Not Marked
            </span>
          </div>
          {canEdit && (
            <span className="text-[#0b5fff] font-bold">
              Tip: Click any working-day cell to toggle Present (P) / Absent (A)
            </span>
          )}
        </div>
      </div>

      {/* Sunday & Holiday Calendar Configuration Toolbar (Admin & Principal Only) */}
      {canConfigureHolidays && (
        <div className="bg-white rounded-2xl border border-[#dbe8fb] shadow-xs p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-[#081226] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Sunday &amp; School Holiday Calendar Rules</span>
              </h3>
              <p className="text-[11px] text-[#737686]">
                Sundays and official holidays never count as absent days unless explicitly marked as a school working day.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-3 flex flex-col bg-[#edf4ff] px-3 py-1.5 rounded-xl border border-[#c8dcf8]">
              <label className="text-[10px] font-bold uppercase text-[#737686]">Calendar Date</label>
              <input
                type="date"
                value={holidayDate}
                onChange={e => setHolidayDate(e.target.value || todayDateStr)}
                className="bg-transparent text-xs font-bold text-[#081226] outline-none"
              />
            </div>

            <div className="sm:col-span-4 flex flex-col bg-[#edf4ff] px-3 py-1.5 rounded-xl border border-[#c8dcf8]">
              <label className="text-[10px] font-bold uppercase text-[#737686]">Holiday Title (Optional)</label>
              <input
                type="text"
                value={holidayTitle}
                onChange={e => setHolidayTitle(e.target.value)}
                placeholder="e.g. Founders Day / Festival"
                className="bg-transparent text-xs font-semibold text-[#081226] placeholder:text-[#737686]/70 outline-none"
              />
            </div>

            <div className="sm:col-span-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddHoliday}
                className="min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap active:scale-95 transition-all"
              >
                Mark Holiday (H)
              </button>
              <button
                type="button"
                onClick={handleMarkWorkingDay}
                className="min-h-[40px] px-3 rounded-xl bg-[#007d55] hover:bg-[#006644] text-white text-xs font-bold whitespace-nowrap active:scale-95 transition-all"
              >
                Mark Working Day
              </button>
              <button
                type="button"
                onClick={() => handleResetDateRule(holidayDate)}
                className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold whitespace-nowrap active:scale-95 transition-all"
              >
                Reset Date
              </button>
            </div>
          </div>

          {monthHolidays.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-[#737686]">Active {register.monthLabel} Rules:</span>
              {monthHolidays.map(h => (
                <span
                  key={h.dateStr}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    h.isWorkingOverride
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border-amber-200'
                  }`}
                >
                  <span>
                    {h.dayNumber} {h.shortDayName}:{' '}
                    {h.isWorkingOverride ? 'Configured Working Day' : h.holidayTitle || 'Official Holiday'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleResetDateRule(h.dateStr)}
                    className="hover:opacity-70"
                    title="Reset rule for this date"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Horizontal Scrollable Class-Wise Monthly Attendance Register Matrix */}
      <div className="bg-white rounded-2xl border border-[#dbe8fb] shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#dbe8fb] flex flex-wrap items-center justify-between gap-2 bg-[#fafbff]">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#0b5fff]" />
            <h3 className="text-sm font-extrabold text-[#081226]">
              {classLabel} — {register.monthLabel} Register
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#737686]">
            Showing {register.rows.length} student{register.rows.length === 1 ? '' : 's'} across {register.daysInMonth} calendar days
          </span>
        </div>

        <div className="responsive-table-container overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#edf4ff] border-b border-[#c8dcf8] text-[#434655]">
                <th className="sticky left-0 z-20 bg-[#edf4ff] px-2.5 py-2.5 text-left font-bold border-r border-[#c8dcf8] w-[58px] min-w-[58px]">
                  Roll
                </th>
                <th className="sticky left-[58px] z-20 bg-[#edf4ff] px-3 py-2.5 text-left font-bold border-r border-[#c8dcf8] min-w-[165px]">
                  Student Name
                </th>
                {register.headers.map(h => (
                  <th
                    key={h.dateStr}
                    title={
                      h.isOfficialHoliday
                        ? `${h.dateStr} (${h.dayName}) — ${h.holidayTitle || 'Official Holiday'}`
                        : `${h.dateStr} (${h.dayName})`
                    }
                    className={`px-1 py-2 text-center font-bold border-r border-[#dbe8fb] min-w-[34px] tabular-nums ${
                      h.isOfficialHoliday
                        ? 'bg-amber-50 text-amber-900'
                        : h.isSunday && !h.isWorkingOverride
                        ? 'bg-slate-100 text-slate-700'
                        : ''
                    }`}
                  >
                    <div className="text-[11px] leading-tight">{h.dayNumber}</div>
                    <div className="text-[9px] font-semibold opacity-80 leading-tight">
                      {h.shortDayName.slice(0, 2)}
                    </div>
                  </th>
                ))}
                <th className="px-2.5 py-2.5 text-center font-bold text-emerald-800 bg-emerald-50/70 border-r border-[#dbe8fb] min-w-[52px]">
                  Present
                </th>
                <th className="px-2.5 py-2.5 text-center font-bold text-red-800 bg-red-50/70 border-r border-[#dbe8fb] min-w-[52px]">
                  Absent
                </th>
                <th className="px-2.5 py-2.5 text-center font-bold text-[#0b5fff] bg-[#eef2ff] min-w-[52px]">
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              {register.rows.map(row => (
                <tr
                  key={row.student.id}
                  className="border-b border-[#dbe8fb] hover:bg-[#fafbff] transition-colors"
                >
                  <td className="sticky left-0 z-10 bg-white px-2.5 py-2 font-mono font-bold text-[#081226] border-r border-[#dbe8fb] tabular-nums">
                    {row.rollNo}
                  </td>
                  <td className="sticky left-[58px] z-10 bg-white px-3 py-2 border-r border-[#dbe8fb]">
                    <button
                      type="button"
                      onClick={() => setDetailStudentId(row.student.id)}
                      className="text-left group w-full"
                      title={`View detailed attendance dates for ${row.student.name}`}
                    >
                      <span className="font-bold text-[#0b5fff] group-hover:underline block truncate max-w-[155px]">
                        {row.student.name}
                      </span>
                      <span className="text-[10px] text-[#737686] block truncate max-w-[155px]">
                        {row.student.classSec}
                      </span>
                    </button>
                  </td>
                  {register.headers.map(h => {
                    const code = row.dayCodes[h.dateStr] || 'NM';
                    const isOffDay = code === 'S' || code === 'H';
                    return (
                      <td key={h.dateStr} className="p-0.5 text-center border-r border-[#dbe8fb]">
                        {canEdit && !isOffDay ? (
                          <button
                            type="button"
                            onClick={() => handleCellClick(row, h)}
                            title={`${row.student.name} • ${h.dateStr} (${h.dayName}): ${code} — Click to toggle P/A`}
                            className={`w-7 h-7 rounded-md border text-[10px] font-extrabold tabular-nums transition-colors ${CODE_CELL_STYLE[code]}`}
                          >
                            {code}
                          </button>
                        ) : (
                          <span
                            title={
                              h.isOfficialHoliday
                                ? `${h.dateStr} — ${h.holidayTitle || 'Official Holiday'}`
                                : `${row.student.name} • ${h.dateStr}: ${code}`
                            }
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-md border text-[10px] font-extrabold tabular-nums ${CODE_CELL_STYLE[code]}`}
                          >
                            {code}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2.5 py-2 text-center font-extrabold text-emerald-700 bg-emerald-50/40 border-r border-[#dbe8fb] tabular-nums">
                    {row.summary.totalPresentDays}
                  </td>
                  <td className="px-2.5 py-2 text-center font-extrabold text-red-700 bg-red-50/40 border-r border-[#dbe8fb] tabular-nums">
                    {row.summary.totalAbsentDays}
                  </td>
                  <td className="px-2.5 py-2 text-center font-extrabold text-[#081226] bg-[#f8f9ff] tabular-nums">
                    {row.summary.attendancePercentage}%
                  </td>
                </tr>
              ))}
              {register.rows.length === 0 && (
                <tr>
                  <td
                    colSpan={register.headers.length + 5}
                    className="px-4 py-10 text-center text-xs text-[#737686]"
                  >
                    No students found for {classLabel}. Adjust Class, Section, or Search filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Date-Wise Absent Student List Section */}
      <div className="bg-white rounded-2xl border border-[#dbe8fb] shadow-xs p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#081226] flex items-center gap-2">
              <UserX className="w-4 h-4 text-[#ba1a1a] shrink-0" />
              <span>Date-Wise Absent Student List</span>
            </h3>
            <p className="text-xs text-[#737686] mt-0.5">
              Inspect attendance totals and every student marked absent on a specific date for {classLabel}.
            </p>
          </div>

          <div className="flex flex-col bg-[#edf4ff] px-3 py-1.5 rounded-xl border border-[#c8dcf8] shrink-0">
            <label className="text-[10px] font-bold uppercase text-[#737686]">Select Specific Date</label>
            <input
              type="date"
              value={absentDate}
              onChange={e => setAbsentDate(e.target.value || todayDateStr)}
              className="bg-transparent text-xs font-bold text-[#081226] outline-none"
            />
          </div>
        </div>

        {/* Date Headline + Holiday Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#fafbff] border border-[#dbe8fb]">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#081226]">
            <Calendar className="w-4 h-4 text-[#0b5fff] shrink-0" />
            <span>
              Date: {dateWiseSnapshot.formattedDate} ({dateWiseSnapshot.dayName})
            </span>
            <span className="text-[#737686]">·</span>
            <span className="text-[#0b5fff]">Class: {classLabel}</span>
          </div>
          {dateWiseSnapshot.header?.isOfficialHoliday && (
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold">
              Official Holiday: {dateWiseSnapshot.header.holidayTitle || 'Holiday'}
            </span>
          )}
          {dateWiseSnapshot.header?.isSunday && !dateWiseSnapshot.header?.isWorkingOverride && (
            <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold">
              Sunday (Weekly Holiday)
            </span>
          )}
        </div>

        {/* Date-Wise KPI Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-[#f8f9ff] border border-[#dbe8fb] rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-[#737686] block">Total Students</span>
            <span className="text-lg font-extrabold text-[#081226] tabular-nums">
              {dateWiseSnapshot.totalStudents}
            </span>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-emerald-800 block">Present Students</span>
            <span className="text-lg font-extrabold text-emerald-800 tabular-nums">
              {dateWiseSnapshot.presentCount}
            </span>
          </div>
          <div className="bg-red-50/70 border border-red-200 rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-red-800 block">Absent Students</span>
            <span className="text-lg font-extrabold text-red-800 tabular-nums">
              {dateWiseSnapshot.absentCount}
            </span>
          </div>
          <div className="bg-[#eef2ff] border border-[#c4d1ff] rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-[#0b5fff] block">Attendance %</span>
            <span className="text-lg font-extrabold text-[#0b5fff] tabular-nums">
              {dateWiseSnapshot.attendancePct}%
            </span>
          </div>
        </div>

        {/* Absent Students List for Selected Date */}
        {dateWiseSnapshot.absentRows.length > 0 ? (
          <div className="divide-y divide-[#dbe8fb] border border-[#dbe8fb] rounded-xl overflow-hidden">
            {dateWiseSnapshot.absentRows.map(row => (
              <div
                key={row.student.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white hover:bg-[#fffafa]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-1 rounded-lg bg-red-50 text-red-800 border border-red-200 font-mono text-xs font-bold tabular-nums shrink-0">
                    Roll No. {row.rollNo}
                  </span>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        const [y, m] = absentDate.split('-');
                        if (y && m) {
                          setSelectedYear(y);
                          setSelectedMonthNum(m);
                        }
                        setDetailStudentId(row.student.id);
                      }}
                      className="font-bold text-xs sm:text-sm text-[#0b5fff] hover:underline truncate block text-left"
                    >
                      {row.student.name}
                    </button>
                    <span className="text-[11px] text-[#737686] block truncate">
                      {row.student.classSec} · Parent: {row.student.parentName} ({row.student.parentPhone})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const [y, m] = absentDate.split('-');
                      if (y && m) {
                        setSelectedYear(y);
                        setSelectedMonthNum(m);
                      }
                      setDetailStudentId(row.student.id);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] text-[11px] font-bold"
                  >
                    Monthly Details
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStudentAttendance(
                          row.student.id,
                          'P',
                          absentDate,
                          'Updated from Date-Wise Absent List'
                        )
                      }
                      className="h-8 px-2.5 rounded-lg bg-[#007d55] hover:bg-[#006644] text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Mark Present</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#c8dcf8] bg-[#fafbff] px-4 py-6 text-center text-xs text-[#737686]">
            {dateWiseSnapshot.totalStudents === 0
              ? 'No students match the current class/section filter.'
              : dateWiseSnapshot.notMarkedCount === dateWiseSnapshot.totalStudents &&
                !dateWiseSnapshot.header?.isSunday &&
                !dateWiseSnapshot.header?.isOfficialHoliday
              ? `No attendance has been marked yet for ${dateWiseSnapshot.formattedDate}.`
              : `No students are marked absent on ${dateWiseSnapshot.formattedDate} for ${classLabel}.`}
          </div>
        )}
      </div>

      {/* Individual Student Attendance Details Modal */}
      {selectedDetailRow && (
        <div
          className="fixed inset-0 z-50 bg-[#0f172a]/55 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setDetailStudentId(null)}
        >
          <div
            className="bg-white w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl border border-[#dbe8fb] flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#dbe8fb] bg-[#fafbff] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-[#081226] truncate">
                  {selectedDetailRow.student.name}
                </h3>
                <p className="text-xs text-[#737686] mt-0.5">
                  Roll No: <strong className="font-mono text-[#081226]">{selectedDetailRow.rollNo}</strong> · Class &amp; Section:{' '}
                  <strong className="text-[#081226]">{selectedDetailRow.student.classSec}</strong> ·{' '}
                  <strong className="text-[#0b5fff]">{register.monthLabel}</strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const file = exportIndividual30DayExcel({
                      personType: 'student',
                      personName: selectedDetailRow.student.name,
                      personCode: selectedDetailRow.rollNo,
                      subtitle: selectedDetailRow.student.classSec,
                      summary: selectedDetailRow.summary,
                      institution,
                    });
                    showToast(`Downloaded ${file}`);
                  }}
                  className="h-9 px-2.5 rounded-xl bg-white border border-[#c8dcf8] hover:bg-[#edf4ff] text-xs font-bold flex items-center gap-1 text-[#081226]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#007d55]" />
                  <span className="hidden sm:inline">Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const file = exportIndividual30DayPDF({
                      personType: 'student',
                      personName: selectedDetailRow.student.name,
                      personCode: selectedDetailRow.rollNo,
                      subtitle: selectedDetailRow.student.classSec,
                      summary: selectedDetailRow.summary,
                      institution,
                    });
                    showToast(`Downloaded ${file}`);
                  }}
                  className="h-9 px-2.5 rounded-xl bg-[#0b5fff] hover:bg-[#081b44] text-white text-xs font-bold flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailStudentId(null)}
                  aria-label="Close student attendance details"
                  className="w-9 h-9 rounded-xl bg-[#edf4ff] hover:bg-[#dbe8fb] flex items-center justify-center text-[#434655]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                <div className="bg-[#f8f9ff] border border-[#dbe8fb] rounded-xl p-2.5">
                  <span className="text-[10px] font-semibold text-[#737686] block">Working Days</span>
                  <span className="text-base font-extrabold text-[#081226] tabular-nums">
                    {selectedDetailRow.summary.totalWorkingDays}
                  </span>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-semibold text-emerald-800 block">Present Days</span>
                  <span className="text-base font-extrabold text-emerald-800 tabular-nums">
                    {selectedDetailRow.summary.totalPresentDays}
                  </span>
                </div>
                <div className="bg-red-50 border border-red-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-semibold text-red-800 block">Absent Days</span>
                  <span className="text-base font-extrabold text-red-800 tabular-nums">
                    {selectedDetailRow.summary.totalAbsentDays}
                  </span>
                </div>
                <div className="bg-slate-100 border border-slate-300 rounded-xl p-2.5">
                  <span className="text-[10px] font-semibold text-slate-700 block">Sundays</span>
                  <span className="text-base font-extrabold text-slate-700 tabular-nums">
                    {selectedDetailRow.summary.totalSundays}
                  </span>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-semibold text-amber-900 block">Holidays</span>
                  <span className="text-base font-extrabold text-amber-900 tabular-nums">
                    {selectedDetailRow.summary.totalHolidays}
                  </span>
                </div>
                <div className="bg-[#eef2ff] border border-[#c4d1ff] rounded-xl p-2.5">
                  <span className="text-[10px] font-semibold text-[#0b5fff] block">Attendance %</span>
                  <span className="text-base font-extrabold text-[#0b5fff] tabular-nums">
                    {selectedDetailRow.summary.attendancePercentage}%
                  </span>
                </div>
              </div>

              {/* Present Dates / Absent Dates / Sundays & Holidays */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-emerald-900">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Present Dates ({selectedDetailRow.presentDates.length})</span>
                    </span>
                  </div>
                  {selectedDetailRow.presentDates.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDetailRow.presentDates.map(d => (
                        <span
                          key={d.dateStr}
                          className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-800 text-[11px] font-bold tabular-nums"
                        >
                          {formatShortDateChip(d.dateStr, d.shortDayName)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#737686]">No present dates recorded for this month.</p>
                  )}
                </div>

                <div className="border border-red-200 bg-red-50/40 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-red-900">
                    <span className="flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 text-red-600" />
                      <span>Absent Dates ({selectedDetailRow.absentDates.length})</span>
                    </span>
                  </div>
                  {selectedDetailRow.absentDates.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDetailRow.absentDates.map(d => (
                        <span
                          key={d.dateStr}
                          className="px-2 py-0.5 rounded-md bg-white border border-red-200 text-red-800 text-[11px] font-bold tabular-nums"
                        >
                          {formatShortDateChip(d.dateStr, d.shortDayName)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#737686]">Zero absences recorded for this month.</p>
                  )}
                </div>
              </div>

              {(selectedDetailRow.sundayDates.length > 0 || selectedDetailRow.holidayDates.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="border border-slate-200 bg-slate-50/70 rounded-xl p-3 space-y-1.5">
                    <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Sun className="w-4 h-4 text-amber-600" />
                      <span>Sundays ({selectedDetailRow.sundayDates.length})</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDetailRow.sundayDates.map(s => (
                        <span
                          key={s.dateStr}
                          className="px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold tabular-nums"
                        >
                          {formatShortDateChip(s.dateStr, 'Sun')}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="border border-amber-200 bg-amber-50/40 rounded-xl p-3 space-y-1.5">
                    <span className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>Official Holidays ({selectedDetailRow.holidayDates.length})</span>
                    </span>
                    {selectedDetailRow.holidayDates.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedDetailRow.holidayDates.map(h => (
                          <span
                            key={h.dateStr}
                            className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-amber-900 text-[11px] font-semibold"
                          >
                            {h.dayNumber} {register.monthLabel.split(' ')[0]} — {h.title}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#737686]">No official holidays in this month.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Full Date-Wise History Table */}
              <div className="border border-[#dbe8fb] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#edf4ff] border-b border-[#c8dcf8] text-[#434655]">
                        <th className="px-3 py-2 text-left font-bold">Date</th>
                        <th className="px-3 py-2 text-left font-bold">Day</th>
                        <th className="px-3 py-2 text-left font-bold">Attendance Status</th>
                        <th className="px-3 py-2 text-left font-bold">Remarks / Recorded By</th>
                        {canEdit && <th className="px-3 py-2 text-right font-bold">Quick Mark</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedDetailRow.summary.rows.map(r => (
                        <tr key={r.dateStr} className="border-b border-[#dbe8fb] last:border-b-0">
                          <td className="px-3 py-2 font-mono font-bold text-[#081226] tabular-nums">
                            {r.dayNumber} ({r.dateStr})
                          </td>
                          <td className="px-3 py-2 font-semibold text-[#434655]">{r.dayName}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                                r.status === 'Present'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : r.status === 'Absent'
                                  ? 'bg-red-50 text-red-800 border-red-200'
                                  : r.status === 'Sunday'
                                  ? 'bg-slate-100 text-slate-700 border-slate-300'
                                  : r.status === 'Holiday'
                                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                                  : r.status === 'Leave'
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  : r.status === 'Half-Day'
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : 'bg-slate-50 text-slate-500 border-slate-200'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[#737686]">
                            {r.holidayTitle || r.updatedBy || '—'}
                          </td>
                          {canEdit && (
                            <td className="px-3 py-2 text-right">
                              {r.status !== 'Sunday' && r.status !== 'Holiday' ? (
                                <div className="inline-flex items-center gap-1">
                                  {(['P', 'A', 'L', 'HD'] as const).map(code => (
                                    <button
                                      key={code}
                                      type="button"
                                      onClick={() =>
                                        updateStudentAttendance(
                                          selectedDetailRow.student.id,
                                          code,
                                          r.dateStr,
                                          `Updated from Individual Details`
                                        )
                                      }
                                      className={`w-7 h-7 rounded-md text-[10px] font-bold border transition-colors ${
                                        r.rawCode === code
                                          ? code === 'P'
                                            ? 'bg-[#007d55] text-white border-[#007d55]'
                                            : code === 'A'
                                            ? 'bg-[#ba1a1a] text-white border-[#ba1a1a]'
                                            : 'bg-[#0b5fff] text-white border-[#0b5fff]'
                                          : 'bg-white text-[#434655] border-[#c8dcf8] hover:bg-[#edf4ff]'
                                      }`}
                                    >
                                      {code}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#737686]">Non-working</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
