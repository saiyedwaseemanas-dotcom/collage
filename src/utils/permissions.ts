import { ActiveTab, StaffAccessPermissions, TeacherRbacPermissions, UserRole } from '../types';

export interface RolePermissions {
  readOnly: boolean;
  canEditData: boolean;
  canManageStudents: boolean;
  canManageAttendance: boolean;
  canManageMarks: boolean;
  canManageFees: boolean;
  canManageNotices: boolean;
  canManageSyllabus: boolean;
  canManageTimetable: boolean;
  canManageFaculty: boolean;
  canManageCalendar: boolean;
  canManageSettings: boolean;
  canManageBranding: boolean;
  canSyncSheets: boolean;
  canSendMessages: boolean;
  canUploadOrDelete: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  'Super Admin': {
    readOnly: false,
    canEditData: true,
    canManageStudents: true,
    canManageAttendance: true,
    canManageMarks: true,
    canManageFees: true,
    canManageNotices: true,
    canManageSyllabus: true,
    canManageTimetable: true,
    canManageFaculty: true,
    canManageCalendar: true,
    canManageSettings: true,
    canManageBranding: true,
    canSyncSheets: true,
    canSendMessages: true,
    canUploadOrDelete: true,
  },
  Principal: {
    readOnly: false,
    canEditData: true,
    canManageStudents: true,
    canManageAttendance: true,
    canManageMarks: true,
    canManageFees: true,
    canManageNotices: true,
    canManageSyllabus: true,
    canManageTimetable: true,
    canManageFaculty: true,
    canManageCalendar: true,
    canManageSettings: false,
    canManageBranding: false,
    canSyncSheets: false,
    canSendMessages: true,
    canUploadOrDelete: true,
  },
  'Teacher / Faculty': {
    readOnly: false,
    canEditData: true,
    canManageStudents: false,
    canManageAttendance: true,
    canManageMarks: true,
    canManageFees: false,
    canManageNotices: true,
    canManageSyllabus: true,
    canManageTimetable: true,
    canManageFaculty: false,
    canManageCalendar: false,
    canManageSettings: false,
    canManageBranding: false,
    canSyncSheets: false,
    canSendMessages: true,
    canUploadOrDelete: false,
  },
  Student: {
    readOnly: true,
    canEditData: false,
    canManageStudents: false,
    canManageAttendance: false,
    canManageMarks: false,
    canManageFees: false,
    canManageNotices: false,
    canManageSyllabus: false,
    canManageTimetable: false,
    canManageFaculty: false,
    canManageCalendar: false,
    canManageSettings: false,
    canManageBranding: false,
    canSyncSheets: false,
    canSendMessages: false,
    canUploadOrDelete: false,
  },
  Parent: {
    readOnly: true,
    canEditData: false,
    canManageStudents: false,
    canManageAttendance: false,
    canManageMarks: false,
    canManageFees: false,
    canManageNotices: false,
    canManageSyllabus: false,
    canManageTimetable: false,
    canManageFaculty: false,
    canManageCalendar: false,
    canManageSettings: false,
    canManageBranding: false,
    canSyncSheets: false,
    canSendMessages: false,
    canUploadOrDelete: false,
  },
};

export function getRolePermissions(role: UserRole): RolePermissions {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.Student;
}

export const DEFAULT_TEACHER_STAFF_PERMISSIONS: StaffAccessPermissions = {
  canAddStudents: false,
  canEditAttendance: true,
  canEditMarks: true,
  canPostNotices: true,
  canManageFees: false,
  canManageSyllabus: true,
  canManageTimetable: true,
  canManageFaculty: false,
  canManageCalendar: false,
};

export const DEFAULT_PRINCIPAL_STAFF_PERMISSIONS: StaffAccessPermissions = {
  canAddStudents: true,
  canEditAttendance: true,
  canEditMarks: true,
  canPostNotices: true,
  canManageFees: true,
  canManageSyllabus: true,
  canManageTimetable: true,
  canManageFaculty: true,
  canManageCalendar: true,
};

export function buildTeacherPermissions(rbac: TeacherRbacPermissions): RolePermissions {
  const anyEdit =
    rbac.canAddStudents ||
    rbac.canEditAttendance ||
    rbac.canEditMarks ||
    rbac.canPostNotices ||
    rbac.canManageFees;
  return {
    readOnly: !anyEdit,
    canEditData: anyEdit,
    canManageStudents: Boolean(rbac.canAddStudents),
    canManageAttendance: Boolean(rbac.canEditAttendance),
    canManageMarks: Boolean(rbac.canEditMarks),
    canManageFees: Boolean(rbac.canManageFees),
    canManageNotices: Boolean(rbac.canPostNotices),
    canManageSyllabus: true,
    canManageTimetable: true,
    canManageFaculty: false,
    canManageCalendar: false,
    canManageSettings: false,
    canManageBranding: false,
    canSyncSheets: false,
    canSendMessages: Boolean(rbac.canPostNotices),
    canUploadOrDelete: false,
  };
}

