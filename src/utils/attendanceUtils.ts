import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { downloadPdfFile } from './downloadHelper';
import {
  AttendanceAuditMeta,
  AttendanceStatus,
  CalendarEvent,
  FacultyAttendanceLog,
  InstitutionProfile,
  Student,
  StudentAttendanceAuditMap,
  StudentAttendanceHistoryMap,
  StudentAttendanceLog,
  Teacher,
  WorkingDayOverridesMap,
} from '../types';
import { getLocalTodayDateStr, parseLocalDateStr } from './dateUtils';

export type DetailedDayStatus =
  | 'Present'
  | 'Absent'
  | 'Leave'
  | 'Half-Day'
  | 'On Duty'
  | 'Sunday'
  | 'Holiday'
  | 'Not Marked';

export interface DailyAttendanceRow {
  dayNumber: number;
  dateStr: string;
  dayName: string;
  shortDayName: string;
  isSunday: boolean;
  isOfficialHoliday: boolean;
  isWorkingOverride: boolean;
  holidayTitle?: string;
  rawCode?: AttendanceStatus | 'OD';
  status: DetailedDayStatus;
  updatedBy?: string;
  updatedByRole?: string;
  updatedAt?: string;
  note?: string;
}

export interface MonthlyAttendanceSummary {
  monthValue: string;
  year: number;
  monthIndex: number; // 1-12
  monthLabel: string;
  daysInMonth: number;
  totalWorkingDays: number;
  totalPresentDays: number;
  totalAbsentDays: number;
  totalLeaveDays: number;
  totalHalfDays: number;
  totalOnDutyDays: number;
  totalNotMarkedDays: number;
  totalSundays: number;
  totalHolidays: number;
  totalSundaysAndHolidays: number;
  markedDays: number;
  attendancePercentage: number;
  rows: DailyAttendanceRow[];
}

