import React from 'react';

export type AttendanceStatus = 'P' | 'A' | 'L' | 'HD';

export type ClassLevelCategory =
  | 'Pre-Primary / Kindergarten'
  | 'Primary (1-5)'
  | 'Middle School (6-8)'
  | 'Secondary (9-10)'
  | 'Higher Secondary (11-12)'
  | 'Undergraduate (UG)'
  | 'Postgraduate (PG)'
  | 'Doctorate (Ph.D)';

export interface AcademicClass {
  id: string;
  name: string; // e.g. 'Senior KG', 'Class 10-A', 'B.Tech (CSE)', 'Ph.D (Research)'
  category: ClassLevelCategory;
  section?: string;
  department?: string;
  roomNo?: string;
  mentorTeacherId?: string;
  mentorTeacherName?: string;
  capacity?: number;
  totalEnrolled?: number;
}

export interface SubjectItem {
  id: string;
  name: string; // e.g. 'Phonics & Numeracy', 'Mathematics', 'Data Structures', 'Research Methodology'
  code: string; // e.g. 'SKG-NUM', 'MATH-10', 'CSE-301', 'PHD-901'
  classCategory: ClassLevelCategory;
  specificClassName?: string; // e.g. 'Senior KG' or 'All Secondary' or 'Class 10-A'
  creditHours?: number;
  maxMarks: number;
  passMarks: number;
  teacherName?: string;
}

export interface Student {
  id: string;
  rollNo: string;
  name: string;
  classSec: string;
  gradeLevel: string; // e.g., 'Senior KG', '10-A', 'B.Tech (CSE)', 'Ph.D'
  parentName: string;
  parentRelation: 'Father' | 'Mother' | 'Guardian';
  parentPhone: string;
  parentWhatsApp: string;
  parentEmail?: string;
  studentPhone?: string;
  classId?: string;
  attendancePct: number;
  totalPresent: number;
  totalWorkingDays: number;
  todayStatus: AttendanceStatus;
  note?: string;
  avatarUrl: string;
  dob?: string;
  bloodGroup?: string;
  address?: string;
  academicYear?: string;
  excludedFromExams?: string[]; // IDs or codes of exams student is removed/excluded from
  monthlyAttendanceHistory?: {
    [dateStr: string]: {
      status: AttendanceStatus | 'S' | 'H';
      statusLabel?: 'Present' | 'Absent' | 'Sunday' | 'Holiday' | 'Leave' | 'Half-Day';
      dayName?: string;
      note?: string;
      updatedBy?: string;
      updatedByRole?: UserRole;
      timestamp?: string;
    };
  };
  marks: {
    ut1?: { math: number; sci: number; eng: number; [key: string]: number | undefined };
    ut2: { math: number; sci: number; eng: number; [key: string]: number | undefined };
    midTerm?: { math: number; sci: number; eng: number; [key: string]: number | undefined };
    finalExam?: { math: number; sci: number; eng: number; [key: string]: number | undefined };
    [examKey: string]: { [subjectKey: string]: number | undefined } | undefined;
  };
}

export interface FacultyAttendanceLog {
  id: string;
  teacherId: string;
  teacherName: string;
  date: string; // YYYY-MM-DD
  status: 'P' | 'A' | 'L' | 'HD' | 'OD'; // Present, Absent, Leave, Half Day, On Duty
  inTime?: string; // Entry Time e.g. 08:30 AM
  outTime?: string; // Exit Time e.g. 04:00 PM
  workingHours?: string; // e.g. 7.5 hrs
  shiftName?: string; // Morning / Day / Evening
  academicYear?: string;
  authorizedByPrincipal: boolean;
  principalName?: string;
  principalNote?: string;
  timestamp: string;
}

export interface StudentAttendanceLog {
  id: string; // slog-${studentId}-${date}
  studentId: string;
  studentName: string;
  rollNo: string;
  className: string;
  section: string;
  classSec: string;
  month: number; // 1-12
  year: number;
  date: string; // YYYY-MM-DD
  dayNumber: number; // 1-31
  dayName: string; // Monday..Sunday
  rawCode?: AttendanceStatus | 'S' | 'H' | 'NM';
  status: 'Present' | 'Absent' | 'Sunday' | 'Holiday' | 'Leave' | 'Half-Day' | 'Not Marked';
  recordedBy?: string;
  recordedByRole?: UserRole;
  note?: string;
  academicYear?: string;
  timestamp: string;
}

export interface StudentAttendanceHistoryMap {
  [dateStr: string]: {
    [studentId: string]: AttendanceStatus;
  };
}

export interface AttendanceAuditMeta {
  status: AttendanceStatus | 'OD';
  updatedBy: string;
  updatedByRole: UserRole;
  updatedAt: string;
  note?: string;
}

export interface StudentAttendanceAuditMap {
  [dateStr: string]: {
    [studentId: string]: AttendanceAuditMeta;
  };
}

export interface WorkingDayOverridesMap {
  [dateStr: string]: 'working' | 'holiday';
}