export function isViewOnlyRole(role: UserRole): boolean {
  return role === 'Student' || role === 'Parent';
}

export function isStaffRole(role: UserRole): boolean {
  return role === 'Super Admin' || role === 'Principal' || role === 'Teacher / Faculty';
}

export const DEFAULT_TEACHER_PERMISSIONS: TeacherRbacPermissions = {
  canAddStudents: false,
  canEditAttendance: true,
  canEditMarks: true,
  canPostNotices: true,
  canManageFees: false,
};

export const FULL_ADMIN_PERMISSIONS: TeacherRbacPermissions = {
  canAddStudents: true,
  canEditAttendance: true,
  canEditMarks: true,
  canPostNotices: true,
  canManageFees: true,
};

export const READONLY_PERMISSIONS: TeacherRbacPermissions = {
  canAddStudents: false,
  canEditAttendance: false,
  canEditMarks: false,
  canPostNotices: false,
  canManageFees: false,
};

export function toClassId(classNameOrId: string): string {
  return classNameOrId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'class-10-a';
}

export function sanitizeRecordId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function rbacRoleToAppRole(role: string): UserRole {
  if (role === 'admin' || role === 'Super Admin') return 'Super Admin';
  if (role === 'Principal' || role === 'principal') return 'Principal';
  if (role === 'teacher' || role === 'Teacher / Faculty') return 'Teacher / Faculty';
  if (role === 'parent' || role === 'Parent') return 'Parent';
  return 'Student';
}

export type PortalSectionId =
  | 'overview'
  | 'profile'
  | 'attendance'
  | 'marks'
  | 'report-card'
  | 'fees'
  | 'notices'
  | 'homework'
  | 'timetable'
  | 'teachers'
  | 'updates';

export const ALLOWED_TABS_BY_ROLE: Record<UserRole, Set<ActiveTab>> = {
  'Super Admin': new Set<ActiveTab>([
    'dashboard', 'access', 'students', 'teachers', 'attendance', 'fees',
    'calendar', 'notices', 'syllabus', 'exams', 'sync', 'branding', 'settings', 'login',
  ]),
  Principal: new Set<ActiveTab>([
    'dashboard', 'access', 'students', 'teachers', 'attendance', 'fees',
    'calendar', 'notices', 'syllabus', 'exams', 'login',
  ]),
  'Teacher / Faculty': new Set<ActiveTab>([
    'dashboard', 'students', 'teachers', 'attendance', 'fees',
    'calendar', 'notices', 'syllabus', 'exams', 'login',
  ]),
  Student: new Set<ActiveTab>(['dashboard', 'login']),
  Parent: new Set<ActiveTab>(['dashboard', 'login']),
};

export interface TimetableSlot {
  period: string;
  time: string;
  monday: string;
  tuesday: string;
  wednesday: string;
  thursday: string;
  friday: string;
}

export const CLASS_TIMETABLE: TimetableSlot[] = [
  { period: 'Period 1', time: '08:15 – 09:00', monday: 'Mathematics', tuesday: 'Science', wednesday: 'English', thursday: 'Mathematics', friday: 'Computer Sci.' },
  { period: 'Period 2', time: '09:00 – 09:45', monday: 'Science', tuesday: 'English', wednesday: 'Mathematics', thursday: 'Social Studies', friday: 'Science' },
  { period: 'Period 3', time: '09:45 – 10:30', monday: 'English', tuesday: 'Mathematics', wednesday: 'Hindi / 2nd Lang', thursday: 'Science', friday: 'Mathematics' },
  { period: 'Break', time: '10:30 – 10:50', monday: 'Short Recess', tuesday: 'Short Recess', wednesday: 'Short Recess', thursday: 'Short Recess', friday: 'Short Recess' },
  { period: 'Period 4', time: '10:50 – 11:35', monday: 'Social Studies', tuesday: 'Computer Sci.', wednesday: 'Science', thursday: 'English', friday: 'Social Studies' },
  { period: 'Period 5', time: '11:35 – 12:20', monday: 'Hindi / 2nd Lang', tuesday: 'Social Studies', wednesday: 'Physics Lab', thursday: 'Hindi / 2nd Lang', friday: 'English' },
  { period: 'Period 6', time: '12:20 – 01:05', monday: 'Computer Sci.', tuesday: 'Library / Reading', wednesday: 'Sports / P.E.', thursday: 'Art & Activity', friday: 'Mentoring' },
];