export function getCurrentMonthValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthYearLabel(monthValue: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  if (!match) return monthValue;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function getHolidayMapForMonth(
  calendarEvents: CalendarEvent[],
  monthPrefix: string
): Map<string, CalendarEvent> {
  const map = new Map<string, CalendarEvent>();
  calendarEvents.forEach(ev => {
    if (ev.date.startsWith(monthPrefix) && (ev.type === 'holiday' || ev.type === 'sunday')) {
      if (!map.has(ev.date)) {
        map.set(ev.date, ev);
      }
    }
  });
  return map;
}

function mapRawStudentStatus(code?: AttendanceStatus): DetailedDayStatus {
  if (code === 'P') return 'Present';
  if (code === 'A') return 'Absent';
  if (code === 'L') return 'Leave';
  if (code === 'HD') return 'Half-Day';
  return 'Not Marked';
}

function mapRawTeacherStatus(code?: 'P' | 'A' | 'L' | 'HD' | 'OD'): DetailedDayStatus {
  if (code === 'P') return 'Present';
  if (code === 'A') return 'Absent';
  if (code === 'L') return 'Leave';
  if (code === 'HD') return 'Half-Day';
  if (code === 'OD') return 'On Duty';
  return 'Not Marked';
}

function finalizeSummary(
  monthValue: string,
  year: number,
  monthIndex: number,
  rows: DailyAttendanceRow[],
  calculationMode: 'student' | 'teacher' = 'teacher'
): MonthlyAttendanceSummary {
  let totalWorkingDays = 0;
  let totalPresentDays = 0;
  let totalAbsentDays = 0;
  let totalLeaveDays = 0;
  let totalHalfDays = 0;
  let totalOnDutyDays = 0;
  let totalNotMarkedDays = 0;
  let totalSundays = 0;
  let totalHolidays = 0;

  rows.forEach(r => {
    if (r.status === 'Sunday') {
      totalSundays += 1;
      return;
    }
    if (r.status === 'Holiday') {
      totalHolidays += 1;
      return;
    }

    totalWorkingDays += 1;
    if (r.status === 'Present') totalPresentDays += 1;
    else if (r.status === 'On Duty') totalOnDutyDays += 1;
    else if (r.status === 'Half-Day') totalHalfDays += 1;
    else if (r.status === 'Leave') totalLeaveDays += 1;
    else if (r.status === 'Absent') totalAbsentDays += 1;
    else totalNotMarkedDays += 1;
  });

  const effectivePresent = totalPresentDays + totalOnDutyDays + totalHalfDays * 0.5;
  const markedDays = totalPresentDays + totalOnDutyDays + totalHalfDays + totalLeaveDays + totalAbsentDays;
  const attendancePercentage =
    calculationMode === 'student'
      ? totalWorkingDays > 0
        ? parseFloat(((effectivePresent / totalWorkingDays) * 100).toFixed(1))
        : 0
      : markedDays > 0
      ? parseFloat(((effectivePresent / markedDays) * 100).toFixed(1))
      : 0;

  return {
    monthValue,
    year,
    monthIndex,
    monthLabel: formatMonthYearLabel(monthValue),
    daysInMonth: rows.length,
    totalWorkingDays,
    totalPresentDays,
    totalAbsentDays,
    totalLeaveDays,
    totalHalfDays,
    totalOnDutyDays,
    totalNotMarkedDays,
    totalSundays,
    totalHolidays,
    totalSundaysAndHolidays: totalSundays + totalHolidays,
    markedDays,
    attendancePercentage,
    rows,
  };
}

export function buildStudentMonthlyReport(params: {
  student: Student;
  monthValue: string;
  studentAttendanceHistory: StudentAttendanceHistoryMap;
  studentAttendanceAudit?: StudentAttendanceAuditMap;
  studentAttendanceLogs?: StudentAttendanceLog[];
  calendarEvents: CalendarEvent[];
  workingDayOverrides?: WorkingDayOverridesMap;
  todayDateStr?: string;
}): MonthlyAttendanceSummary {
  const {
    student,
    monthValue,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs = [],
    calendarEvents,
    workingDayOverrides = {},
    todayDateStr = getLocalTodayDateStr(),
  } = params;

  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIndex = match ? Number(match[2]) : now.getMonth() + 1;
  const normalizedMonth = `${year}-${String(monthIndex).padStart(2, '0')}`;
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const holidayMap = getHolidayMapForMonth(calendarEvents, normalizedMonth);

  const logByDate = new Map<string, StudentAttendanceLog>();
  [...studentAttendanceLogs]
    .reverse()
    .filter(l => l.studentId === student.id && l.date.startsWith(normalizedMonth))
    .forEach(l => {
      logByDate.set(l.date, l);
    });

  const rows: DailyAttendanceRow[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${normalizedMonth}-${String(day).padStart(2, '0')}`;
    const d = parseLocalDateStr(dateStr);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
    const shortDayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const isSunday = d.getDay() === 0;
    const holidayEvent = holidayMap.get(dateStr);
    const override = workingDayOverrides[dateStr];
    const isWorkingOverride = override === 'working';
    const isForcedHoliday = override === 'holiday';

    const studentHistStatus = student.monthlyAttendanceHistory?.[dateStr]?.status;
    const normalizedStudentHist: AttendanceStatus | undefined =
      studentHistStatus === 'P' ||
      studentHistStatus === 'A' ||
      studentHistStatus === 'L' ||
      studentHistStatus === 'HD'
        ? studentHistStatus
        : undefined;
    const logEntry = logByDate.get(dateStr);
    const logCode: AttendanceStatus | undefined =
      logEntry?.rawCode === 'P' ||
      logEntry?.rawCode === 'A' ||
      logEntry?.rawCode === 'L' ||
      logEntry?.rawCode === 'HD'
        ? logEntry.rawCode
        : undefined;

    const recordedStatus =
      studentAttendanceHistory[dateStr]?.[student.id] ??
      normalizedStudentHist ??
      logCode ??
      (dateStr === todayDateStr ? student.todayStatus : undefined);
    const audit: AttendanceAuditMeta | undefined = studentAttendanceAudit?.[dateStr]?.[student.id];
    const metaFromStudent = student.monthlyAttendanceHistory?.[dateStr];

    let status: DetailedDayStatus;
    if (isForcedHoliday && !isWorkingOverride) {
      status = 'Holiday';
    } else if (isSunday && !isWorkingOverride) {
      status = 'Sunday';
    } else if (holidayEvent && !isWorkingOverride) {
      status = 'Holiday';
    } else {
      status = mapRawStudentStatus(recordedStatus);
    }

    rows.push({
      dayNumber: day,
      dateStr,
      dayName,
      shortDayName,
      isSunday,
      isOfficialHoliday: Boolean(holidayEvent) || isForcedHoliday,
      isWorkingOverride,
      holidayTitle: holidayEvent?.title || (isForcedHoliday ? 'Official Holiday' : undefined),
      rawCode: recordedStatus,
      status,
      updatedBy: audit?.updatedBy || metaFromStudent?.updatedBy || logEntry?.recordedBy,
      updatedByRole: audit?.updatedByRole || metaFromStudent?.updatedByRole || logEntry?.recordedByRole,
      updatedAt: audit?.updatedAt || metaFromStudent?.timestamp || logEntry?.timestamp,
      note: audit?.note || metaFromStudent?.note || logEntry?.note,
    });
  }

  return finalizeSummary(normalizedMonth, year, monthIndex, rows, 'student');
}

export function buildStudentDailyDatabaseRecords(params: {
  student: Student;
  monthValue: string;
  studentAttendanceHistory: StudentAttendanceHistoryMap;
  studentAttendanceAudit?: StudentAttendanceAuditMap;
  studentAttendanceLogs?: StudentAttendanceLog[];
  calendarEvents: CalendarEvent[];
  workingDayOverrides?: WorkingDayOverridesMap;
  todayDateStr?: string;
  academicYear?: string;
}): StudentAttendanceLog[] {
  const {
    student,
    monthValue,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    todayDateStr,
    academicYear,
  } = params;

  const summary = buildStudentMonthlyReport({
    student,
    monthValue,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    todayDateStr,
  });

  const parsed = parseClassAndSection(student.classSec);

  return summary.rows.map(r => {
    const rawCode: StudentAttendanceLog['rawCode'] =
      r.status === 'Sunday'
        ? 'S'
        : r.status === 'Holiday'
        ? 'H'
        : r.rawCode === 'OD'
        ? 'P'
        : r.rawCode || 'NM';

    return {
      id: `slog-${student.id}-${r.dateStr}`,
      studentId: student.id,
      studentName: student.name,
      rollNo: student.rollNo,
      className: parsed.className,
      section: parsed.section,
      classSec: student.classSec,
      month: summary.monthIndex,
      year: summary.year,
      date: r.dateStr,
      dayNumber: r.dayNumber,
      dayName: r.dayName,
      rawCode,
      status: r.status === 'On Duty' ? 'Present' : r.status,
      recordedBy: r.updatedBy,
      recordedByRole: r.updatedByRole as StudentAttendanceLog['recordedByRole'],
      note: r.holidayTitle || r.note,
      academicYear,
      timestamp: r.updatedAt || '',
    };
  });
}

export function buildTeacherMonthlyReport(params: {
  teacher: Teacher;
  monthValue: string;
  facultyAttendanceLogs: FacultyAttendanceLog[];
  calendarEvents: CalendarEvent[];
  workingDayOverrides?: WorkingDayOverridesMap;
}): MonthlyAttendanceSummary {
  const {
    teacher,
    monthValue,
    facultyAttendanceLogs,
    calendarEvents,
    workingDayOverrides = {},
  } = params;

  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIndex = match ? Number(match[2]) : now.getMonth() + 1;
  const normalizedMonth = `${year}-${String(monthIndex).padStart(2, '0')}`;
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const holidayMap = getHolidayMapForMonth(calendarEvents, normalizedMonth);

  // Merge teacher.monthlyAttendanceHistory and audit logs (newest log wins per date, no duplicates)
  const recordByDate = new Map<
    string,
    { status: 'P' | 'A' | 'L' | 'HD' | 'OD'; updatedBy?: string; updatedAt?: string; note?: string }
  >();

  if (teacher.monthlyAttendanceHistory) {
    Object.entries(teacher.monthlyAttendanceHistory).forEach(([dateStr, rec]) => {
      if (dateStr.startsWith(normalizedMonth)) {
        recordByDate.set(dateStr, {
          status: rec.status,
          updatedBy: rec.authorizedBy,
          updatedAt: rec.timestamp,
          note: rec.note,
        });
      }
    });
  }

  [...facultyAttendanceLogs]
    .reverse()
    .filter(l => l.teacherId === teacher.id && l.date.startsWith(normalizedMonth))
    .forEach(l => {
      recordByDate.set(l.date, {
        status: l.status,
        updatedBy: l.principalName,
        updatedAt: l.timestamp,
        note: l.principalNote,
      });
    });

  const rows: DailyAttendanceRow[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${normalizedMonth}-${String(day).padStart(2, '0')}`;
    const d = parseLocalDateStr(dateStr);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
    const shortDayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const isSunday = d.getDay() === 0;
    const holidayEvent = holidayMap.get(dateStr);
    const override = workingDayOverrides[dateStr];
    const isWorkingOverride = override === 'working';
    const isForcedHoliday = override === 'holiday';
    const rec = recordByDate.get(dateStr);

    let status: DetailedDayStatus;
    if (isForcedHoliday && !isWorkingOverride) {
      status = 'Holiday';
    } else if (isSunday && !isWorkingOverride) {
      status = 'Sunday';
    } else if (holidayEvent && !isWorkingOverride) {
      status = 'Holiday';
    } else {
      status = mapRawTeacherStatus(rec?.status);
    }

    rows.push({
      dayNumber: day,
      dateStr,
      dayName,
      shortDayName,
      isSunday,
      isOfficialHoliday: Boolean(holidayEvent) || isForcedHoliday,
      isWorkingOverride,
      holidayTitle: holidayEvent?.title || (isForcedHoliday ? 'Official Holiday' : undefined),
      rawCode: rec?.status,
      status,
      updatedBy: rec?.updatedBy,
      updatedAt: rec?.updatedAt,
      note: rec?.note,
    });
  }

  return finalizeSummary(normalizedMonth, year, monthIndex, rows);
}

export function exportIndividual30DayPDF(params: {
  personType: 'student' | 'teacher';
  personName: string;
  personCode: string;
  subtitle: string;
  summary: MonthlyAttendanceSummary;
  institution: InstitutionProfile;
}) {
  const { personType, personName, personCode, subtitle, summary, institution } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`${institution.name} — ${personType === 'student' ? 'Student' : 'Teacher'} 30-Day Attendance Report`, 28, 28);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(`${personName} (${personCode})  |  ${subtitle}  |  ${summary.monthLabel}`, 28, 48);

  const kpiHead =
    personType === 'student'
      ? ['Calendar Days', 'Sundays', 'Holidays', 'Working Days', 'Present', 'Absent', 'Attendance %']
      : ['Working Days', 'Present', 'Absent', 'Sundays', 'Holidays', 'Attendance %'];
  const kpiBody =
    personType === 'student'
      ? [[summary.daysInMonth, summary.totalSundays, summary.totalHolidays, summary.totalWorkingDays, summary.totalPresentDays, summary.totalAbsentDays, `${summary.attendancePercentage}%`]]
      : [[summary.totalWorkingDays, summary.totalPresentDays + summary.totalOnDutyDays, summary.totalAbsentDays, summary.totalSundays, summary.totalHolidays, `${summary.attendancePercentage}%`]];

  autoTable(doc, {
    startY: 82,
    head: [kpiHead],
    body: kpiBody,
    headStyles: { fillColor: [30, 58, 138], fontSize: 8.5 },
    styles: { fontSize: 9, halign: 'center', cellPadding: 5 },
    margin: { left: 28, right: 28 },
  });

  const nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130) + 14;

  autoTable(doc, {
    startY: nextY,
    head: [['Date', 'Day', 'Attendance Status', 'Notes / Holiday', 'Updated By']],
    body: summary.rows.map(r => [
      `${r.dayNumber} (${r.dateStr})`,
      r.dayName,
      r.status,
      r.holidayTitle || r.note || '—',
      r.updatedBy ? `${r.updatedBy}${r.updatedAt ? ` (${r.updatedAt})` : ''}` : '—',
    ]),
    headStyles: { fillColor: [0, 74, 198], fontSize: 8.5 },
    styles: { fontSize: 7.8, cellPadding: 3.5 },
    margin: { left: 28, right: 28 },
  });

  const safeName = personName.replace(/[^a-z0-9]/gi, '_');
  const fileName = `${personType === 'student' ? 'Student' : 'Teacher'}_30Day_Attendance_${safeName}_${summary.monthValue}.pdf`;
  downloadPdfFile(doc, fileName);
  return fileName;
}

