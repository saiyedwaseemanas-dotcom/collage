import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  buildMonthlyAbsentAndSummaryData,
  exportAbsentRecordsExcel,
  exportAbsentRecordsPDF,
  getCurrentMonthValue,
  parseClassAndSection,
} from '../utils/attendanceUtils';
import {
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Search,
  Sparkles,
  Sun,
  UserCheck,
  UserX,
  Users,
  X,
  Briefcase,
} from 'lucide-react';

interface MonthlyAbsentDashboardPanelProps {
  mode?: 'full' | 'student-only' | 'teacher-only';
  lockedStudentId?: string;
  lockedTeacherId?: string;
  showSummarySection?: boolean;
  defaultMonth?: string;
}

export const MonthlyAbsentDashboardPanel: React.FC<MonthlyAbsentDashboardPanelProps> = ({
  mode = 'full',
  lockedStudentId,
  lockedTeacherId,
  showSummarySection = true,
  defaultMonth,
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
    updateStudentAttendance,
    recordFacultyAttendance,
    permissions,
    userRole,
    loggedInUser,
    showToast,
  } = useApp();

  const isReadOnlyPortal = permissions.readOnly; // Student or Parent
  const canViewTeachers = !isReadOnlyPortal && mode !== 'student-only';
  const canViewStudents = mode !== 'teacher-only';
  const canEditStudents = permissions.canManageAttendance && !isReadOnlyPortal;
  const canEditTeachers = permissions.canManageFaculty && !isReadOnlyPortal;
  const isTeacherSelfOnly = userRole === 'Teacher / Faculty' && !permissions.canManageFaculty;

  // Match logged-in student/parent child when read-only role has no explicit lockedStudentId prop
  const effectiveLockedStudentId = useMemo(() => {
    if (lockedStudentId) return lockedStudentId;
    if (!isReadOnlyPortal) return undefined;
    const q = (loggedInUser || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const found = students.find(
      s =>
        s.name.toLowerCase().includes(q) ||
        (s.parentEmail || '').toLowerCase() === q ||
        (digits && (s.parentPhone || '').replace(/\D/g, '').includes(digits)) ||
        s.rollNo.toLowerCase() === q
    );
    return found?.id || students[0]?.id;
  }, [lockedStudentId, isReadOnlyPortal, loggedInUser, students]);

  // Match logged-in teacher when Teacher role views their own Teacher Attendance/Absent report
  const effectiveLockedTeacherId = useMemo(() => {
    if (lockedTeacherId) return lockedTeacherId;
    if (!isTeacherSelfOnly) return undefined;
    const q = (loggedInUser || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const found = teachers.find(
      t =>
        t.email.toLowerCase() === q ||
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase() === q ||
        (digits && (t.phone || '').replace(/\D/g, '').includes(digits))
    );
    return found?.id || teachers[0]?.id;
  }, [lockedTeacherId, isTeacherSelfOnly, loggedInUser, teachers]);

  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth || getCurrentMonthValue);
  const [dateFilter, setDateFilter] = useState<string>('');
  const [studentNameQuery, setStudentNameQuery] = useState<string>('');
  const [teacherNameQuery, setTeacherNameQuery] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');

  const handleDateFilterChange = (val: string) => {
    setDateFilter(val);
    if (val && val.length >= 7) {
      setSelectedMonth(val.slice(0, 7));
    }
  };

  // Distinct Class names & Section codes derived from real roster + registered classes
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    classes.forEach(c => {
      const parsed = parseClassAndSection(c.name);
      if (parsed.className && parsed.className !== '—') set.add(parsed.className);
    });
    students.forEach(s => {
      const parsed = parseClassAndSection(s.classSec);
      if (parsed.className && parsed.className !== '—') set.add(parsed.className);
    });
    return Array.from(set);
  }, [classes, students]);

  const availableSections = useMemo(() => {
    const set = new Set<string>();
    classes.forEach(c => {
      if (c.section) set.add(c.section.toUpperCase());
      const parsed = parseClassAndSection(c.name);
      if (parsed.section && parsed.section !== '—') set.add(parsed.section);
    });
    students.forEach(s => {
      const parsed = parseClassAndSection(s.classSec);
      if (parsed.section && parsed.section !== '—') set.add(parsed.section);
    });
    return Array.from(set);
  }, [classes, students]);

  const computed = useMemo(
    () =>
      buildMonthlyAbsentAndSummaryData({
        monthValue: selectedMonth,
        students,
        teachers,
        studentAttendanceHistory,
        studentAttendanceAudit,
        studentAttendanceLogs,
        facultyAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
        todayDateStr,
        lockedStudentId: effectiveLockedStudentId,
        lockedTeacherId: effectiveLockedTeacherId,
      }),
    [
      selectedMonth,
      students,
      teachers,
      studentAttendanceHistory,
      studentAttendanceAudit,
      studentAttendanceLogs,
      facultyAttendanceLogs,
      calendarEvents,
      workingDayOverrides,
      todayDateStr,
      effectiveLockedStudentId,
      effectiveLockedTeacherId,
    ]
  );

  // Filtered Absent Students
  const filteredAbsentStudents = useMemo(() => {
    if (!canViewStudents) return [];
    const sq = studentNameQuery.trim().toLowerCase();
    return computed.absentStudents.filter(rec => {
      if (dateFilter && rec.absentDate !== dateFilter) return false;
      if (!effectiveLockedStudentId) {
        if (classFilter !== 'ALL' && rec.className.toLowerCase() !== classFilter.toLowerCase()) {
          return false;
        }
        if (sectionFilter !== 'ALL' && rec.section.toUpperCase() !== sectionFilter.toUpperCase()) {
          return false;
        }
        if (
          sq &&
          !rec.studentName.toLowerCase().includes(sq) &&
          !rec.rollNo.toLowerCase().includes(sq)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    canViewStudents,
    computed.absentStudents,
    dateFilter,
    effectiveLockedStudentId,
    classFilter,
    sectionFilter,
    studentNameQuery,
  ]);

  // Filtered Absent Teachers
  const filteredAbsentTeachers = useMemo(() => {
    if (!canViewTeachers) return [];
    const tq = teacherNameQuery.trim().toLowerCase();
    return computed.absentTeachers.filter(rec => {
      if (dateFilter && rec.absentDate !== dateFilter) return false;
      if (
        !effectiveLockedTeacherId &&
        tq &&
        !rec.teacherName.toLowerCase().includes(tq) &&
        !rec.teacherId.toLowerCase().includes(tq) &&
        !rec.department.toLowerCase().includes(tq)
      ) {
        return false;
      }
      return true;
    });
  }, [canViewTeachers, computed.absentTeachers, dateFilter, effectiveLockedTeacherId, teacherNameQuery]);

  // Summary numbers (respects specific date filter if active, otherwise monthly totals from real records)
  const displayStats = useMemo(() => {
    const ov = computed.overview;
    if (dateFilter) {
      return {
        presentStudents: computed.presentStudentsOnDate(dateFilter),
        absentStudents: computed.absentStudentsOnDate(dateFilter),
        presentTeachers: computed.presentTeachersOnDate(dateFilter),
        absentTeachers: computed.absentTeachersOnDate(dateFilter),
        isDateScoped: true,
      };
    }
    return {
      presentStudents: ov.presentStudentsCount,
      absentStudents: ov.absentStudentsCount,
      presentTeachers: ov.presentTeachersCount,
      absentTeachers: ov.absentTeachersCount,
      isDateScoped: false,
    };
  }, [computed, dateFilter]);

  const handleExportExcel = () => {
    const file = exportAbsentRecordsExcel({
      monthLabel: computed.overview.monthLabel,
      monthValue: computed.overview.monthValue,
      absentStudents: canViewStudents ? filteredAbsentStudents : undefined,
      absentTeachers: canViewTeachers ? filteredAbsentTeachers : undefined,
    });
    showToast(`Exported Excel: ${file}`);
  };

  const handleExportPDF = () => {
    const file = exportAbsentRecordsPDF({
      monthLabel: computed.overview.monthLabel,
      monthValue: computed.overview.monthValue,
      institution,
      absentStudents: canViewStudents ? filteredAbsentStudents : undefined,
      absentTeachers: canViewTeachers ? filteredAbsentTeachers : undefined,
    });
    showToast(`Exported PDF: ${file}`);
  };

  const ov = computed.overview;
  const hasActiveFilters = Boolean(
    dateFilter || studentNameQuery || teacherNameQuery || classFilter !== 'ALL' || sectionFilter !== 'ALL'
  );

  return (
    <div className="space-y-4 text-left">
      {/* Absent Records Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#0b5fff] shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">
              Absent Records Filter &amp; Monthly Overview ({ov.monthLabel})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setStudentNameQuery('');
                  setTeacherNameQuery('');
                  setClassFilter('ALL');
                  setSectionFilter('ALL');
                }}
                className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="min-h-[38px] px-3 rounded-xl bg-[#081b44] hover:bg-[#1e40af] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {/* Month Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#081b44]" />
              <span>Month</span>
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={e => {
                const next = e.target.value || getCurrentMonthValue();
                setSelectedMonth(next);
                if (dateFilter && !dateFilter.startsWith(next)) setDateFilter('');
              }}
              aria-label="Filter absent list by month"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
            />
          </div>

          {/* Date Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
              Specific Date
            </label>
            <input
              type="date"
              value={dateFilter}
              onChange={e => handleDateFilterChange(e.target.value)}
              aria-label="Filter absent list by exact date"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
            />
          </div>

          {/* Student Name Search (Hidden for locked Parent/Student views) */}
          {canViewStudents && !effectiveLockedStudentId && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                <Search className="w-3.5 h-3.5 text-[#081b44]" />
                <span>Student Name</span>
              </label>
              <input
                type="search"
                value={studentNameQuery}
                onChange={e => setStudentNameQuery(e.target.value)}
                placeholder="Search student or roll..."
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              />
            </div>
          )}

          {/* Class Filter (Hidden for locked Parent/Student views) */}
          {canViewStudents && !effectiveLockedStudentId && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                Class
              </label>
              <select
                value={classFilter}
                onChange={e => setClassFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#081b44]/25"
              >
                <option value="ALL">All Classes</option>
                {availableClasses.map(cls => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Section Filter (Hidden for locked Parent/Student views) */}
          {canViewStudents && !effectiveLockedStudentId && (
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
                {availableSections.map(sec => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Teacher Name Filter (Only shown to Admin & Principal) */}
          {canViewTeachers && !effectiveLockedTeacherId && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                <Search className="w-3.5 h-3.5 text-[#007d55]" />
                <span>Teacher Name</span>
              </label>
              <input
                type="search"
                value={teacherNameQuery}
                onChange={e => setTeacherNameQuery(e.target.value)}
                placeholder="Search teacher or ID..."
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#007d55]/25"
              />
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3: MONTHLY ATTENDANCE SUMMARY DASHBOARD CARDS */}
      {showSummarySection && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-900">
              Monthly Attendance Summary — {ov.monthLabel}
              {displayStats.isDateScoped ? ` (Date: ${dateFilter})` : ''}
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
            {canViewStudents && (
              <>
                <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800">
                    <span>{effectiveLockedStudentId ? 'Present Days' : 'Present Students'}</span>
                    <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-800">
                    {effectiveLockedStudentId ? ov.presentStudentDays : displayStats.presentStudents}
                  </div>
                  {!effectiveLockedStudentId && !displayStats.isDateScoped && (
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {ov.presentStudentDays} present marks
                    </span>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-red-200/80 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-red-800">
                    <span>{effectiveLockedStudentId ? 'Absent Days' : 'Absent Students'}</span>
                    <UserX className="w-4 h-4 text-red-600 shrink-0" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-red-800">
                    {effectiveLockedStudentId ? ov.absentStudentDays : displayStats.absentStudents}
                  </div>
                  {!effectiveLockedStudentId && !displayStats.isDateScoped && (
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {ov.absentStudentDays} absent marks
                    </span>
                  )}
                </div>
              </>
            )}

            {canViewTeachers && (
              <>
                <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800">
                    <span>{effectiveLockedTeacherId ? 'Your Present Days' : 'Present Teachers'}</span>
                    <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-800">
                    {effectiveLockedTeacherId ? ov.presentTeacherDays : displayStats.presentTeachers}
                  </div>
                  {!effectiveLockedTeacherId && !displayStats.isDateScoped && (
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {ov.presentTeacherDays} present marks
                    </span>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-rose-200/80 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-rose-800">
                    <span>{effectiveLockedTeacherId ? 'Your Absent Days' : 'Absent Teachers'}</span>
                    <UserX className="w-4 h-4 text-rose-600 shrink-0" />
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-rose-800">
                    {effectiveLockedTeacherId ? ov.absentTeacherDays : displayStats.absentTeachers}
                  </div>
                  {!effectiveLockedTeacherId && !displayStats.isDateScoped && (
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {ov.absentTeacherDays} absent marks
                    </span>
                  )}
                </div>
              </>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>Total Sundays</span>
                <Sun className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
                {ov.totalSundays}
              </div>
              <span className="text-[10px] text-slate-500">Calendar Sundays</span>
            </div>

            <div className="bg-white rounded-2xl border border-amber-200/80 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900">
                <span>Total Holidays</span>
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-900">
                {ov.totalHolidays}
              </div>
              <span className="text-[10px] text-slate-500">Official Holidays</span>
            </div>

            <div className="bg-white rounded-2xl border border-blue-200/80 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#081b44]">
                <span>Total Working Days</span>
                <Briefcase className="w-4 h-4 text-[#081b44] shrink-0" />
              </div>
              <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#081b44]">
                {ov.totalWorkingDays}
              </div>
              <span className="text-[10px] text-slate-500">Excluding off days</span>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 1: SEPARATE STUDENT ABSENT LIST */}
      {canViewStudents && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-red-50/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserX className="w-4 h-4 text-red-700 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Student Absent List ({ov.monthLabel})
                </h4>
                <p className="text-xs text-slate-500">
                  {effectiveLockedStudentId
                    ? 'Showing absent dates for your linked student profile only (view-only).'
                    : 'All students marked Absent in the selected month with total absent days.'}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold tabular-nums text-red-800 bg-red-100/80 px-2.5 py-1 rounded-lg">
              {filteredAbsentStudents.length} absent {filteredAbsentStudents.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="responsive-table-container">
            <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[680px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-3">Roll Number</th>
                  <th className="py-3 px-3">Class</th>
                  <th className="py-3 px-3">Section</th>
                  <th className="py-3 px-3">Absent Date</th>
                  <th className="py-3 px-3">Day Name</th>
                  <th className="py-3 px-3 text-right">Total Absent Days</th>
                  {canEditStudents && <th className="py-3 px-4 text-right">Update Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAbsentStudents.map(rec => (
                  <tr key={`${rec.studentId}-${rec.absentDate}`} className="hover:bg-red-50/20 transition-colors">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {rec.studentName}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#081b44] tabular-nums whitespace-nowrap">
                      #{rec.rollNo}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{rec.className}</td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium whitespace-nowrap">{rec.section}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-red-800 font-semibold whitespace-nowrap">
                      {rec.absentDate}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{rec.dayName}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-red-700 whitespace-nowrap">
                      {rec.totalAbsentDays} {rec.totalAbsentDays === 1 ? 'day' : 'days'}
                    </td>
                    {canEditStudents && (
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateStudentAttendance(rec.studentId, 'P', rec.absentDate)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold active:scale-95 transition-all"
                            title={`Mark ${rec.studentName} Present on ${rec.absentDate}`}
                          >
                            Mark Present
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStudentAttendance(rec.studentId, 'L', rec.absentDate)}
                            className="min-h-[32px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                            title={`Change ${rec.studentName} to Leave on ${rec.absentDate}`}
                          >
                            Leave
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}

                {filteredAbsentStudents.length === 0 && (
                  <tr>
                    <td colSpan={canEditStudents ? 8 : 7} className="py-8 px-4 text-center text-xs text-slate-500">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1.5" />
                      No absent student records found for {dateFilter || ov.monthLabel}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 2: SEPARATE TEACHER ABSENT LIST (Staff Roles Only; Self View-Only for Teachers) */}
      {canViewTeachers && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-amber-50/45 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserX className="w-4 h-4 text-amber-800 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Teacher Absent List ({ov.monthLabel})
                </h4>
                <p className="text-xs text-slate-500">
                  {isTeacherSelfOnly
                    ? 'Showing your own teacher absent records in view-only mode.'
                    : 'All teachers marked Absent in the selected month with total absent days.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!canEditTeachers && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-lg">
                  <Lock className="w-3 h-3" />
                  Read-Only
                </span>
              )}
              <span className="text-xs font-mono font-bold tabular-nums text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-lg">
                {filteredAbsentTeachers.length} absent {filteredAbsentTeachers.length === 1 ? 'record' : 'records'}
              </span>
            </div>
          </div>

          <div className="responsive-table-container">
            <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <th className="py-3 px-4">Teacher Name</th>
                  <th className="py-3 px-3">Teacher ID</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Absent Date</th>
                  <th className="py-3 px-3">Day Name</th>
                  <th className="py-3 px-3 text-right">Total Absent Days</th>
                  {canEditTeachers && <th className="py-3 px-4 text-right">Update Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAbsentTeachers.map(rec => (
                  <tr key={`${rec.teacherId}-${rec.absentDate}`} className="hover:bg-amber-50/25 transition-colors">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {rec.teacherName}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#081b44] whitespace-nowrap">
                      {rec.teacherId}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{rec.department}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-red-800 font-semibold whitespace-nowrap">
                      {rec.absentDate}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{rec.dayName}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-red-700 whitespace-nowrap">
                      {rec.totalAbsentDays} {rec.totalAbsentDays === 1 ? 'day' : 'days'}
                    </td>
                    {canEditTeachers && (
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              recordFacultyAttendance(
                                rec.teacherId,
                                'P',
                                `Corrected from Absent to Present for ${rec.absentDate}`,
                                true,
                                `${loggedInUser || userRole} (${userRole})`,
                                rec.absentDate
                              )
                            }
                            className="min-h-[32px] px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold active:scale-95 transition-all"
                            title={`Mark ${rec.teacherName} Present on ${rec.absentDate}`}
                          >
                            Mark Present
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              recordFacultyAttendance(
                                rec.teacherId,
                                'L',
                                `Changed to Leave for ${rec.absentDate}`,
                                true,
                                `${loggedInUser || userRole} (${userRole})`,
                                rec.absentDate
                              )
                            }
                            className="min-h-[32px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                            title={`Change ${rec.teacherName} to Leave on ${rec.absentDate}`}
                          >
                            Leave
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}

                {filteredAbsentTeachers.length === 0 && (
                  <tr>
                    <td colSpan={canEditTeachers ? 7 : 6} className="py-8 px-4 text-center text-xs text-slate-500">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1.5" />
                      No absent teacher records found for {dateFilter || ov.monthLabel}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
