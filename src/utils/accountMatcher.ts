import { InstitutionProfile, Student, Teacher, UserRole } from '../types';

export function normalizeDigits(val?: string): string {
  return (val || '').replace(/\D/g, '');
}

function phoneMatches(storedPhone: string | undefined, queryDigits: string): boolean {
  if (!storedPhone || queryDigits.length < 6) return false;
  const storedDigits = normalizeDigits(storedPhone);
  if (!storedDigits) return false;
  if (storedDigits === queryDigits) return true;
  if (storedDigits.length >= 10 && queryDigits.length >= 10) {
    return storedDigits.slice(-10) === queryDigits.slice(-10);
  }
  return storedDigits.endsWith(queryDigits) || storedDigits.includes(queryDigits);
}

const GENERIC_ROLE_QUERIES = new Set([
  'super admin',
  'admin',
  'principal',
  'teacher',
  'teacher / faculty',
  'faculty',
  'parent',
  'student',
]);

export function matchStudentAccount(students: Student[], query?: string): Student | null {
  if (students.length === 0) return null;
  const raw = (query || '').trim();
  const q = raw.toLowerCase();
  if (!q || GENERIC_ROLE_QUERIES.has(q)) return null;

  const digits = normalizeDigits(raw);

  // 1. Exact identifier match: ID, Roll No, or Parent Email
  const exactId = students.find(
    s =>
      s.id.toLowerCase() === q ||
      s.rollNo.toLowerCase() === q ||
      (s.parentEmail || '').toLowerCase() === q
  );
  if (exactId) return exactId;

  // 2. Phone / WhatsApp match (requires >= 6 digits so short roll numbers like "01" never collide)
  if (digits.length >= 6) {
    const byPhone = students.find(
      s => phoneMatches(s.parentPhone, digits) || phoneMatches(s.parentWhatsApp, digits)
    );
    if (byPhone) return byPhone;
  }

  // 3. Exact Student Name or Parent Name match
  const exactName = students.find(
    s => s.name.toLowerCase() === q || (s.parentName || '').toLowerCase() === q
  );
  if (exactName) return exactName;

  // 4. Partial Name / Roll / Email match (min 3 chars)
  if (q.length >= 3) {
    const partial = students.find(
      s =>
        s.name.toLowerCase().includes(q) ||
        (s.parentName || '').toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q)
    );
    if (partial) return partial;
  }

  return null;
}

export function matchParentStudents(students: Student[], query?: string): Student[] {
  const firstMatch = matchStudentAccount(students, query);
  if (!firstMatch) return [];

  const q = (query || '').trim().toLowerCase();
  const digits = normalizeDigits(query);

  // Group siblings sharing the same parent email, phone, or exact parent name
  const siblings = students.filter(s => {
    if (firstMatch.parentEmail && s.parentEmail && s.parentEmail.toLowerCase() === firstMatch.parentEmail.toLowerCase()) {
      return true;
    }
    if (digits.length >= 6 && (phoneMatches(s.parentPhone, digits) || phoneMatches(s.parentWhatsApp, digits))) {
      return true;
    }
    if (firstMatch.parentName && s.parentName && s.parentName.toLowerCase() === firstMatch.parentName.toLowerCase()) {
      return true;
    }
    if (q && (s.rollNo.toLowerCase() === q || s.id.toLowerCase() === q)) {
      return true;
    }
    return s.id === firstMatch.id;
  });

  return siblings.length > 0 ? siblings : [firstMatch];
}

export function matchTeacherAccount(teachers: Teacher[], query?: string): Teacher | null {
  if (teachers.length === 0) return null;
  const raw = (query || '').trim();
  const q = raw.toLowerCase();
  if (!q || GENERIC_ROLE_QUERIES.has(q)) return null;

  const digits = normalizeDigits(raw);

  // 1. Exact ID or Email
  const exactId = teachers.find(
    t => t.id.toLowerCase() === q || (t.email || '').toLowerCase() === q
  );
  if (exactId) return exactId;

  // 2. Phone match (>= 6 digits)
  if (digits.length >= 6) {
    const byPhone = teachers.find(t => phoneMatches(t.phone, digits));
    if (byPhone) return byPhone;
  }

  // 3. Exact Name
  const exactName = teachers.find(t => t.name.toLowerCase() === q);
  if (exactName) return exactName;

  // 4. Partial Name (>= 3 chars)
  if (q.length >= 3) {
    const partial = teachers.find(
      t => t.name.toLowerCase().includes(q) || (t.email || '').toLowerCase().includes(q)
    );
    if (partial) return partial;
  }

  return null;
}

export interface RegisteredAccountOption {
  value: string;
  label: string;
  detail: string;
}

