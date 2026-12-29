import { UserRole } from '../types';
import { RolePermissions, getRolePermissions } from './permissions';

export const ADMIN_ONLY_TABS = new Set(['settings', 'branding', 'sync']);

export function isAdminRole(role: UserRole): boolean {
  return role === 'Super Admin';
}

export interface AuthSetupStatus {
  adminEnvConfigured: boolean;
  adminClaimed: boolean;
  needsAdminSetup: boolean;
  envRoles: Record<UserRole, boolean>;
  customRoles: Record<UserRole, boolean>;
}

export interface ServerLoginResult {
  ok: boolean;
  token?: string;
  role?: UserRole;
  identifier?: string;
  permissions?: RolePermissions;
  setupStatus?: AuthSetupStatus;
  error?: string;
}

export async function fetchAuthSetupStatus(): Promise<AuthSetupStatus | null> {
  try {
    const res = await fetch('/api/auth/setup-status');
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
    const res = await fetch('/api/auth/setup-admin', {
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
    const res = await fetch('/api/auth/role-passwords', {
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

export interface ServerAccountInfo {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  status: 'active' | 'deactivated';
  linkedEntityId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export async function loginWithServer(
  arg1: string,
  arg2: string,
  arg3?: string
): Promise<ServerLoginResult> {
  // Supports both direct (identifier, password) and legacy (role, identifier, password)
  let identifier: string;
  let password: string;
  let role: UserRole | undefined;

  if (typeof arg3 === 'string') {
    role = arg1 as UserRole;
    identifier = arg2;
    password = arg3;
  } else {
    identifier = arg1;
    password = arg2;
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: identifier.trim(), password, role }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data?.token) {
      const resolvedRole: UserRole = data.user?.role || role || 'Super Admin';
      return {
        ok: true,
        token: data.token,
        role: resolvedRole,
        identifier: data.user?.identifier || identifier.trim(),
        permissions: data.permissions || getRolePermissions(resolvedRole),
      };
    }
    return {
      ok: false,
      error: data?.error || 'Invalid credentials or unauthorized account. Please contact your institution administrator.',
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please check your network connection.',
    };
  }
}

export async function fetchAdminAccounts(token: string): Promise<ServerAccountInfo[]> {
  try {
    const res = await fetch('/api/admin/accounts', {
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

export async function createAdminAccount(
  token: string,
  payload: {
    name: string;
    email?: string;
    mobile?: string;
    role: UserRole;
    password: string;
    linkedEntityId?: string;
  }
): Promise<{ ok: boolean; account?: ServerAccountInfo; error?: string }> {
  try {
    const res = await fetch('/api/admin/accounts', {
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
    password?: string;
    linkedEntityId?: string;
  }
): Promise<{ ok: boolean; account?: ServerAccountInfo; error?: string }> {
  try {
    const res = await fetch(`/api/admin/accounts/${accountId}`, {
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
    const res = await fetch(`/api/admin/accounts/${accountId}`, {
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
    await fetch('/api/auth/logout', {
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
    const res = await fetch(url, {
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
    const res = await fetch('/api/attendance/records', {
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
    const res = await fetch('/api/attendance/student', {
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
    const res = await fetch('/api/attendance/student/bulk', {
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
    const res = await fetch('/api/attendance/student/sync-month', {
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
    const res = await fetch('/api/attendance/teacher', {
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
    const res = await fetch('/api/attendance/working-day', {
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