export function exportIndividual30DayExcel(params: {
  personType: 'student' | 'teacher';
  personName: string;
  personCode: string;
  subtitle: string;
  summary: MonthlyAttendanceSummary;
  institution: InstitutionProfile;
}) {
  const { personType, personName, personCode, subtitle, summary, institution } = params;
  const wb = XLSX.utils.book_new();

  const overview = [
    { Field: 'Institution', Value: institution.name },
    { Field: personType === 'student' ? 'Student Name' : 'Teacher Name', Value: personName },
    { Field: personType === 'student' ? 'Roll / Student ID' : 'Teacher ID', Value: personCode },
    { Field: personType === 'student' ? 'Class & Section' : 'Department & Designation', Value: subtitle },
    { Field: 'Month & Year', Value: summary.monthLabel },
    { Field: 'Total Calendar Days', Value: summary.daysInMonth },
    { Field: 'Total Sundays', Value: summary.totalSundays },
    { Field: 'Official Holidays', Value: summary.totalHolidays },
    { Field: 'Total Working Days', Value: summary.totalWorkingDays },
    { Field: 'Total Present Days', Value: summary.totalPresentDays + summary.totalOnDutyDays },
    { Field: 'Total Absent Days', Value: summary.totalAbsentDays },
    { Field: 'Attendance Percentage', Value: `${summary.attendancePercentage}%` },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overview), 'Summary');

  const daySheet = summary.rows.map(r => ({
    Day_No: r.dayNumber,
    ISO_Date: r.dateStr,
    Day_Name: r.dayName,
    Attendance_Status: r.status,
    Holiday_or_Note: r.holidayTitle || r.note || '',
    Modified_By: r.updatedBy || '',
    Modified_At: r.updatedAt || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(daySheet), 'Daily 30-Day Ledger');

  const safeName = personName.replace(/[^a-z0-9]/gi, '_');
  const fileName = `${personType === 'student' ? 'Student' : 'Teacher'}_30Day_Attendance_${safeName}_${summary.monthValue}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function parseClassAndSection(rawClassSec: string): { className: string; section: string } {
  const clean = (rawClassSec || '').trim();
  if (!clean) return { className: '—', section: '—' };

  const dashMatch = clean.match(/^(.*?)\s*[-–—]\s*([A-Za-z0-9\s]+)$/);
  if (dashMatch) {
    return { className: dashMatch[1].trim(), section: dashMatch[2].trim().toUpperCase() };
  }
  const parenMatch = clean.match(/^(.*?)\s*\(([A-Za-z0-9\s]+)\)$/);
  if (parenMatch) {
    return { className: parenMatch[1].trim(), section: parenMatch[2].trim().toUpperCase() };
  }
  const suffixMatch = clean.match(/^(.*?)\s+([A-D]|Science|Commerce|Arts)$/i);
  if (suffixMatch) {
    return { className: suffixMatch[1].trim(), section: suffixMatch[2].trim().toUpperCase() };
  }
  return { className: clean, section: '—' };
}

export interface AbsentStudentRecord {
  studentId: string;
  studentName: string;
  rollNo: string;
  classSec: string;
  className: string;
  section: string;
  absentDate: string;
  dayName: string;
  totalAbsentDays: number;
  note?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface AbsentTeacherRecord {
  teacherId: string;
  teacherName: string;
  department: string;
  designation: string;
  absentDate: string;
  dayName: string;
  totalAbsentDays: number;
  note?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface MonthlyOverviewStats {
  monthValue: string;
  monthLabel: string;
  totalWorkingDays: number;
  totalSundays: number;
  totalHolidays: number;
  presentStudentsCount: number;
  presentStudentDays: number;
  absentStudentsCount: number;
  absentStudentDays: number;
  presentTeachersCount: number;
  presentTeacherDays: number;
  absentTeachersCount: number;
  absentTeacherDays: number;
}

export interface MonthlyAbsentAndSummaryResult {
  overview: MonthlyOverviewStats;
  absentStudents: AbsentStudentRecord[];
  absentTeachers: AbsentTeacherRecord[];
  presentStudentsOnDate: (dateStr: string) => number;
  absentStudentsOnDate: (dateStr: string) => number;
  presentTeachersOnDate: (dateStr: string) => number;
  absentTeachersOnDate: (dateStr: string) => number;
}

export function buildMonthlyAbsentAndSummaryData(params: {
  monthValue: string;
  students: Student[];
  teachers: Teacher[];
  studentAttendanceHistory: StudentAttendanceHistoryMap;
  studentAttendanceAudit?: StudentAttendanceAuditMap;
  studentAttendanceLogs?: StudentAttendanceLog[];
  facultyAttendanceLogs: FacultyAttendanceLog[];
  calendarEvents: CalendarEvent[];
  workingDayOverrides?: WorkingDayOverridesMap;
  todayDateStr?: string;
  lockedStudentId?: string;
  lockedTeacherId?: string;
}): MonthlyAbsentAndSummaryResult {
  const {
    monthValue,
    students,
    teachers,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs = [],
    facultyAttendanceLogs,
    calendarEvents,
    workingDayOverrides = {},
    todayDateStr = getLocalTodayDateStr(),
    lockedStudentId,
    lockedTeacherId,
  } = params;

  const targetStudents = lockedStudentId
    ? students.filter(s => s.id === lockedStudentId)
    : students;
  const targetTeachers = lockedTeacherId
    ? teachers.filter(t => t.id === lockedTeacherId)
    : teachers;

  // Compute calendar totals (working days, Sundays, official holidays) directly from calendar
  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIndex = match ? Number(match[2]) : now.getMonth() + 1;
  const normalizedMonth = `${year}-${String(monthIndex).padStart(2, '0')}`;
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const holidayMap = getHolidayMapForMonth(calendarEvents, normalizedMonth);

  let totalWorkingDays = 0;
  let totalSundays = 0;
  let totalHolidays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${normalizedMonth}-${String(day).padStart(2, '0')}`;
    const d = parseLocalDateStr(dateStr);
    const isSunday = d.getDay() === 0;
    const holidayEvent = holidayMap.get(dateStr);
    const override = workingDayOverrides[dateStr];
    const isWorkingOverride = override === 'working';
    const isForcedHoliday = override === 'holiday';

    if (isForcedHoliday && !isWorkingOverride) totalHolidays += 1;
    else if (isSunday && !isWorkingOverride) totalSundays += 1;
    else if (holidayEvent && !isWorkingOverride) totalHolidays += 1;
    else totalWorkingDays += 1;
  }

  const absentStudents: AbsentStudentRecord[] = [];
  let presentStudentsCount = 0;
  let presentStudentDays = 0;
  let absentStudentsCount = 0;
  let absentStudentDays = 0;

  const studentReports = targetStudents.map(student => {
    const report = buildStudentMonthlyReport({
      student,
      monthValue: normalizedMonth,
      studentAttendanceHistory,
      studentAttendanceAudit,
      studentAttendanceLogs,
      calendarEvents,
      workingDayOverrides,
      todayDateStr,
    });
    return { student, report };
  });

  studentReports.forEach(({ student, report }) => {
    const parsed = parseClassAndSection(student.classSec);
    const presentCount = report.totalPresentDays + report.totalHalfDays;
    if (presentCount > 0) {
      presentStudentsCount += 1;
      presentStudentDays += presentCount;
    }
    if (report.totalAbsentDays > 0) {
      absentStudentsCount += 1;
      absentStudentDays += report.totalAbsentDays;
    }

    report.rows.forEach(row => {
      if (row.status === 'Absent') {
        absentStudents.push({
          studentId: student.id,
          studentName: student.name,
          rollNo: student.rollNo,
          classSec: student.classSec,
          className: parsed.className,
          section: parsed.section,
          absentDate: row.dateStr,
          dayName: row.dayName,
          totalAbsentDays: report.totalAbsentDays,
          note: row.note,
          updatedBy: row.updatedBy,
          updatedAt: row.updatedAt,
        });
      }
    });
  });

  absentStudents.sort((a, b) => {
    const dateDiff = b.absentDate.localeCompare(a.absentDate);
    if (dateDiff !== 0) return dateDiff;
    return a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true });
  });

  const absentTeachers: AbsentTeacherRecord[] = [];
  let presentTeachersCount = 0;
  let presentTeacherDays = 0;
  let absentTeachersCount = 0;
  let absentTeacherDays = 0;

  const teacherReports = targetTeachers.map(teacher => {
    const report = buildTeacherMonthlyReport({
      teacher,
      monthValue: normalizedMonth,
      facultyAttendanceLogs,
      calendarEvents,
      workingDayOverrides,
    });
    return { teacher, report };
  });

  teacherReports.forEach(({ teacher, report }) => {
    const presentCount = report.totalPresentDays + report.totalOnDutyDays + report.totalHalfDays;
    if (presentCount > 0) {
      presentTeachersCount += 1;
      presentTeacherDays += presentCount;
    }
    if (report.totalAbsentDays > 0) {
      absentTeachersCount += 1;
      absentTeacherDays += report.totalAbsentDays;
    }

    report.rows.forEach(row => {
      if (row.status === 'Absent') {
        absentTeachers.push({
          teacherId: teacher.id,
          teacherName: teacher.name,
          department: teacher.department || teacher.subject,
          designation: teacher.designation,
          absentDate: row.dateStr,
          dayName: row.dayName,
          totalAbsentDays: report.totalAbsentDays,
          note: row.note,
          updatedBy: row.updatedBy,
          updatedAt: row.updatedAt,
        });
      }
    });
  });

  absentTeachers.sort((a, b) => {
    const dateDiff = b.absentDate.localeCompare(a.absentDate);
    if (dateDiff !== 0) return dateDiff;
    return a.teacherName.localeCompare(b.teacherName);
  });

  const presentStudentsOnDate = (dateStr: string) =>
    studentReports.filter(({ report }) => {
      const r = report.rows.find(x => x.dateStr === dateStr);
      return r && (r.status === 'Present' || r.status === 'Half-Day');
    }).length;

  const absentStudentsOnDate = (dateStr: string) =>
    studentReports.filter(({ report }) => {
      const r = report.rows.find(x => x.dateStr === dateStr);
      return r && r.status === 'Absent';
    }).length;

  const presentTeachersOnDate = (dateStr: string) =>
    teacherReports.filter(({ report }) => {
      const r = report.rows.find(x => x.dateStr === dateStr);
      return r && (r.status === 'Present' || r.status === 'On Duty' || r.status === 'Half-Day');
    }).length;

  const absentTeachersOnDate = (dateStr: string) =>
    teacherReports.filter(({ report }) => {
      const r = report.rows.find(x => x.dateStr === dateStr);
      return r && r.status === 'Absent';
    }).length;

  return {
    overview: {
      monthValue: normalizedMonth,
      monthLabel: formatMonthYearLabel(normalizedMonth),
      totalWorkingDays,
      totalSundays,
      totalHolidays,
      presentStudentsCount,
      presentStudentDays,
      absentStudentsCount,
      absentStudentDays,
      presentTeachersCount,
      presentTeacherDays,
      absentTeachersCount,
      absentTeacherDays,
    },
    absentStudents,
    absentTeachers,
    presentStudentsOnDate,
    absentStudentsOnDate,
    presentTeachersOnDate,
    absentTeachersOnDate,
  };
}

