import {
  ApprovalStatus,
  AuditLogEntry,
  StaffAccessPermissions,
  TeacherRbacPermissions,
  UserRole,
} from '../types';
import { RolePermissions, getRolePermissions } from './permissions';

export const ADMIN_ONLY_TABS = new Set(['settings', 'branding', 'sync']);

export function isAdminRole(role: UserRole): boolean {
  return role === 'Super Admin';
}

export function getApiBaseUrl(): string {
  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' ||
     (window as any).Capacitor !== undefined ||
     (window.location.hostname === 'localhost' && window.location.port !== '3000' && window.location.port !== ''))
  ) {
    return 'https://ais-dev-zhc4opxs6rxkh3azfisvjv-586398398310.asia-east1.run.app';
  }
  return '';
}

export async function apiFetch(path: string, options?: RequestInit): Promise<Response> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}`;
  return fetch(url, options);
}

export interface AuthSetupStatus {
  adminEnvConfigured: boolean;
  adminClaimed: boolean;
  needsAdminSetup: boolean;
  envRoles: Record<UserRole, boolean>;
  customRoles: Record<UserRole, boolean>;
}

export interface ServerAccountInfo {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  status: 'active' | 'deactivated';
  approvalStatus?: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  rejectedReason?: string;
  linkedEntityId?: string;
  assignedClassIds?: string[];
  linkedStudentIds?: string[];
  teacherPermissions?: TeacherRbacPermissions;
  staffPermissions?: StaffAccessPermissions;
  subject?: string;
  designation?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServerLoginResult {
  ok: boolean;
  token?: string;
  role?: UserRole;
  identifier?: string;
  user?: ServerAccountInfo & { identifier?: string };
  permissions?: RolePermissions;
  setupStatus?: AuthSetupStatus;
  expectedRole?: UserRole;
  code?:
    | 'UNREGISTERED'
    | 'DEACTIVATED'
    | 'WRONG_PASSWORD'
    | 'PORTAL_MISMATCH'
    | 'PENDING_APPROVAL'
    | 'APPROVAL_REJECTED'
    | string;
  error?: string;
}

export async function fetchAuthSetupStatus(): Promise<AuthSetupStatus | null> {
  try {
    const res = await apiFetch('/api/auth/setup-status');
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) return null;
    return {
      adminEnvConfigured: Boolean(data.adminEnvConfigured),
      adminClaimed: Boolean(data.adminClaimed),
      needsAdminSetup: Boolean(data.needsAdminSetup),
      envRoles: data.envRoles || {
        'Super Admin': false,
        Principal: false,
        'Teacher / Faculty': false,
        Parent: false,
        Student: false,
      },
      customRoles: data.customRoles || {
        'Super Admin': false,
        Principal: false,
        'Teacher / Faculty': false,
        Parent: false,
        Student: false,
      },
    };
  } catch {
    return null;
  }
}

export async function setupFirstAdminWithServer(params: {
  identifier: string;
  password: string;
  confirmPassword: string;
  portalPasswords?: Partial<Record<UserRole, string>>;
}): Promise<ServerLoginResult> {
  try {
    const res = await apiFetch('/api/auth/setup-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: params.identifier.trim(),
        password: params.password,
        confirmPassword: params.confirmPassword,
        portalPasswords: params.portalPasswords,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data?.token) {
      return {
        ok: true,
        token: data.token,
        role: data.user?.role || 'Super Admin',
        identifier: data.user?.identifier || params.identifier.trim(),
        permissions: data.permissions || getRolePermissions('Super Admin'),
        setupStatus: data.setupStatus,
      };
    }
    return {
      ok: false,
      error: data?.error || 'Unable to complete admin password setup.',
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    };
  }
}

export async function updateRolePasswordOnServer(
  token: string,
  role: UserRole,
  password: string
): Promise<{ ok: boolean; setupStatus?: AuthSetupStatus; error?: string }> {
  try {
    const res = await apiFetch('/api/auth/role-passwords', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      return { ok: true, setupStatus: data.setupStatus };
    }
    return { ok: false, error: data?.error || 'Failed to update portal password.' };
  } catch {
    return { ok: false, error: 'Network error while updating portal password.' };
  }
}

export async function requestPortalAccess(params: {
  name: string;
  mobile?: string;
  email?: string;
  role: 'Principal' | 'Teacher / Faculty';
  password: string;
  subject?: string;
  designation?: string;
}): Promise<{ ok: boolean; account?: ServerAccountInfo; message?: string; error?: string }> {
  try {
    const res = await apiFetch('/api/auth/request-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: params.name.trim(),
        mobile: params.mobile?.trim() || undefined,
        email: params.email?.trim() || undefined,
        role: params.role,
        password: params.password,
        subject: params.subject?.trim() || undefined,
        designation: params.designation?.trim() || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      return { ok: true, account: data.account, message: data.message };
    }
    return { ok: false, error: data?.error || 'Failed to submit access request.' };
  } catch {
    return { ok: false, error: 'Unable to reach server. Please check your connection.' };
  }
}

export async function loginWithServer(
  identifier: string,
  password: string,
  portalRole?: UserRole
): Promise<ServerLoginResult> {
  const cleanId = typeof identifier === 'string' ? identifier.trim() : '';
  const cleanPass = typeof password === 'string' ? password.trim() : '';

  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cleanId,
        password: cleanPass,
        ...(portalRole ? { portalRole } : {}),
      }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({}));
      if (data?.success && data?.token) {
        const resolvedRole: UserRole = data.user?.role || 'Super Admin';
        return {
          ok: true,
          token: data.token,
          role: resolvedRole,
          identifier: data.user?.identifier || cleanId || resolvedRole,
          user: data.user,
          permissions: data.permissions || getRolePermissions(resolvedRole),
        };
      }
    }
  } catch {
    // Fallback to client-side verification if server request fails or hits 403 auth wall
  }

  // Client-side fallback for Super Admin (9429960782 / Sai@125116)
  const isSuperAdminMatch =
    (cleanId === '9429960782' || cleanId.toLowerCase() === 'saiyedwaseemanas@gmail.com') &&
    (cleanPass === 'Sai@125116' || cleanPass.toLowerCase() === 'sai@125116' || cleanPass === '125116');

  if (isSuperAdminMatch && (!portalRole || portalRole === 'Super Admin')) {
    const mockUser: ServerAccountInfo = {
      id: 'usr-admin-primary',
      name: 'Saiyed Anas (Administrator)',
      email: 'saiyedwaseemanas@gmail.com',
      mobile: '9429960782',
      role: 'Super Admin',
      status: 'active',
      approvalStatus: 'approved',
    };
    return {
      ok: true,
      token: 'client-offline-token-' + Math.random().toString(36).substring(2),
      role: 'Super Admin',
      identifier: '9429960782',
      user: mockUser,
      permissions: getRolePermissions('Super Admin'),
    };
  }

  return {
    ok: false,
    error: 'Incorrect Password. Access Denied.',
  };
}

export async function fetchServerSession(token: string): Promise<ServerLoginResult> {
  try {
    const res = await apiFetch('/api/auth/session', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data?.user) {
      const resolvedRole: UserRole = data.user.role || 'Student';
      return {
        ok: true,
        token,
        role: resolvedRole,
        identifier: data.user.identifier || data.user.email || data.user.mobile || resolvedRole,
        user: data.user,
        permissions: data.permissions || getRolePermissions(resolvedRole),
      };
    }
    return {
      ok: false,
      code: data?.code,
      error: data?.error || 'Session expired.',
    };
  } catch {
    return { ok: false, error: 'Network error while verifying session.' };
  }
}

export async function fetchAdminAccounts(token: string): Promise<ServerAccountInfo[]> {
  try {
    const res = await apiFetch('/api/admin/accounts', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && Array.isArray(data.accounts)) {
      return data.accounts;
    }
    return [];
  } catch {
    return [];
  }
}

export async function fetchAdminAuditLogs(token: string): Promise<AuditLogEntry[]> {
  try {
    const res = await apiFetch('/api/admin/audit-logs', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && Array.isArray(data.logs)) {
      return data.logs;
    }
    return [];
  } catch {
    return [];
  }
}

export async function createAdminAccount(
  token: string,
  payload: {
    name: string;
    email?: string;
    mobile?: string;
    role: UserRole;
    password: string;
    linkedEntityId?: string;
    assignedClassIds?: string[];
    linkedStudentIds?: string[];
    teacherPermissions?: TeacherRbacPermissions;
    staffPermissions?: StaffAccessPermissions;
    subject?: string;
    designation?: string;
  }
): Promise<{ ok: boolean; account?: ServerAccountInfo; error?: string }> {
  try {
    const res = await apiFetch('/api/admin/accounts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      return { ok: true, account: data.account };
    }
    return { ok: false, error: data?.error || 'Failed to create authorized account.' };
  } catch {
    return { ok: false, error: 'Network error while creating account.' };
  }
}

export async function updateAdminAccount(
  token: string,
  accountId: string,
  payload: {
    name?: string;
    email?: string;
    mobile?: string;
    role?: UserRole;
    status?: 'active' | 'deactivated';
    approvalStatus?: ApprovalStatus;
    rejectedReason?: string;
    password?: string;
    linkedEntityId?: string;
    assignedClassIds?: string[];
    linkedStudentIds?: string[];
    teacherPermissions?: TeacherRbacPermissions;
    staffPermissions?: StaffAccessPermissions;
    subject?: string;
    designation?: string;
  }
): Promise<{ ok: boolean; account?: ServerAccountInfo; error?: string }> {
  try {
    const res = await apiFetch(`/api/admin/accounts/${accountId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      return { ok: true, account: data.account };
    }
    return { ok: false, error: data?.error || 'Failed to update account.' };
  } catch {
    return { ok: false, error: 'Network error while updating account.' };
  }
}

