import { UserRole } from '../types';
import { RolePermissions, getRolePermissions } from './permissions';

export const ADMIN_ONLY_TABS = new Set(['settings', 'branding', 'sync']);

// SHA-256 hashes only — no plaintext access keys stored or shown in UI
const ROLE_PASSWORD_HASHES: Record<UserRole, string[]> = {
  'Super Admin': [
    'aae739002d9a684bd398068efe578b284e5139345a499a2423d166ca7fb83517',
    '3a7948d0a34cba56c410184d81aeec2c1f74fb0cfc3e29c2a533f09052a0d367',
  ],
  Principal: [
    'db51ce95e8ca88d8c6e6adf3fa2b6ed65f5d2e380d96527d6ecb681b035f86a1',
    '3a7948d0a34cba56c410184d81aeec2c1f74fb0cfc3e29c2a533f09052a0d367',
  ],
  'Teacher / Faculty': [
    '039cb8da89d8e0cba460e45313a9430c55e40bab2d87f7a15e4afb97e4739f61',
    '3a7948d0a34cba56c410184d81aeec2c1f74fb0cfc3e29c2a533f09052a0d367',
  ],
  Parent: [
    '9ccb3bb1083375ecc1df76f9a187b00d3f580822588aa2172c56d254a7939eba',
    '3a7948d0a34cba56c410184d81aeec2c1f74fb0cfc3e29c2a533f09052a0d367',
  ],
  Student: [
    'fa102ef0b9724547476c9f1c86d444f702b6d75b083f890366021978fa3c375b',
    '3a7948d0a34cba56c410184d81aeec2c1f74fb0cfc3e29c2a533f09052a0d367',
  ],
};

// Pure-JS fallback for non-secure contexts where crypto.subtle may be unavailable
function sha256HexFallback(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n: number, b: number) => (n >>> b) | (n << (32 - b));

  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map(n => n.toString(16).padStart(8, '0'))
    .join('');
}

export async function hashSecret(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256HexFallback(input);
}

export async function verifyPortalPassword(role: UserRole, rawPassword: string): Promise<boolean> {
  const trimmed = rawPassword.trim();
  if (!trimmed) return false;
  const candidateHash = await hashSecret(trimmed);
  const allowed = ROLE_PASSWORD_HASHES[role] || [];
  return allowed.includes(candidateHash);
}

export function isAdminRole(role: UserRole): boolean {
  return role === 'Super Admin';
}

export interface ServerLoginResult {
  ok: boolean;
  token?: string;
  role?: UserRole;
  identifier?: string;
  permissions?: RolePermissions;
  error?: string;
}

export async function loginWithServer(
  role: UserRole,
  identifier: string,
  password: string
): Promise<ServerLoginResult> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, identifier: identifier.trim(), password }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data?.token) {
      return {
        ok: true,
        token: data.token,
        role: data.user?.role || role,
        identifier: data.user?.identifier || identifier.trim(),
        permissions: data.permissions || getRolePermissions(role),
      };
    }
    return {
      ok: false,
      error: data?.error || 'Access denied. Invalid credentials for the selected portal.',
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    };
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