export function exportAbsentRecordsPDF(params: {
  monthLabel: string;
  monthValue: string;
  institution: InstitutionProfile;
  absentStudents?: AbsentStudentRecord[];
  absentTeachers?: AbsentTeacherRecord[];
}) {
  const { monthLabel, monthValue, institution, absentStudents, absentTeachers } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`${institution.name} — Monthly Absentee Report (${monthLabel})`, 28, 30);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 28, 48);

  let y = 84;

  if (absentStudents) {
    doc.setTextColor(19, 27, 46);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Absent Students (${absentStudents.length} records)`, 28, y);

    autoTable(doc, {
      startY: y + 10,
      head: [['Student Name', 'Roll No', 'Class', 'Section', 'Absent Date', 'Day Name', 'Total Absent Days (Month)']],
      body: absentStudents.length
        ? absentStudents.map(r => [
            r.studentName,
            r.rollNo,
            r.className,
            r.section,
            r.absentDate,
            r.dayName,
            r.totalAbsentDays,
          ])
        : [['No absent student records for selected filters', '—', '—', '—', '—', '—', 0]],
      headStyles: { fillColor: [186, 26, 26], fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 4 },
      margin: { left: 28, right: 28 },
    });

    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 60) + 26;
  }

  if (absentTeachers) {
    if (y > doc.internal.pageSize.getHeight() - 120) {
      doc.addPage();
      y = 44;
    }
    doc.setTextColor(19, 27, 46);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Absent Teachers (${absentTeachers.length} records)`, 28, y);

    autoTable(doc, {
      startY: y + 10,
      head: [['Teacher Name', 'Teacher ID', 'Department', 'Absent Date', 'Day Name', 'Total Absent Days (Month)']],
      body: absentTeachers.length
        ? absentTeachers.map(r => [
            r.teacherName,
            r.teacherId,
            r.department,
            r.absentDate,
            r.dayName,
            r.totalAbsentDays,
          ])
        : [['No absent teacher records for selected filters', '—', '—', '—', '—', 0]],
      headStyles: { fillColor: [180, 83, 9], fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 4 },
      margin: { left: 28, right: 28 },
    });
  }

  const fileName = `Monthly_Absent_List_${monthValue}.pdf`;
  downloadPdfFile(doc, fileName);
  return fileName;
}