export interface FacultySalarySlip {
  teacherId: string;
  teacherName: string;
  designation: string;
  subject: string;
  monthYear: string;
  baseMonthlySalary: number;
  totalWorkingDays: number;
  presentDays: number;
  onDutyDays: number;
  halfDays: number;
  paidLeavesCount: number;
  unpaidAbsences: number;
  perDayRate: number;
  grossPayable: number;
  lopDeduction: number;
  dutyAllowance: number;
  netPayableSalary: number;
  isAuthorizedByPrincipal: boolean;
  principalApprovalDate?: string;
}

export interface Teacher {
  id: string;
  name: string;
  designation: string;
  subject: string;
  qualification: string;
  avatarUrl: string;
  phone: string;
  email: string;
  status: 'In Campus' | 'On Duty (Exam)' | 'On Leave' | 'Field Work';
  biometricCheckIn: string;
  scheduledOut: string;
  baseSalary: number; // Monthly base salary in institution currency
  leaveBalance: {
    cl: number; // Casual Leave
    sl: number; // Sick Leave
    el: number; // Earned Leave
  };
  classesAssigned: string[];
  department?: string;
  monthlyAttendanceHistory?: {
    [dateStr: string]: {
      status: 'P' | 'A' | 'L' | 'HD' | 'OD';
      note?: string;
      authorized: boolean;
      authorizedBy?: string;
      timestamp?: string;
    };
  };
}

export interface CurriculumChapter {
  id: string;
  unitNumber: number;
  name: string;
  allottedPeriods: number;
  completedPeriods: number;
  status: 'Not Started' | 'In Progress' | 'Completed';
  completionDate?: string;
  scheduledDate?: string;
  lessonNotes: string;
  assignedHomework: string;
  prerequisites?: string;
}

export interface SubjectSyllabus {
  subject: string;
  gradeLevel: string; // e.g., 'Senior KG', '10-A', 'B.Tech (CSE)', 'Ph.D'
  teacherName: string;
  teacherQualification: string;
  overallCompletion: number;
  targetMidTerm: number;
  periodsHeld: number;
  totalPeriods: number;
  totalChapters: number;
  completedChapters: number;
  statusText: 'Ahead of Schedule' | 'On Track' | 'Behind Schedule' | 'Critical Lag';
  chapters: CurriculumChapter[];
}

export interface WebhookLog {
  id: string;
  timestamp: string;
  event: string;
  source: string;
  status: '200 OK' | 'Error';
  responseTimeMs: number;
  payloadSummary: string;
}

export interface InstitutionProfile {
  id: string;
  name: string;
  shortName: string;
  category: 'School' | 'College' | 'University' | 'Academy';
  tagline: string;
  affiliationCode: string;
  boardName: string; // e.g. "CBSE", "ICSE", "State Board", "NAAC / UGC Autonomous"
  logoUrl: string;
  stampUrl?: string;
  principalName: string;
  principalDesignation: 'Principal' | 'Dean' | 'Director' | 'Headmaster' | 'President';
  principalEmail: string;
  principalWhatsApp: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  academicSession: string;
  primaryColor: string;
  accentColor: string;
  defaulterThreshold: number;
  currencySymbol: string;
  whatsappTemplate?: string;
}

export interface DispatchModalConfig {
  isOpen: boolean;
  title: string;
  defaultFormat: 'pdf' | 'excel' | 'sheets';
  defaultRecipientType: 'principal' | 'parent' | 'all-parents';
  targetStudent?: Student;
  targetClass?: string;
  reportCategory:
    | 'student-report'
    | 'attendance-register'
    | 'marks-ledger'
    | 'marks-summary'
    | 'faculty-summary'
    | 'faculty-payslip'
    | 'syllabus-progress'
    | 'syllabus-audit'
    | 'fee-receipt'
    | 'fee-defaulters'
    | 'master-audit';
}

export type UserRole = 'Super Admin' | 'Principal' | 'Teacher / Faculty' | 'Student' | 'Parent';

export interface AcademicSession {
  id: string;
  name: string; // e.g. "2026-2027", "2025-2026", "2027-2028"
  termName?: string; // e.g. "Annual Session", "Semester 1", "Term 2"
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'Active' | 'Upcoming' | 'Archived';
  description?: string;
}

export type ActiveTab = 
  | 'dashboard' 
  | 'attendance' 
  | 'fees'
  | 'syllabus' 
  | 'exams' 
  | 'calendar'
  | 'notices'
  | 'sync' 
  | 'students' 
  | 'teachers' 
  | 'access'
  | 'branding'
  | 'settings'
  | 'login';

export type FirestoreRole = 'admin' | 'teacher' | 'parent' | 'student';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface TeacherRbacPermissions {
  canAddStudents: boolean;
  canEditAttendance: boolean;
  canEditMarks: boolean;
  canPostNotices: boolean;
  canManageFees: boolean;
}

