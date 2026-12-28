import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../data/brandingPresets';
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

const getCurrentMonthValue = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const formatMonthLabel = (monthValue: string) => {
  const [y, m] = monthValue.split('-').map(Number);
  if (!y || !m) return monthValue;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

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
    studentAttendanceHistory,
    facultyAttendanceLogs,
    saveAllData,
    exportFullDataBackup,
    lastSavedAt,
    showToast,
  } = useApp();

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
  const [scope, setScope] = useState<'both' | 'students' | 'faculty'>(defaultScope);
  const [classFilter, setClassFilter] = useState<string>('ALL');

  const monthLabel = useMemo(() => formatMonthLabel(selectedMonth), [selectedMonth]);

  // Student monthly attendance breakdown (combines dated monthly log entries with overall standing)
  const studentRows = useMemo(() => {
    const monthDates = Object.keys(studentAttendanceHistory).filter(d => d.startsWith(selectedMonth));
    const filtered =
      classFilter === 'ALL'
        ? students
        : students.filter(s => s.classSec.toLowerCase().trim() === classFilter.toLowerCase().trim());

    return filtered.map(s => {
      let monthP = 0;
      let monthA = 0;
      let monthL = 0;
      let monthHD = 0;

      monthDates.forEach(dateStr => {
        const st = studentAttendanceHistory[dateStr]?.[s.id];
        if (st === 'P') monthP += 1;
        else if (st === 'A') monthA += 1;
        else if (st === 'L') monthL += 1;
        else if (st === 'HD') monthHD += 1;
      });

      const loggedDays = monthP + monthA + monthL + monthHD;
      const monthPct =
        loggedDays > 0
          ? parseFloat((((monthP + monthHD * 0.5) / loggedDays) * 100).toFixed(1))
          : s.attendancePct;
      const standing = s.attendancePct < institution.defaulterThreshold ? 'Below Limit' : 'Good';

      return {
        id: s.id,
        rollNo: s.rollNo,
        name: s.name,
        classSec: s.classSec,
        monthP,
        monthA,
        monthL,
        monthHD,
        loggedDays,
        monthPct,
        totalPresent: s.totalPresent,
        totalWorkingDays: s.totalWorkingDays,
        overallPct: s.attendancePct,
        standing,
      };
    });
  }, [students, studentAttendanceHistory, selectedMonth, classFilter, institution.defaulterThreshold]);

  // Faculty & Staff monthly attendance breakdown from monthlyAttendanceHistory + facultyAttendanceLogs
  const facultyRows = useMemo(() => {
    const logsInMonth = facultyAttendanceLogs.filter(l => l.date.startsWith(selectedMonth));

    return teachers.map(t => {
      // Merge teacher.monthlyAttendanceHistory and audit logs for selected month (log overrides same date)
      const byDate: Record<string, 'P' | 'A' | 'L' | 'HD' | 'OD'> = {};
      if (t.monthlyAttendanceHistory) {
        Object.entries(t.monthlyAttendanceHistory).forEach(([dateStr, entry]) => {
          if (dateStr.startsWith(selectedMonth)) {
            byDate[dateStr] = entry.status;
          }
        });
      }
      // logs are newest-first, so iterate reversed so newest wins
      [...logsInMonth]
        .reverse()
        .filter(l => l.teacherId === t.id)
        .forEach(l => {
          byDate[l.date] = l.status;
        });

      const values = Object.values(byDate);
      const countP = values.filter(v => v === 'P').length;
      const countOD = values.filter(v => v === 'OD').length;
      const countHD = values.filter(v => v === 'HD').length;
      const countL = values.filter(v => v === 'L').length;
      const countA = values.filter(v => v === 'A').length;
      const totalLogged = values.length;
      const attendancePct =
        totalLogged > 0
          ? parseFloat((((countP + countOD + countHD * 0.5) / totalLogged) * 100).toFixed(1))
          : t.status === 'On Leave'
          ? 0
          : 100;

      return {
        id: t.id,
        name: t.name,
        designation: t.designation,
        subject: t.subject,
        countP,
        countOD,
        countHD,
        countL,
        countA,
        totalLogged,
        attendancePct,
        currentStatus: t.status,
      };
    });
  }, [teachers, facultyAttendanceLogs, selectedMonth]);

  const avgStudentPct = useMemo(() => {
    if (!studentRows.length) return 0;
    const sum = studentRows.reduce((acc, r) => acc + r.overallPct, 0);
    return parseFloat((sum / studentRows.length).toFixed(1));
  }, [studentRows]);

  const avgFacultyPct = useMemo(() => {
    if (!facultyRows.length) return 0;
    const sum = facultyRows.reduce((acc, r) => acc + r.attendancePct, 0);
    return parseFloat((sum / facultyRows.length).toFixed(1));
  }, [facultyRows]);

  if (!isOpen) return null;

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header Banner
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
    doc.text(
      `Month: ${monthLabel}  |  Generated: ${new Date().toLocaleString()}  |  Versions AI EduTrack Pro`,
      textX,
      50
    );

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
        head: [['Roll', 'Student Name', 'Class', 'Mo. P', 'Mo. A', 'Mo. L', 'Mo. HD', 'Logged', 'Total P/W', 'Overall %', 'Standing']],
        body: studentRows.map(r => [
          r.rollNo,
          r.name,
          r.classSec,
          r.monthP,
          r.monthA,
          r.monthL,
          r.monthHD,
          r.loggedDays,
          `${r.totalPresent}/${r.totalWorkingDays}`,
          `${r.overallPct}%`,
          r.standing,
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
      doc.text(`Faculty & Staff Monthly Attendance — Avg: ${avgFacultyPct}%`, 32, y);

      autoTable(doc, {
        startY: y + 10,
        head: [['Faculty / Staff Name', 'Designation', 'Subject', 'Present (P)', 'On Duty (OD)', 'Half Day (HD)', 'Leave (L)', 'Absent (A)', 'Logged Days', 'Monthly %', 'Current Status']],
        body: facultyRows.map(r => [
          r.name,
          r.designation,
          r.subject,
          r.countP,
          r.countOD,
          r.countHD,
          r.countL,
          r.countA,
          r.totalLogged,
          `${r.attendancePct}%`,
          r.currentStatus,
        ]),
        headStyles: { fillColor: [0, 125, 85], fontSize: 8.5 },
        styles: { fontSize: 8, cellPadding: 5 },
        margin: { left: 32, right: 32 },
      });
    }

    const fileName = `Monthly_Attendance_${selectedMonth}_${scope}.pdf`;
    doc.save(fileName);
    showToast(`Downloaded PDF report: ${fileName}`);
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summaryData = [
      { Metric: 'Institution', Value: institution.name },
      { Metric: 'Report Month', Value: monthLabel },
      { Metric: 'Generated At', Value: new Date().toLocaleString() },
      { Metric: 'Total Students', Value: studentRows.length },
      { Metric: 'Avg Student Attendance (%)', Value: avgStudentPct },
      { Metric: 'Total Faculty & Staff', Value: facultyRows.length },
      { Metric: 'Avg Faculty Attendance (%)', Value: avgFacultyPct },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), 'Summary');

    if (scope === 'both' || scope === 'students') {
      const studentSheet = studentRows.map(r => ({
        Roll_No: r.rollNo,
        Student_Name: r.name,
        Class: r.classSec,
        Month_Present: r.monthP,
        Month_Absent: r.monthA,
        Month_Leave: r.monthL,
        Month_HalfDay: r.monthHD,
        Month_Logged_Days: r.loggedDays,
        Month_Attendance_Pct: r.monthPct,
        Cumulative_Present: r.totalPresent,
        Cumulative_Working_Days: r.totalWorkingDays,
        Overall_Attendance_Pct: r.overallPct,
        Standing: r.standing,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentSheet), 'Student Attendance');
    }

    if (scope === 'both' || scope === 'faculty') {
      const facultySheet = facultyRows.map(r => ({
        Faculty_Name: r.name,
        Designation: r.designation,
        Subject: r.subject,
        Present_P: r.countP,
        On_Duty_OD: r.countOD,
        Half_Day_HD: r.countHD,
        Leave_L: r.countL,
        Absent_A: r.countA,
        Logged_Days: r.totalLogged,
        Monthly_Pct: r.attendancePct,
        Current_Status: r.currentStatus,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(facultySheet), 'Faculty Attendance');

      const auditSheet = facultyAttendanceLogs
        .filter(l => l.date.startsWith(selectedMonth))
        .map(l => ({
          Date: l.date,
          Faculty_Name: l.teacherName,
          Status: l.status,
          Entry_Time: l.inTime || '',
          Exit_Time: l.outTime || '',
          Authorized_By: l.principalName || '',
          Note: l.principalNote || '',
          Timestamp: l.timestamp,
        }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(auditSheet.length ? auditSheet : [{ Date: selectedMonth, Note: 'No logs recorded for this month yet' }]),
        'Faculty Audit Logs'
      );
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
        className="bg-white w-full max-w-5xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#eaedff] flex flex-col max-h-[92vh] overflow-hidden text-left"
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
                {institution.shortName} • {monthLabel} • Students & Faculty / Staff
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
        <div className="p-3.5 sm:p-4 bg-[#f2f3ff] border-b border-[#dae2fd] grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#004ac6]" />
              <span>Select Month</span>
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value || getCurrentMonthValue())}
              className="w-full h-9 px-3 bg-white rounded-xl text-xs font-bold text-[#131b2e] border border-[#dae2fd]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-[#737686]">Report Scope</label>
            <select
              value={scope}
              onChange={e => setScope(e.target.value as 'both' | 'students' | 'faculty')}
              className="w-full h-9 px-3 bg-white rounded-xl text-xs font-bold text-[#131b2e] border border-[#dae2fd]"
            >
              <option value="both">Both (Students + Faculty)</option>
              <option value="students">Students Only</option>
              <option value="faculty">Faculty & Staff Only</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-[#737686]">Student Class Filter</label>
            <select
              value={classFilter}
              disabled={scope === 'faculty'}
              onChange={e => setClassFilter(e.target.value)}
              className="w-full h-9 px-3 bg-white rounded-xl text-xs font-bold text-[#131b2e] border border-[#dae2fd] disabled:opacity-50"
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
            <div className="p-3 rounded-2xl bg-[#f2f3ff] border border-[#dae2fd]">
              <span className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
                <Users className="w-3 h-3 text-[#004ac6]" />
                <span>Students</span>
              </span>
              <div className="text-lg sm:text-xl font-black text-[#131b2e] mt-1">{studentRows.length}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#dbe1ff]/50 border border-[#dae2fd]">
              <span className="text-[10px] font-bold uppercase text-[#737686]">Avg Student %</span>
              <div className="text-lg sm:text-xl font-black text-[#004ac6] mt-1">{avgStudentPct}%</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f2f3ff] border border-[#dae2fd]">
              <span className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
                <UserCheck className="w-3 h-3 text-[#007d55]" />
                <span>Faculty & Staff</span>
              </span>
              <div className="text-lg sm:text-xl font-black text-[#131b2e] mt-1">{facultyRows.length}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#bdffdb]/50 border border-[#007d55]/20">
              <span className="text-[10px] font-bold uppercase text-[#737686]">Avg Faculty %</span>
              <div className="text-lg sm:text-xl font-black text-[#007d55] mt-1">{avgFacultyPct}%</div>
            </div>
          </div>

          {/* Student Monthly Table */}
          {(scope === 'both' || scope === 'students') && (
            <div className="space-y-2">
              <h4 className="font-bold text-xs sm:text-sm text-[#131b2e] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#004ac6]" />
                <span>Student Monthly Attendance ({monthLabel})</span>
              </h4>
              <div className="border border-[#eaedff] rounded-2xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f2f3ff] border-b border-[#dae2fd] text-[10px] font-bold uppercase text-[#737686]">
                      <th className="py-2.5 px-3">Roll</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-2">Class</th>
                      <th className="py-2.5 px-2 text-center">P</th>
                      <th className="py-2.5 px-2 text-center">A</th>
                      <th className="py-2.5 px-2 text-center">L</th>
                      <th className="py-2.5 px-2 text-center">HD</th>
                      <th className="py-2.5 px-2 text-center">Total</th>
                      <th className="py-2.5 px-3 text-right">Overall %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaedff]">
                    {studentRows.map(r => (
                      <tr key={r.id} className="hover:bg-[#faf8ff]">
                        <td className="py-2 px-3 font-mono font-bold text-[#004ac6]">{r.rollNo}</td>
                        <td className="py-2 px-3 font-semibold text-[#131b2e] whitespace-nowrap">{r.name}</td>
                        <td className="py-2 px-2 text-[#434655] whitespace-nowrap">{r.classSec}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#007d55]">{r.monthP}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#ba1a1a]">{r.monthA}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#4648d4]">{r.monthL}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#004ac6]">{r.monthHD}</td>
                        <td className="py-2 px-2 text-center font-mono text-[#737686]">
                          {r.totalPresent}/{r.totalWorkingDays}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.standing === 'Below Limit'
                                ? 'bg-[#ffdad6] text-[#ba1a1a]'
                                : 'bg-[#bdffdb] text-[#002113]'
                            }`}
                          >
                            {r.overallPct}%
                          </span>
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
              <h4 className="font-bold text-xs sm:text-sm text-[#131b2e] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#007d55]" />
                <span>Faculty & Staff Monthly Attendance ({monthLabel})</span>
              </h4>
              <div className="border border-[#eaedff] rounded-2xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f2f3ff] border-b border-[#dae2fd] text-[10px] font-bold uppercase text-[#737686]">
                      <th className="py-2.5 px-3">Faculty / Staff</th>
                      <th className="py-2.5 px-2">Designation</th>
                      <th className="py-2.5 px-2 text-center">P</th>
                      <th className="py-2.5 px-2 text-center">OD</th>
                      <th className="py-2.5 px-2 text-center">HD</th>
                      <th className="py-2.5 px-2 text-center">L</th>
                      <th className="py-2.5 px-2 text-center">A</th>
                      <th className="py-2.5 px-2 text-center">Logged</th>
                      <th className="py-2.5 px-3 text-right">Monthly %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaedff]">
                    {facultyRows.map(r => (
                      <tr key={r.id} className="hover:bg-[#faf8ff]">
                        <td className="py-2 px-3 font-semibold text-[#131b2e] whitespace-nowrap">{r.name}</td>
                        <td className="py-2 px-2 text-[#434655] whitespace-nowrap">{r.designation}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#007d55]">{r.countP}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#004ac6]">{r.countOD}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#4648d4]">{r.countHD}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#b78103]">{r.countL}</td>
                        <td className="py-2 px-2 text-center font-bold text-[#ba1a1a]">{r.countA}</td>
                        <td className="py-2 px-2 text-center font-mono text-[#737686]">{r.totalLogged}</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#bdffdb] text-[#002113]">
                            {r.attendancePct}%
                          </span>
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
        <div className="p-3.5 sm:p-4 bg-[#faf8ff] border-t border-[#eaedff] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#737686]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#007d55] shrink-0" />
            <span className="truncate">
              {lastSavedAt ? `Last saved: ${lastSavedAt}` : 'Auto-saving all records locally'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <button
              type="button"
              onClick={saveAllData}
              className="h-9 px-3 bg-white hover:bg-[#f2f3ff] text-[#131b2e] border border-[#dae2fd] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <Save className="w-3.5 h-3.5 text-[#004ac6]" />
              <span>Save All</span>
            </button>

            <button
              type="button"
              onClick={exportFullDataBackup}
              className="h-9 px-3 bg-white hover:bg-[#f2f3ff] text-[#131b2e] border border-[#dae2fd] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-[#434655]" />
              <span>Backup JSON</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="h-9 px-3.5 bg-[#007d55] hover:bg-[#006644] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel Report</span>
            </button>

            <button
              type="button"
              onClick={handleExportPDF}
              className="h-9 px-3.5 bg-[#004ac6] hover:bg-[#1e3a8a] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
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