export function exportAbsentRecordsExcel(params: {
  monthLabel: string;
  monthValue: string;
  absentStudents?: AbsentStudentRecord[];
  absentTeachers?: AbsentTeacherRecord[];
}) {
  const { monthLabel, monthValue, absentStudents, absentTeachers } = params;
  const wb = XLSX.utils.book_new();

  if (absentStudents) {
    const rows = absentStudents.map(r => ({
      Month: monthLabel,
      Student_Name: r.studentName,
      Roll_Number: r.rollNo,
      Class: r.className,
      Section: r.section,
      Absent_Date: r.absentDate,
      Day_Name: r.dayName,
      Total_Absent_Days_In_Month: r.totalAbsentDays,
      Updated_By: r.updatedBy || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length ? rows : [{ Month: monthLabel, Note: 'No absent student records' }]),
      'Absent Students'
    );
  }

  if (absentTeachers) {
    const rows = absentTeachers.map(r => ({
      Month: monthLabel,
      Teacher_Name: r.teacherName,
      Teacher_ID: r.teacherId,
      Department: r.department,
      Absent_Date: r.absentDate,
      Day_Name: r.dayName,
      Total_Absent_Days_In_Month: r.totalAbsentDays,
      Updated_By: r.updatedBy || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length ? rows : [{ Month: monthLabel, Note: 'No absent teacher records' }]),
      'Absent Teachers'
    );
  }

  const fileName = `Monthly_Absent_List_${monthValue}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export type RegisterDayCellCode = 'P' | 'A' | 'S' | 'H' | 'NM' | 'L' | 'HD';

export interface ClassWiseDayHeader {
  dayNumber: number;
  dateStr: string;
  shortDayName: string;
  dayName: string;
  isSunday: boolean;
  isOfficialHoliday: boolean;
  isWorkingOverride: boolean;
  holidayTitle?: string;
}

export interface ClassWiseStudentRegisterRow {
  student: Student;
  rollNo: string;
  className: string;
  section: string;
  dayCodes: Record<string, RegisterDayCellCode>;
  summary: MonthlyAttendanceSummary;
  presentDates: { dayNumber: number; dateStr: string; shortDayName: string }[];
  absentDates: { dayNumber: number; dateStr: string; shortDayName: string }[];
  sundayDates: { dayNumber: number; dateStr: string }[];
  holidayDates: { dayNumber: number; dateStr: string; title: string }[];
}

export interface ClassWiseRegisterData {
  monthValue: string;
  monthLabel: string;
  daysInMonth: number;
  headers: ClassWiseDayHeader[];
  rows: ClassWiseStudentRegisterRow[];
  totalSundays: number;
  totalHolidays: number;
  totalWorkingDays: number;
}

function mapStatusToRegisterCode(status: DetailedDayStatus): RegisterDayCellCode {
  if (status === 'Present') return 'P';
  if (status === 'Absent') return 'A';
  if (status === 'Sunday') return 'S';
  if (status === 'Holiday') return 'H';
  if (status === 'Leave') return 'L';
  if (status === 'Half-Day') return 'HD';
  return 'NM';
}

export function buildClassWiseStudentRegister(params: {
  students: Student[];
  monthValue: string;
  studentAttendanceHistory: StudentAttendanceHistoryMap;
  studentAttendanceAudit?: StudentAttendanceAuditMap;
  studentAttendanceLogs?: StudentAttendanceLog[];
  calendarEvents: CalendarEvent[];
  workingDayOverrides?: WorkingDayOverridesMap;
  todayDateStr?: string;
}): ClassWiseRegisterData {
  const {
    students,
    monthValue,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs = [],
    calendarEvents,
    workingDayOverrides = {},
    todayDateStr = getLocalTodayDateStr(),
  } = params;

  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIndex = match ? Number(match[2]) : now.getMonth() + 1;
  const normalizedMonth = `${year}-${String(monthIndex).padStart(2, '0')}`;
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const holidayMap = getHolidayMapForMonth(calendarEvents, normalizedMonth);

  const headers: ClassWiseDayHeader[] = [];
  let totalSundays = 0;
  let totalHolidays = 0;
  let totalWorkingDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${normalizedMonth}-${String(day).padStart(2, '0')}`;
    const d = parseLocalDateStr(dateStr);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
    const shortDayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const isSunday = d.getDay() === 0;
    const holidayEvent = holidayMap.get(dateStr);
    const override = workingDayOverrides[dateStr];
    const isWorkingOverride = override === 'working';
    const isForcedHoliday = override === 'holiday';
    const isOfficialHoliday = (isForcedHoliday || Boolean(holidayEvent)) && !isWorkingOverride;

    if (isOfficialHoliday) totalHolidays += 1;
    else if (isSunday && !isWorkingOverride) totalSundays += 1;
    else totalWorkingDays += 1;

    headers.push({
      dayNumber: day,
      dateStr,
      shortDayName,
      dayName,
      isSunday,
      isOfficialHoliday,
      isWorkingOverride,
      holidayTitle: holidayEvent?.title || (isForcedHoliday ? 'Official Holiday' : undefined),
    });
  }

  const sortedStudents = [...students].sort((a, b) =>
    a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true })
  );

  const rows: ClassWiseStudentRegisterRow[] = sortedStudents.map(student => {
    const summary = buildStudentMonthlyReport({
      student,
      monthValue: normalizedMonth,
      studentAttendanceHistory,
      studentAttendanceAudit,
      studentAttendanceLogs,
      calendarEvents,
      workingDayOverrides,
      todayDateStr,
    });

    const parsed = parseClassAndSection(student.classSec);
    const dayCodes: Record<string, RegisterDayCellCode> = {};
    const presentDates: { dayNumber: number; dateStr: string; shortDayName: string }[] = [];
    const absentDates: { dayNumber: number; dateStr: string; shortDayName: string }[] = [];
    const sundayDates: { dayNumber: number; dateStr: string }[] = [];
    const holidayDates: { dayNumber: number; dateStr: string; title: string }[] = [];

    summary.rows.forEach(r => {
      dayCodes[r.dateStr] = mapStatusToRegisterCode(r.status);
      if (r.status === 'Present' || r.status === 'Half-Day') {
        presentDates.push({ dayNumber: r.dayNumber, dateStr: r.dateStr, shortDayName: r.shortDayName });
      } else if (r.status === 'Absent') {
        absentDates.push({ dayNumber: r.dayNumber, dateStr: r.dateStr, shortDayName: r.shortDayName });
      } else if (r.status === 'Sunday') {
        sundayDates.push({ dayNumber: r.dayNumber, dateStr: r.dateStr });
      } else if (r.status === 'Holiday') {
        holidayDates.push({
          dayNumber: r.dayNumber,
          dateStr: r.dateStr,
          title: r.holidayTitle || 'Official Holiday',
        });
      }
    });

    return {
      student,
      rollNo: student.rollNo,
      className: parsed.className,
      section: parsed.section,
      dayCodes,
      summary,
      presentDates,
      absentDates,
      sundayDates,
      holidayDates,
    };
  });

  return {
    monthValue: normalizedMonth,
    monthLabel: formatMonthYearLabel(normalizedMonth),
    daysInMonth,
    headers,
    rows,
    totalSundays,
    totalHolidays,
    totalWorkingDays,
  };
}