export function getRegisteredAccountsForRole(
  role: UserRole,
  ctx: { students: Student[]; teachers: Teacher[]; institution: InstitutionProfile }
): RegisteredAccountOption[] {
  const { students, teachers, institution } = ctx;
  if (role === 'Super Admin') {
    return [
      {
        value: institution.email || 'admin@dpssec4.edu.in',
        label: `System Administrator (${institution.shortName})`,
        detail: institution.email || 'admin@dpssec4.edu.in',
      },
    ];
  }
  if (role === 'Principal') {
    return [
      {
        value: institution.principalEmail || institution.principalName || 'Principal',
        label: `${institution.principalName || 'Principal'} (${institution.principalDesignation || 'Principal'})`,
        detail: institution.principalEmail || institution.principalWhatsApp || institution.shortName,
      },
    ];
  }
  if (role === 'Teacher / Faculty') {
    return teachers.map(t => ({
      value: t.email || t.id,
      label: t.name,
      detail: `${t.subject} · ${t.email}`,
    }));
  }
  if (role === 'Parent') {
    return students.map(s => ({
      value: s.parentPhone || s.parentName,
      label: `${s.parentName} (Ward: ${s.name})`,
      detail: `${s.classSec} · Roll #${s.rollNo}`,
    }));
  }
  return students.map(s => ({
    value: s.rollNo,
    label: `${s.name} (Roll #${s.rollNo})`,
    detail: s.classSec,
  }));
}

export interface ResolvedPortalAccount {
  canonicalIdentifier: string;
  matchedSummary: string | null;
  isDirectoryMatch: boolean;
}

export function resolvePortalAccount(
  role: UserRole,
  rawIdentifier: string,
  ctx: { students: Student[]; teachers: Teacher[]; institution: InstitutionProfile }
): ResolvedPortalAccount {
  const trimmed = rawIdentifier.trim();
  const q = trimmed.toLowerCase();
  const { students, teachers, institution } = ctx;

  if (role === 'Super Admin') {
    const instEmail = (institution.email || 'admin@dpssec4.edu.in').trim();
    const isDefault =
      !trimmed ||
      q === 'super admin' ||
      q === 'admin' ||
      q === instEmail.toLowerCase() ||
      q === 'admin@dpssec4.edu.in' ||
      phoneMatches(institution.phone, normalizeDigits(trimmed));
    return {
      canonicalIdentifier: trimmed || instEmail || 'Super Admin',
      matchedSummary: isDefault ? `Authorized Admin · ${institution.shortName}` : null,
      isDirectoryMatch: isDefault,
    };
  }

  if (role === 'Principal') {
    const pName = (institution.principalName || 'Dr. Anita Roy').trim();
    const pEmail = (institution.principalEmail || 'principal@dpssec4.edu.in').trim();
    const isDefault =
      !trimmed ||
      q === 'principal' ||
      q === pEmail.toLowerCase() ||
      q === pName.toLowerCase() ||
      (q.length >= 3 && pName.toLowerCase().includes(q)) ||
      phoneMatches(institution.principalWhatsApp, normalizeDigits(trimmed));
    return {
      canonicalIdentifier: isDefault ? pName : trimmed,
      matchedSummary: isDefault ? `${pName} (${pEmail})` : null,
      isDirectoryMatch: isDefault,
    };
  }

  if (role === 'Teacher / Faculty') {
    const matched = trimmed ? matchTeacherAccount(teachers, trimmed) : teachers[0] || null;
    if (matched) {
      return {
        canonicalIdentifier: matched.name,
        matchedSummary: `${matched.name} · ${matched.subject} (${matched.email})`,
        isDirectoryMatch: true,
      };
    }
    return {
      canonicalIdentifier: trimmed || 'Teacher / Faculty',
      matchedSummary: null,
      isDirectoryMatch: false,
    };
  }

  if (role === 'Parent') {
    const matched = trimmed ? matchStudentAccount(students, trimmed) : students[0] || null;
    if (matched) {
      return {
        canonicalIdentifier: matched.parentName || matched.name,
        matchedSummary: `${matched.parentName} · Ward: ${matched.name} (${matched.classSec}, Roll #${matched.rollNo})`,
        isDirectoryMatch: true,
      };
    }
    return {
      canonicalIdentifier: trimmed || 'Parent',
      matchedSummary: null,
      isDirectoryMatch: false,
    };
  }

  // Student
  const matched = trimmed ? matchStudentAccount(students, trimmed) : students[0] || null;
  if (matched) {
    return {
      canonicalIdentifier: matched.name,
      matchedSummary: `${matched.name} · ${matched.classSec} (Roll #${matched.rollNo})`,
      isDirectoryMatch: true,
    };
  }
  return {
    canonicalIdentifier: trimmed || 'Student',
    matchedSummary: null,
    isDirectoryMatch: false,
  };
}
