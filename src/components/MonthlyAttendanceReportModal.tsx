import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useApp } from '../context/AppContext';
import { downloadPdfFile } from '../utils/downloadHelper';
import { APP_LOGO_URL } from '../data/brandingPresets';
import {
  buildStudentMonthlyReport,
  buildTeacherMonthlyReport,
  formatMonthYearLabel,
  getCurrentMonthValue,
} from '../utils/attendanceUtils';
import {
  X,
  FileText,
  FileSpreadsheet,
  Save,
  Download,
  Calendar,
  Users,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';

interface MonthlyAttendanceReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultScope?: 'both' | 'students' | 'faculty';
}

export const MonthlyAttendanceReportModal: React.FC<MonthlyAttendanceReportModalProps> = ({
  isOpen,
  onClose,
  defaultScope = 'both',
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
    saveAllData,
    exportFullDataBackup,
    lastSavedAt,
    showToast,
    permissions,
  } = useApp();

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
  const [scope, setScope] = useState<'both' | 'students' | 'faculty'>(defaultScope);
  const [classFilter, setClassFilter] = useState<string>('ALL');

  const monthLabel = useMemo(() => formatMonthYearLabel(selectedMonth), [selectedMonth]);

  // Calendar-accurate monthly breakdown for Students
  const studentRows = useMemo(() => {
    const filtered =
      classFilter === 'ALL'
        ? students
        : students.filter(s => s.classSec.toLowerCase().trim() === classFilter.toLowerCase().trim());

    return filtered.map(s => {
      const report = buildStudentMonthlyReport({
        student: s,
        monthValue: selectedMonth,
        studentAttendanceHistory,
        studentAttendanceAudit,
        studentAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
        todayDateStr,
      });

      const standing = report.attendancePercentage < institution.defaulterThreshold ? 'Below Limit' : 'Good';

      return {
        id: s.id,
        rollNo: s.rollNo,
        name: s.name,
        classSec: s.classSec,
        workingDays: report.totalWorkingDays,
        monthP: report.totalPresentDays,
        monthA: report.totalAbsentDays,
        monthL: report.totalLeaveDays,
        monthHD: report.totalHalfDays,
        sundaysHolidays: report.totalSundaysAndHolidays,
        markedDays: report.markedDays,
        monthPct: report.attendancePercentage,
        standing,
      };
    });
  }, [
    students,
    studentAttendanceHistory,
    studentAttendanceAudit,
    studentAttendanceLogs,
    calendarEvents,
    workingDayOverrides,
    selectedMonth,
    classFilter,
    todayDateStr,
    institution.defaulterThreshold,
  ]);

  // Calendar-accurate monthly breakdown for Faculty & Staff
  const facultyRows = useMemo(() => {
    return teachers.map(t => {
      const report = buildTeacherMonthlyReport({
        teacher: t,
        monthValue: selectedMonth,
        facultyAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
      });

      return {
        id: t.id,
        name: t.name,
        designation: t.designation,
        subject: t.subject,
        workingDays: report.totalWorkingDays,
        countP: report.totalPresentDays,
        countOD: report.totalOnDutyDays,
        countHD: report.totalHalfDays,
        countL: report.totalLeaveDays,
        countA: report.totalAbsentDays,
        sundays: report.totalSundays,
        holidays: report.totalHolidays,
        markedDays: report.markedDays,
        attendancePct: report.attendancePercentage,
        currentStatus: t.status,
      };
    });
  }, [teachers, facultyAttendanceLogs, calendarEvents, workingDayOverrides, selectedMonth]);

  const avgStudentPct = useMemo(() => {
    const withMarks = studentRows.filter(r => r.markedDays > 0);
    if (!withMarks.length) return 0;
    const sum = withMarks.reduce((acc, r) => acc + r.monthPct, 0);
    return parseFloat((sum / withMarks.length).toFixed(1));
  }, [studentRows]);

  const avgFacultyPct = useMemo(() => {
    const withMarks = facultyRows.filter(r => r.markedDays > 0);
    if (!withMarks.length) return 0;
    const sum = withMarks.reduce((acc, r) => acc + r.attendancePct, 0);
    return parseFloat((sum / withMarks.length).toFixed(1));
  }, [facultyRows]);

  if (!isOpen) return null;

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFillColor(5, 10, 20);
    doc.rect(0, 0, pageWidth, 68, 'F');
    let textX = 32;
    const logoSrc = institution.logoUrl;
    if (logoSrc && /^data:image\/(png|jpeg|jpg);base64,/i.test(logoSrc)) {
      try {
        const format = logoSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(logoSrc, format, 28, 12, 44, 44, undefined, 'FAST');
        textX = 82;
      } catch {
        textX = 32;
      }
    }
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(17);
    doc.setFont('helvetica', 'bold');
    doc.text(`${institution.name} — Monthly Attendance Report`, textX, 32);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(186, 230, 253);
    doc.text(`Month: ${monthLabel}  |  Generated: ${new Date().toLocaleString()}`, textX, 50);

    let y = 90;

    if (scope === 'both' || scope === 'students') {
      doc.setTextColor(19, 27, 46);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(
        `Student Monthly Attendance (${classFilter === 'ALL' ? 'All Classes' : classFilter}) — Avg: ${avgStudentPct}%`,
        32,
        y
      );

      autoTable(doc, {
        startY: y + 10,
        head: [['Roll', 'Student Name', 'Class', 'School Days', 'Present', 'Absent', 'Leave', 'Half-Day', 'Sun/Hol', 'Marked', 'Month %']],
        body: studentRows.map(r => [
          r.rollNo,
          r.name,
          r.classSec,
          r.workingDays,
          r.monthP,
          r.monthA,
          r.monthL,
          r.monthHD,
          r.sundaysHolidays,
          r.markedDays,
          `${r.monthPct}%`,
        ]),
        headStyles: { fillColor: [0, 74, 198], fontSize: 8.5 },
        styles: { fontSize: 8, cellPadding: 5 },
        margin: { left: 32, right: 32 },
      });

      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 60) + 28;
    }

    if (scope === 'both' || scope === 'faculty') {
      if (y > doc.internal.pageSize.getHeight() - 120) {
        doc.addPage();
        y = 44;
      }
      doc.setTextColor(19, 27, 46);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(`Teacher & Staff Monthly Attendance — Avg: ${avgFacultyPct}%`, 32, y);

      autoTable(doc, {
        startY: y + 10,
        head: [['Teacher Name', 'ID', 'Department', 'Working Days', 'Present', 'OD', 'Half-Day', 'Leave', 'Absent', 'Sun', 'Holidays', 'Month %']],
        body: facultyRows.map(r => [
          r.name,
          r.id,
          r.subject,
          r.workingDays,
          r.countP,
          r.countOD,
          r.countHD,
          r.countL,
          r.countA,
          r.sundays,
          r.holidays,
          `${r.attendancePct}%`,
        ]),
        headStyles: { fillColor: [0, 125, 85], fontSize: 8.5 },
        styles: { fontSize: 8, cellPadding: 5 },
        margin: { left: 32, right: 32 },
      });
    }

    const fileName = `Monthly_Attendance_${selectedMonth}_${scope}.pdf`;
    downloadPdfFile(doc, fileName);
    showToast(`Downloaded PDF report: ${fileName}`);
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summaryData = [
      { Metric: 'Institution', Value: institution.name },
      { Metric: 'Report Month', Value: monthLabel },
      { Metric: 'Generated At', Value: new Date().toLocaleString() },
      { Metric: 'Total Students', Value: studentRows.length },
      { Metric: 'Avg Student Monthly %', Value: avgStudentPct },
      { Metric: 'Total Teachers & Staff', Value: facultyRows.length },
      { Metric: 'Avg Teacher Monthly %', Value: avgFacultyPct },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), 'Summary');

    if (scope === 'both' || scope === 'students') {
      const studentSheet = studentRows.map(r => ({
        Roll_No: r.rollNo,
        Student_Name: r.name,
        Class: r.classSec,
        Total_School_Days: r.workingDays,
        Present_Days: r.monthP,
        Absent_Days: r.monthA,
        Leave_Days: r.monthL,
        Half_Days: r.monthHD,
        Sundays_Holidays: r.sundaysHolidays,
        Marked_Days: r.markedDays,
        Monthly_Attendance_Pct: r.monthPct,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentSheet), 'Student Attendance');
    }

    if (scope === 'both' || scope === 'faculty') {
      const facultySheet = facultyRows.map(r => ({
        Teacher_ID: r.id,
        Teacher_Name: r.name,
        Department: r.subject,
        Designation: r.designation,
        Working_Days: r.workingDays,
        Present: r.countP,
        On_Duty: r.countOD,
        Half_Day: r.countHD,
        Leave: r.countL,
        Absent: r.countA,
        Sundays: r.sundays,
        Official_Holidays: r.holidays,
        Marked_Days: r.markedDays,
        Monthly_Pct: r.attendancePct,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(facultySheet), 'Teacher Attendance');
    }

    const fileName = `Monthly_Attendance_${selectedMonth}_${scope}.xlsx`;
    XLSX.writeFile(wb, fileName);
    showToast(`Downloaded Excel report: ${fileName}`);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-5xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#dbe8fb] flex flex-col max-h-[92vh] overflow-hidden text-left"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#050a14] text-white p-4 sm:p-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={institution.logoUrl || APP_LOGO_URL}
              alt={institution.name}
              className="w-10 h-10 rounded-xl object-contain bg-white/10 p-0.5 ring-1 ring-white/20 shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-lg truncate">Monthly Attendance Report Generator</h3>
              <p className="text-[11px] sm:text-xs text-sky-200/80 truncate">
                {institution.shortName} · {monthLabel} · Calendar-Verified Sundays &amp; Holidays
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="p-3.5 sm:p-4 bg-[#edf4ff] border-b border-[#c8dcf8] grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#0b5fff]" />
              <span>Select Month &amp; Year</span>
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value || getCurrentMonthValue())}
              className="w-full h-10 px-3 bg-white rounded-xl text-xs font-bold text-[#081226] border border-[#c8dcf8]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-[#737686]">Report Scope</label>
            <select
              value={scope}
              onChange={e => setScope(e.target.value as 'both' | 'students' | 'faculty')}
              className="w-full h-10 px-3 bg-white rounded-xl text-xs font-bold text-[#081226] border border-[#c8dcf8]"
            >
              <option value="both">Both (Students + Teachers)</option>
              <option value="students">Students Only</option>
              <option value="faculty">Teachers &amp; Staff Only</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-[#737686]">Student Class Filter</label>
            <select
              value={classFilter}
              disabled={scope === 'faculty'}
              onChange={e => setClassFilter(e.target.value)}
              className="w-full h-10 px-3 bg-white rounded-xl text-xs font-bold text-[#081226] border border-[#c8dcf8] disabled:opacity-50"
            >
              <option value="ALL">All Classes ({students.length})</option>
              {classes.map(c => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Preview */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-[#edf4ff] border border-[#c8dcf8]">
              <span className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
                <Users className="w-3 h-3 text-[#0b5fff]" />
                <span>Students</span>
              </span>
              <div className="text-lg sm:text-xl font-black tabular-nums text-[#081226] mt-1">{studentRows.length}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#d6e6ff]/50 border border-[#c8dcf8]">
              <span className="text-[10px] font-bold uppercase text-[#737686]">Avg Student %</span>
              <div className="text-lg sm:text-xl font-black tabular-nums text-[#0b5fff] mt-1">{avgStudentPct}%</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#edf4ff] border border-[#c8dcf8]">
              <span className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
                <UserCheck className="w-3 h-3 text-[#007d55]" />
                <span>Teachers &amp; Staff</span>
              </span>
              <div className="text-lg sm:text-xl font-black tabular-nums text-[#081226] mt-1">{facultyRows.length}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#bdffdb]/50 border border-[#007d55]/20">
              <span className="text-[10px] font-bold uppercase text-[#737686]">Avg Teacher %</span>
              <div className="text-lg sm:text-xl font-black tabular-nums text-[#007d55] mt-1">{avgFacultyPct}%</div>
            </div>
          </div>

          {/* Student Monthly Table */}
          {(scope === 'both' || scope === 'students') && (
            <div className="space-y-2">
              <h4 className="font-bold text-xs sm:text-sm text-[#081226] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0b5fff]" />
                <span>Student Monthly Attendance Summary ({monthLabel})</span>
              </h4>
              <div className="border border-[#dbe8fb] rounded-2xl responsive-table-container">
                <table className="w-full text-left border-collapse text-xs min-w-[640px]">
                  <thead>
                    <tr className="bg-[#edf4ff] border-b border-[#c8dcf8] text-[10px] font-bold uppercase text-[#737686]">
                      <th className="py-2.5 px-3">Roll</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-2">Class</th>
                      <th className="py-2.5 px-2 text-center">School Days</th>
                      <th className="py-2.5 px-2 text-center">P</th>
                      <th className="py-2.5 px-2 text-center">A</th>
                      <th className="py-2.5 px-2 text-center">L</th>
                      <th className="py-2.5 px-2 text-center">HD</th>
                      <th className="py-2.5 px-2 text-center">Sun/Hol</th>
                      <th className="py-2.5 px-3 text-right">Month %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#dbe8fb]">
                    {studentRows.map(r => (
                      <tr key={r.id} className="hover:bg-[#f4f8ff]">
                        <td className="py-2 px-3 font-mono font-bold text-[#0b5fff] tabular-nums">{r.rollNo}</td>
                        <td className="py-2 px-3 font-semibold text-[#081226] whitespace-nowrap">{r.name}</td>
                        <td className="py-2 px-2 text-[#434655] whitespace-nowrap">{r.classSec}</td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums text-[#434655]">{r.workingDays}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#007d55]">{r.monthP}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#ba1a1a]">{r.monthA}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#4648d4]">{r.monthL}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#0b5fff]">{r.monthHD}</td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums text-[#737686]">{r.sundaysHolidays}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#081226]">
                          {r.markedDays > 0 ? `${r.monthPct}%` : 'Not Marked'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Faculty Monthly Table */}
          {(scope === 'both' || scope === 'faculty') && (
            <div className="space-y-2">
              <h4 className="font-bold text-xs sm:text-sm text-[#081226] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#007d55]" />
                <span>Teacher &amp; Staff Monthly Attendance Summary ({monthLabel})</span>
              </h4>
              <div className="border border-[#dbe8fb] rounded-2xl responsive-table-container">
                <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                  <thead>
                    <tr className="bg-[#edf4ff] border-b border-[#c8dcf8] text-[10px] font-bold uppercase text-[#737686]">
                      <th className="py-2.5 px-3">Teacher</th>
                      <th className="py-2.5 px-2">Dept.</th>
                      <th className="py-2.5 px-2 text-center">Working Days</th>
                      <th className="py-2.5 px-2 text-center">P</th>
                      <th className="py-2.5 px-2 text-center">OD</th>
                      <th className="py-2.5 px-2 text-center">HD</th>
                      <th className="py-2.5 px-2 text-center">L</th>
                      <th className="py-2.5 px-2 text-center">A</th>
                      <th className="py-2.5 px-2 text-center">Sun / Hol</th>
                      <th className="py-2.5 px-3 text-right">Month %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#dbe8fb]">
                    {facultyRows.map(r => (
                      <tr key={r.id} className="hover:bg-[#f4f8ff]">
                        <td className="py-2 px-3 font-semibold text-[#081226] whitespace-nowrap">
                          {r.name}
                          <span className="block text-[10px] text-[#737686] font-normal">{r.id} · {r.designation}</span>
                        </td>
                        <td className="py-2 px-2 text-[#434655] whitespace-nowrap">{r.subject}</td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums text-[#434655]">{r.workingDays}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#007d55]">{r.countP}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#0b5fff]">{r.countOD}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#4648d4]">{r.countHD}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#b78103]">{r.countL}</td>
                        <td className="py-2 px-2 text-center font-bold tabular-nums text-[#ba1a1a]">{r.countA}</td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums text-[#737686]">
                          {r.sundays} / {r.holidays}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#007d55]">
                          {r.markedDays > 0 ? `${r.attendancePct}%` : 'Not Marked'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Export & Save Bar */}
        <div className="p-3.5 sm:p-4 bg-[#f4f8ff] border-t border-[#dbe8fb] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#737686]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#007d55] shrink-0" />
            <span className="truncate">
              {lastSavedAt ? `Last saved: ${lastSavedAt}` : 'Calendar-synced attendance records'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            {permissions.canEditData && (
              <button
                type="button"
                onClick={saveAllData}
                className="min-h-[40px] px-3 bg-white hover:bg-[#edf4ff] text-[#081226] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
              >
                <Save className="w-3.5 h-3.5 text-[#0b5fff]" />
                <span>Save All</span>
              </button>
            )}

            {permissions.canManageSettings && (
              <button
                type="button"
                onClick={exportFullDataBackup}
                className="min-h-[40px] px-3 bg-white hover:bg-[#edf4ff] text-[#081226] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-[#434655]" />
                <span>Backup JSON</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[40px] px-3.5 bg-[#007d55] hover:bg-[#006644] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel Report</span>
            </button>

            <button
              type="button"
              onClick={handleExportPDF}
              className="min-h-[40px] px-3.5 bg-[#0b5fff] hover:bg-[#081b44] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs active:scale-95 transition-all"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