export function exportClassWiseRegisterExcel(params: {
  register: ClassWiseRegisterData;
  classLabel: string;
  institution: InstitutionProfile;
}) {
  const { register, classLabel, institution } = params;
  const wb = XLSX.utils.book_new();

  const sheetRows = register.rows.map(row => {
    const record: Record<string, string | number> = {
      Roll_No: row.rollNo,
      Student_Name: row.student.name,
      Class_Section: row.student.classSec,
    };
    register.headers.forEach(h => {
      record[`${h.dayNumber}_${h.shortDayName}`] = row.dayCodes[h.dateStr] || 'NM';
    });
    record.Present = row.summary.totalPresentDays;
    record.Absent = row.summary.totalAbsentDays;
    record.Working_Days = row.summary.totalWorkingDays;
    record.Attendance_Pct = `${row.summary.attendancePercentage}%`;
    return record;
  });

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      sheetRows.length ? sheetRows : [{ Class: classLabel, Note: 'No students found' }]
    ),
    'Class Register'
  );

  const metaSheet = [
    { Field: 'Institution', Value: institution.name },
    { Field: 'Class Filter', Value: classLabel },
    { Field: 'Month & Year', Value: register.monthLabel },
    { Field: 'Working Days', Value: register.totalWorkingDays },
    { Field: 'Sundays', Value: register.totalSundays },
    { Field: 'Official Holidays', Value: register.totalHolidays },
    { Field: 'Codes', Value: 'P=Present, A=Absent, S=Sunday, H=Holiday, NM=Not Marked, L=Leave, HD=Half-Day' },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(metaSheet), 'Register Info');

  const safeCls = classLabel.replace(/[^a-z0-9]/gi, '_');
  const fileName = `Class_Attendance_Register_${safeCls}_${register.monthValue}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function exportClassWiseRegisterPDF(params: {
  register: ClassWiseRegisterData;
  classLabel: string;
  institution: InstitutionProfile;
}) {
  const { register, classLabel, institution } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 60, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${institution.name} — Class-Wise Monthly Attendance Register`, 24, 26);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(
    `${classLabel}  |  ${register.monthLabel}  |  Working Days: ${register.totalWorkingDays}  |  P=Present, A=Absent, S=Sunday, H=Holiday, NM=Not Marked`,
    24,
    45
  );

  const headRow = [
    'Roll',
    'Student Name',
    ...register.headers.map(h => String(h.dayNumber)),
    'P',
    'A',
    '%',
  ];

  const bodyRows = register.rows.map(row => [
    row.rollNo,
    row.student.name,
    ...register.headers.map(h => row.dayCodes[h.dateStr] || 'NM'),
    row.summary.totalPresentDays,
    row.summary.totalAbsentDays,
    `${row.summary.attendancePercentage}%`,
  ]);

  autoTable(doc, {
    startY: 72,
    head: [headRow],
    body: bodyRows.length ? bodyRows : [['—', 'No students in selected class/section', ...register.headers.map(() => '—'), 0, 0, '0%']],
    headStyles: { fillColor: [30, 58, 138], fontSize: 6.5, halign: 'center', cellPadding: 2 },
    styles: { fontSize: 6.5, cellPadding: 2, halign: 'center' },
    columnStyles: {
      0: { halign: 'left', cellWidth: 26 },
      1: { halign: 'left', cellWidth: 80 },
    },
    margin: { left: 16, right: 16 },
  });

  const safeCls = classLabel.replace(/[^a-z0-9]/gi, '_');
  const fileName = `Class_Attendance_Register_${safeCls}_${register.monthValue}.pdf`;
  downloadPdfFile(doc, fileName);
  return fileName;
}