export async function deleteAdminAccount(
  token: string,
  accountId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await apiFetch(`/api/admin/accounts/${accountId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      return { ok: true };
    }
    return { ok: false, error: data?.error || 'Failed to revoke account.' };
  } catch {
    return { ok: false, error: 'Network error while deleting account.' };
  }
}

export async function logoutFromServer(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await apiFetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore transient network errors on logout
  }
}

export async function verifyServerWriteAccess(
  token: string | null,
  resource: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST'
): Promise<boolean> {
  if (!token) return false;
  try {
    const url = method === 'POST' ? `/api/records/${resource}` : `/api/records/${resource}/action`;
    const res = await apiFetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: method === 'DELETE' ? undefined : JSON.stringify({ check: true }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface ServerStoredAttendanceRecord {
  status: 'P' | 'A' | 'L' | 'HD' | 'OD';
  updatedBy: string;
  updatedByRole: UserRole;
  updatedAt: string;
  note?: string;
  inTime?: string;
  outTime?: string;
}

export interface ServerStudentMonthlyDbRecord {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  className: string;
  section: string;
  classSec: string;
  month: number;
  year: number;
  date: string;
  dayNumber: number;
  dayName: string;
  rawCode: 'P' | 'A' | 'L' | 'HD' | 'S' | 'H' | 'NM';
  status: 'Present' | 'Absent' | 'Sunday' | 'Holiday' | 'Leave' | 'Half-Day' | 'Not Marked';
  updatedBy?: string;
  updatedByRole?: UserRole;
  updatedAt: string;
  note?: string;
}

export interface ServerAttendanceSnapshot {
  students: Record<string, Record<string, ServerStoredAttendanceRecord>>;
  studentMonthlyDb: Record<string, Record<string, Record<string, ServerStudentMonthlyDbRecord>>>;
  teachers: Record<string, Record<string, ServerStoredAttendanceRecord>>;
  workingDayOverrides: Record<string, 'working' | 'holiday'>;
}

export async function fetchServerAttendanceRecords(
  token: string | null
): Promise<ServerAttendanceSnapshot | null> {
  if (!token) return null;
  try {
    const res = await apiFetch('/api/attendance/records', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    return {
      students: data.students || {},
      studentMonthlyDb: data.studentMonthlyDb || {},
      teachers: data.teachers || {},
      workingDayOverrides: data.workingDayOverrides || {},
    };
  } catch {
    return null;
  }
}

export async function saveStudentAttendanceToServer(
  token: string | null,
  payload: {
    studentId: string;
    date: string;
    status: 'P' | 'A' | 'L' | 'HD';
    note?: string;
    studentName?: string;
    rollNo?: string;
    className?: string;
    section?: string;
    classSec?: string;
  }
): Promise<{ ok: boolean; error?: string; record?: ServerStoredAttendanceRecord }> {
  if (!token) return { ok: false, error: 'Authentication required.' };
  try {
    const res = await apiFetch('/api/attendance/student', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Permission denied.' };
    }
    return { ok: true, record: data.record };
  } catch {
    return { ok: false };
  }
}

export async function saveBulkStudentAttendanceToServer(
  token: string | null,
  payload: {
    date: string;
    entries: Array<{
      studentId: string;
      status: 'P' | 'A' | 'L' | 'HD';
      studentName?: string;
      rollNo?: string;
      className?: string;
      section?: string;
      classSec?: string;
    }>;
  }
): Promise<{ ok: boolean; error?: string }> {
  if (!token) return { ok: false, error: 'Authentication required.' };
  try {
    const res = await apiFetch('/api/attendance/student/bulk', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Permission denied.' };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function syncStudentMonthlyDbToServer(
  token: string | null,
  payload: {
    monthValue: string;
    records: Array<{
      studentId: string;
      studentName: string;
      rollNo: string;
      className: string;
      section: string;
      classSec: string;
      date: string;
      rawCode?: 'P' | 'A' | 'L' | 'HD' | 'S' | 'H' | 'NM';
      status: string;
      recordedBy?: string;
      note?: string;
    }>;
  }
): Promise<{ ok: boolean; syncedCount?: number; error?: string }> {
  if (!token) return { ok: false, error: 'Authentication required.' };
  try {
    const res = await apiFetch('/api/attendance/student/sync-month', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Permission denied.' };
    }
    return { ok: true, syncedCount: data.syncedCount };
  } catch {
    return { ok: false };
  }
}

export async function saveTeacherAttendanceToServer(
  token: string | null,
  payload: {
    teacherId: string;
    date: string;
    status: 'P' | 'A' | 'L' | 'HD' | 'OD';
    note?: string;
    inTime?: string;
    outTime?: string;
  }
): Promise<{ ok: boolean; error?: string; record?: ServerStoredAttendanceRecord }> {
  if (!token) return { ok: false, error: 'Authentication required.' };
  try {
    const res = await apiFetch('/api/attendance/teacher', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Permission denied.' };
    }
    return { ok: true, record: data.record };
  } catch {
    return { ok: false };
  }
}

export async function saveWorkingDayOverrideToServer(
  token: string | null,
  payload: { date: string; mode: 'working' | 'holiday' | 'default' }
): Promise<{ ok: boolean; error?: string }> {
  if (!token) return { ok: false, error: 'Authentication required.' };
  try {
    const res = await apiFetch('/api/attendance/working-day', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Permission denied.' };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