export interface StaffAccessPermissions {
  canAddStudents: boolean;
  canEditAttendance: boolean;
  canEditMarks: boolean;
  canPostNotices: boolean;
  canManageFees: boolean;
  canManageSyllabus: boolean;
  canManageTimetable: boolean;
  canManageFaculty: boolean;
  canManageCalendar: boolean;
}

export interface SharedPhoneProfile {
  id: string;
  role: FirestoreRole;
  displayName: string;
  studentId?: string;
  classId?: string;
  className?: string;
}

export interface AuthorizedPhoneDoc {
  phoneNumber: string;
  email?: string;
  displayName: string;
  primaryRole: FirestoreRole;
  status: 'active' | 'deactivated';
  profiles: SharedPhoneProfile[];
  assignedClassIds: string[];
  linkedStudentIds: string[];
  linkedClassIds: string[];
  permissions: TeacherRbacPermissions;
  updatedAt?: unknown;
  updatedByPhone: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorPhone: string;
  actorRole: 'admin' | 'teacher';
  action: string;
  targetPath: string;
  details: string;
  createdAtLabel?: string;
  createdAtMs?: number;
}

export interface HomeworkAssignmentDoc {
  id: string;
  classId: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  postedByName: string;
  postedByPhone: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: 'holiday' | 'sunday' | 'exam' | 'event' | 'ptm' | 'fee-due';
  description?: string;
  isGazetted?: boolean;
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  category: 'Urgent' | 'Fees' | 'Holiday' | 'Exams' | 'PTM' | 'General';
  targetAudience: 'All Parents' | 'Class-Specific' | 'All Teachers' | 'All Students' | string;
  targetClass?: string;
  targetGroupId?: string;
  targetGroupName?: string;
  priority: 'Normal' | 'High' | 'Urgent';
  publishedAt: string;
  publishedBy: string;
  isPinned?: boolean;
  broadcastSent?: boolean;
  broadcastRecipientsCount?: number;
  academicYear?: string;
}

export interface BroadcastGroup {
  id: string;
  name: string; // e.g. "Class 10-A Science Batch", "Bus Route #4 Parents", "Hostel Residents", "Sports Club"
  category: 'Class Group' | 'Transport' | 'Hostel' | 'Sports & Activities' | 'Academic Batch' | 'PTA Council' | 'Custom';
  description?: string;
  targetClass?: string; // e.g. "Class 10-A" or "ALL"
  memberStudentIds: string[]; // List of Student IDs
  academicYear?: string;
  createdAt: string;
}

export interface CustomExam {
  id: string;
  name: string;
  code: string;
  maxMarksPerSubject: number;
  startDate?: string;
  endDate?: string;
  academicYear?: string;
  excludedStudentIds?: string[];
}

export interface LiveSession {
  id: string;
  title: string;
  className: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  scheduledTime: string;
  status: 'live' | 'scheduled' | 'ended';
  roomId: string;
  attendeeStudentIds: string[]; // Auto-marked present when joining!
  isRecording: boolean;
  recordingUrl?: string;
  durationMinutes?: number;
  academicYear: string;
  chapterTopic?: string;
}

export interface LiveRecording {
  id: string;
  sessionId: string;
  title: string;
  className: string;
  subject: string;
  teacherName: string;
  date: string;
  duration: string; // e.g. '45 mins'
  videoUrl: string;
  thumbnailUrl?: string;
  chapterTopic: string;
  sizeMb: number;
  academicYear: string;
  downloadsCount?: number;
}

export interface StaffShift {
  id: string;
  teacherId: string;
  teacherName: string;
  shiftType: 'Morning Shift' | 'Day Shift' | 'Evening / Lab Shift';
  scheduledIn: string; // e.g. '08:00 AM'
  scheduledOut: string; // e.g. '03:30 PM'
  roomAssigned: string;
  dayOfWeek: string;
}

export interface FeeStructure {
  id: string;
  className: string;
  category: ClassLevelCategory;
  tuitionFee: number;
  labActivityFee: number;
  examFee: number;
  transportFee: number;
  totalAnnualFee: number;
  frequency: 'Annual' | 'Quarterly' | 'Semester';
}

export interface FeePaymentTransaction {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  classSec: string;
  amount: number;
  paymentMode: 'Cash' | 'UPI' | 'Net Banking' | 'Cheque';
  transactionRef: string;
  date: string;
  receivedBy: string;
  note?: string;
  academicYear?: string;
}

export interface StudentFeeDetails {
  studentId: string;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
  status: 'Paid' | 'Partial' | 'Overdue';
  lastPaymentDate?: string;
  lastPaymentMode?: string;
}

export type TeacherLeaveType =
  | 'Casual Leave (CL)'
  | 'Sick Leave (SL)'
  | 'Earned Leave (EL)'
  | 'Half Day (HD)'
  | 'On Duty (OD)';

export interface TeacherLeaveApplication {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherSubject: string;
  leaveType: TeacherLeaveType;
  fromDate: string;
  toDate: string;
  daysCount: number;
  reason: string;
  substituteTeacherName?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedAt: string;
  reviewedBy?: string;
  principalRemarks?: string;
  reviewedAt?: string;
}
