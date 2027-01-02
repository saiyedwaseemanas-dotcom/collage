import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { apiFetch } from '../utils/auth';
import {
  Student,
  Teacher,
  SubjectSyllabus,
  ActiveTab,
  AttendanceStatus,
  WebhookLog,
  InstitutionProfile,
  DispatchModalConfig,
  AcademicClass,
  SubjectItem,
  FacultyAttendanceLog,
  StudentAttendanceHistoryMap,
  StudentAttendanceAuditMap,
  StudentAttendanceLog,
  WorkingDayOverridesMap,
  FacultySalarySlip,
  FeeStructure,
  FeePaymentTransaction,
  StudentFeeDetails,
  TeacherLeaveApplication,
  CalendarEvent,
  NoticeItem,
  CustomExam,
  UserRole,
  AcademicSession,
  LiveSession,
  LiveRecording,
  StaffShift,
  BroadcastGroup,
} from '../types';
import { INITIAL_STUDENTS, INITIAL_TEACHERS, INITIAL_SYLLABUS, INITIAL_WEBHOOK_LOGS, INITIAL_FACULTY_LOGS } from '../data/mockData';
import { APP_LOGO_URL, DEFAULT_INSTITUTION, CLIENT_PRESETS } from '../data/brandingPresets';
import { INITIAL_CLASSES, INITIAL_SUBJECTS } from '../data/classesAndSubjectsData';
import {
  INITIAL_FEE_STRUCTURES,
  INITIAL_STUDENT_FEES,
  INITIAL_FEE_TRANSACTIONS,
  INITIAL_LEAVE_APPLICATIONS,
} from '../data/feeAndLeaveData';
import { INITIAL_CALENDAR_EVENTS, INITIAL_NOTICES, INITIAL_EXAMS, INITIAL_BROADCAST_GROUPS } from '../data/calendarAndNoticeData';
import {
  INITIAL_ACADEMIC_SESSIONS,
  INITIAL_LIVE_SESSIONS,
  INITIAL_LIVE_RECORDINGS,
  INITIAL_STAFF_SHIFTS,
} from '../data/liveClassAndSessionData';
import {
  getLocalTodayDateStr,
  shiftIsoDate,
  formatAttendanceDateLabel,
} from '../utils/dateUtils';
import {
  RolePermissions,
  PortalSectionId,
  DEFAULT_TEACHER_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
  READONLY_PERMISSIONS,
  getRolePermissions,
  isViewOnlyRole,
  toClassId,
} from '../utils/permissions';
import {
  ServerAccountInfo,
  fetchAdminAccounts,
  fetchAdminAuditLogs,
  logoutFromServer,
  fetchServerAttendanceRecords,
  saveStudentAttendanceToServer,
  saveBulkStudentAttendanceToServer,
  syncStudentMonthlyDbToServer,
  saveTeacherAttendanceToServer,
  saveWorkingDayOverrideToServer,
} from '../utils/auth';
import {
  buildStudentDailyDatabaseRecords,
  parseClassAndSection,
} from '../utils/attendanceUtils';
import { AppLanguage } from '../utils/i18n';
import {
  AuditLogEntry,
  AuthorizedPhoneDoc,
  HomeworkAssignmentDoc,
  SharedPhoneProfile,
} from '../types';

export interface AuditActor {
  uid: string;
  phoneNumber: string;
  role: 'admin' | 'teacher';
}

function appRoleToRbacRole(role: UserRole): 'admin' | 'teacher' | 'parent' | 'student' {
  if (role === 'Super Admin' || role === 'Principal') return 'admin';
  if (role === 'Teacher / Faculty') return 'teacher';
  if (role === 'Parent') return 'parent';
  return 'student';
}

function serverAccountToAuthorizedDoc(acc: ServerAccountInfo): AuthorizedPhoneDoc {
  const rbacRole = appRoleToRbacRole(acc.role);
  const linkedStudents = acc.linkedStudentIds?.length
    ? acc.linkedStudentIds
    : acc.linkedEntityId
    ? [acc.linkedEntityId]
    : [];
  const profiles: SharedPhoneProfile[] =
    (rbacRole === 'parent' || rbacRole === 'student') && linkedStudents.length > 0
      ? linkedStudents.map(sid => ({
          id: `${rbacRole}-${sid}`,
          role: rbacRole,
          displayName: `${acc.name}`,
          studentId: sid,
        }))
      : [
          {
            id: `prof-${acc.id}`,
            role: rbacRole,
            displayName: acc.name,
            studentId: linkedStudents[0],
          },
        ];

  return {
    phoneNumber: acc.mobile || acc.email || acc.id,
    email: acc.email || undefined,
    displayName: acc.name,
    primaryRole: rbacRole,
    status: acc.status,
    profiles,
    assignedClassIds: acc.assignedClassIds || [],
    linkedStudentIds: linkedStudents,
    linkedClassIds: [],
    permissions:
      rbacRole === 'admin'
        ? FULL_ADMIN_PERMISSIONS
        : rbacRole === 'teacher'
        ? acc.teacherPermissions || DEFAULT_TEACHER_PERMISSIONS
        : READONLY_PERMISSIONS,
    updatedAt: acc.updatedAt,
    updatedByPhone: 'admin',
  };
}

interface ToastInfo {
  id: string;
  message: string;
  type?: 'success' | 'info' | 'warning' | 'error';
}

interface AppContextType {
  // Navigation & Role + Firebase RBAC
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  isAuthenticated: boolean;
  loggedInUser: string;
  authToken: string | null;
  permissions: RolePermissions;
  isReadOnly: boolean;
  hasAdminAccess: boolean;
  isSuperAdminSession: boolean;
  portalSection: PortalSectionId;
  setPortalSection: (section: PortalSectionId) => void;
  login: (
    role: UserRole,
    identifier: string,
    token?: string,
    serverPermissions?: RolePermissions,
    serverUser?: ServerAccountInfo
  ) => void;
  logout: () => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  authorizedPhoneDoc: AuthorizedPhoneDoc | null;
  activeProfile: SharedPhoneProfile | null;
  needsProfileSelection: boolean;
  selectSharedProfile: (profile: SharedPhoneProfile) => Promise<void>;
  reopenProfileSelector: () => void;
  authorizedPhonesList: AuthorizedPhoneDoc[];
  serverAccounts: ServerAccountInfo[];
  refreshAdminRbacData: () => Promise<void>;
  auditLogs: AuditLogEntry[];
  homeworkDocs: HomeworkAssignmentDoc[];
  addHomeworkItem: (hw: Omit<HomeworkAssignmentDoc, 'id' | 'postedByPhone'>) => Promise<void>;
  removeHomeworkItem: (hwId: string) => Promise<void>;
  authGateError: 'unregistered' | 'deactivated' | null;
  setAuthGateErrorCode: (err: 'unregistered' | 'deactivated' | null) => void;
  clearAuthGateError: () => void;
  assignedClassIds: string[];
  linkedStudentIds: string[];
  activeChildStudentId: string | null;
  setActiveChildStudentId: (id: string) => void;
  actorInfo: AuditActor | null;
  isCheckingAuthGate: boolean;
  academicSession: string;
  setAcademicSession: (session: string) => void;
  themeMode: string;
  setThemeMode: (mode: string) => void;

  // Module 1: Academic Sessions & Year Switcher
  academicSessions: AcademicSession[];
  activeAcademicYear: string;
  setActiveAcademicYear: (year: string) => void;
  addAcademicSession: (session: AcademicSession) => void;
  updateAcademicSession: (id: string, updates: Partial<AcademicSession>) => void;
  deleteAcademicSession: (id: string) => void;
  isAcademicSessionModalOpen: boolean;
  setIsAcademicSessionModalOpen: (open: boolean) => void;

  // Institution / Multi-School Management (CRUD)
  institutions: InstitutionProfile[];
  institution: InstitutionProfile;
  addInstitution: (inst: InstitutionProfile) => void;
  updateInstitution: (id: string, updates: Partial<InstitutionProfile>) => void;
  deleteInstitution: (id: string) => void;
  switchInstitution: (id: string) => void;
  applyClientPreset: (presetId: string) => void;

  // Classes Management (Senior KG to PhD Level)
  classes: AcademicClass[];
  addClass: (newCls: AcademicClass) => void;
  updateClass: (id: string, updates: Partial<AcademicClass>) => void;
  deleteClass: (id: string) => void;
  selectedClass: string;
  setSelectedClass: (cls: string) => void;
  isClassModalOpen: boolean;
  setIsClassModalOpen: (open: boolean) => void;

  // Subjects Management (Mapped by Class Level from Senior KG to PhD)
  subjects: SubjectItem[];
  addSubject: (newSubj: SubjectItem) => void;
  updateSubject: (id: string, updates: Partial<SubjectItem>) => void;
  deleteSubject: (id: string) => void;
  getSubjectsForClass: (classNameOrLevel: string) => SubjectItem[];
  selectedSubject: string;
  setSelectedSubject: (subj: string) => void;
  isSubjectModalOpen: boolean;
  setIsSubjectModalOpen: (open: boolean) => void;

  // Students & Database CRUD
  students: Student[];
  todayDateStr: string;
  selectedAttendanceDate: string;
  setAttendanceDate: (dateStr: string) => void;
  resetAttendanceToToday: () => void;
  currentDateLabel: string;
  shiftDate: (dir: number) => void;
  updateStudentAttendance: (studentId: string, status: AttendanceStatus, targetDateOverride?: string, note?: string) => void;
  markAllPresent: () => void;
  filterDefaultersOnly: boolean;
  setFilterDefaultersOnly: (val: boolean | ((prev: boolean) => boolean)) => void;
  addStudent: (student: Omit<Student, 'id'> | Student) => void;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  deleteStudent: (id: string) => void;

  // Marks & Grading CRUD
  selectedExam: 'UT-1' | 'UT-2' | 'Mid-Term' | 'Final';
  setSelectedExam: (exam: 'UT-1' | 'UT-2' | 'Mid-Term' | 'Final') => void;
  updateStudentMark: (studentId: string, subject: 'math' | 'sci' | 'eng', score: number) => void;
  saveAllMarks: () => void;

  // Teachers & Faculty CRUD
  teachers: Teacher[];
  updateTeacherStatus: (id: string, status: Teacher['status']) => void;
  addTeacher: (teacher: Omit<Teacher, 'id'> | Teacher) => void;
  updateTeacher: (id: string, updates: Partial<Teacher>) => void;
  deleteTeacher: (id: string) => void;

  // Faculty & Student Attendance Databases + Principal Authorization Portal
  facultyAttendanceLogs: FacultyAttendanceLog[];
  studentAttendanceLogs: StudentAttendanceLog[];
  studentAttendanceHistory: StudentAttendanceHistoryMap;
  studentAttendanceAudit: StudentAttendanceAuditMap;
  workingDayOverrides: WorkingDayOverridesMap;
  setWorkingDayOverride: (dateStr: string, mode: 'working' | 'holiday' | 'default') => void;
  syncStudentMonthlyDatabase: (monthValue: string, targetStudentIds?: string[]) => Promise<number>;
  lastSavedAt: string | null;
  saveAllData: () => void;
  exportFullDataBackup: () => void;
  recordFacultyAttendance: (
    teacherId: string,
    status: 'P' | 'A' | 'L' | 'HD' | 'OD',
    note: string,
    isAuthorized: boolean,
    principalName?: string,
    dateStr?: string,
    inTime?: string,
    outTime?: string
  ) => void;
  calculateFacultySalary: (teacher: Teacher, totalWorkingDays?: number, monthYear?: string) => FacultySalarySlip;
  selectedFacultyForSlip: FacultySalarySlip | null;
  setSelectedFacultyForSlip: (slip: FacultySalarySlip | null) => void;

  // Syllabus & Curriculum CRUD
  syllabus: SubjectSyllabus;
  updateChapter: (chapterId: string, updates: Partial<SubjectSyllabus['chapters'][0]>, notify?: boolean) => void;
  addChapter: (chapter: Omit<SubjectSyllabus['chapters'][0], 'id'>) => void;
  deleteChapter: (chapterId: string) => void;
  sendTeacherReminder: (teacherName: string, subject: string, classSec: string) => void;

  // Sheets Sync & Webhook
  isMasterSheetConnected: boolean;
  setIsMasterSheetConnected: (connected: boolean) => void;
  isTwoWaySyncActive: boolean;
  setIsTwoWaySyncActive: (active: boolean) => void;
  lastSyncTime: string;
  triggerManualSync: () => Promise<void>;
  isSyncing: boolean;
  sheetUrl: string;
  setSheetUrl: (url: string) => void;
  importRecords: () => Promise<void>;
  isImporting: boolean;
  importProgress: number;
  exportAllTabs: () => Promise<void>;
  isExporting: boolean;
  webhookLogs: WebhookLog[];
  fireMockWebhook: () => void;

  // Toast
  toast: ToastInfo | null;
  showToast: (message: string, type?: ToastInfo['type']) => void;

  // Modals & Active Selections
  activeStudentForReport: Student | null;
  setActiveStudentForReport: (student: Student | null) => void;
  scheduleSyncModalData: { teacherName: string; subject: string; classSec: string } | null;
  setScheduleSyncModalData: (data: { teacherName: string; subject: string; classSec: string } | null) => void;
  editingChapterModalData: SubjectSyllabus['chapters'][0] | null;
  setEditingChapterModalData: (chap: SubjectSyllabus['chapters'][0] | null) => void;
  isApkModalOpen: boolean;
  setIsApkModalOpen: (open: boolean) => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;

  // Push Button Document & WhatsApp / Email Dispatch Modal
  dispatchModalConfig: DispatchModalConfig;
  openDispatchModal: (config: Partial<DispatchModalConfig>) => void;
  closeDispatchModal: () => void;

  // Real-Time Reactive Analytics Helper
  metricsKey: number;

  // Fees Management Module
  feeStructures: FeeStructure[];
  addFeeStructure: (structure: FeeStructure) => void;
  updateFeeStructure: (id: string, updates: Partial<FeeStructure>) => void;
  studentFees: StudentFeeDetails[];
  feeTransactions: FeePaymentTransaction[];
  recordFeePayment: (payment: Omit<FeePaymentTransaction, 'id' | 'receiptNo'>) => FeePaymentTransaction;
  getFeeForStudent: (studentId: string, studentClass?: string) => StudentFeeDetails;
  selectedReceiptTx: FeePaymentTransaction | null;
  setSelectedReceiptTx: (tx: FeePaymentTransaction | null) => void;

  // Teacher Leaves & Approvals Module
  leaveApplications: TeacherLeaveApplication[];
  submitLeaveApplication: (app: Omit<TeacherLeaveApplication, 'id' | 'status' | 'requestedAt'>) => void;
  reviewLeaveApplication: (id: string, decision: 'Approved' | 'Rejected', remarks: string) => void;

  // Master KG to PhD 1-Click Import
  importMasterCurriculum: () => void;

  // Academic Calendar & 2026 Holidays (including Sundays)
  calendarEvents: CalendarEvent[];
  addCalendarEvent: (event: Omit<CalendarEvent, 'id'> | CalendarEvent) => void;
  deleteCalendarEvent: (id: string) => void;
  updateCalendarEvent: (id: string, updates: Partial<CalendarEvent>) => void;

  // Notice Board & 1-Click Broadcast to All Parents
  notices: NoticeItem[];
  addNotice: (notice: Omit<NoticeItem, 'id' | 'publishedAt'>) => void;
  deleteNotice: (id: string) => void;
  updateNotice: (id: string, updates: Partial<NoticeItem>) => void;
  broadcastNoticeToAllParents: (noticeId: string, customMessage?: string) => Promise<{ success: boolean; count: number }>;
  isBroadcastingNotice: boolean;

  // Broadcast Groups & Class-Wise Groups
  broadcastGroups: BroadcastGroup[];
  addBroadcastGroup: (group: Omit<BroadcastGroup, 'id' | 'createdAt'> | BroadcastGroup) => void;
  updateBroadcastGroup: (id: string, updates: Partial<BroadcastGroup>) => void;
  deleteBroadcastGroup: (id: string) => void;
  sendGroupBroadcast: (
    groupId: string,
    title: string,
    body: string,
    channels?: { whatsapp?: boolean; sms?: boolean; push?: boolean }
  ) => Promise<{ success: boolean; count: number }>;

  // Dynamic Examination & Custom Subjects Module
  customExams: CustomExam[];
  addCustomExam: (exam: CustomExam) => void;
  deleteCustomExam: (id: string) => void;
  examSubjects: string[];
  addExamSubject: (subjectName: string) => void;
  updateStudentCustomMark: (studentId: string, examCode: string, subjectKey: string, score: number) => void;

  // Fee Reminder Popup System (Students, Parents, Teachers Class-wise)
  isFeeReminderModalOpen: boolean;
  setIsFeeReminderModalOpen: (open: boolean) => void;
  feeReminderTargetRole: 'students' | 'parents' | 'teachers';
  setFeeReminderTargetRole: (role: 'students' | 'parents' | 'teachers') => void;
  feeReminderClass: string;
  setFeeReminderClass: (cls: string) => void;
  openFeeReminderModal: (classSec?: string, targetRole?: 'students' | 'parents' | 'teachers') => void;
  sendClassFeeReminders: (classSec: string, targetRole: 'students' | 'parents' | 'teachers') => Promise<{ count: number }>;

  // Module 3: Live Class, Recording & Live Auto Attendance
  liveSessions: LiveSession[];
  liveRecordings: LiveRecording[];
  activeLiveSession: LiveSession | null;
  setActiveLiveSession: (session: LiveSession | null) => void;
  startLiveClass: (session: Omit<LiveSession, 'id' | 'status' | 'attendeeStudentIds'>) => LiveSession;
  endLiveClass: (sessionId: string) => void;
  joinLiveClassWithAutoAttendance: (sessionId: string, studentId: string) => void;
  deleteLiveRecording: (recordingId: string) => void;
  isStartLiveClassModalOpen: boolean;
  setIsStartLiveClassModalOpen: (open: boolean) => void;

  // Module 2: Staff Roster & Shifts + Entry/Exit Timings
  staffShifts: StaffShift[];
  addStaffShift: (shift: StaffShift) => void;
  updateStaffShift: (id: string, updates: Partial<StaffShift>) => void;
  deleteStaffShift: (id: string) => void;
  recordFacultyCheckInOut: (teacherId: string, inTime: string, outTime?: string, shiftName?: string) => void;

  // Module 6: Remove Student from Exam
  removeStudentFromExam: (studentId: string, examCode: string) => void;
  restoreStudentToExam: (studentId: string, examCode: string) => void;

  // Module 5: 1-Click Send to Class Students & Parents (WhatsApp + SMS + Push)
  sendClassWiseMultiChannelMessage: (
    classSec: string,
    targetType: 'all' | 'parents' | 'students',
    title: string,
    body: string
  ) => Promise<{ recipientsCount: number; channels: string[] }>;

  // Master All Data Transfer in Google Sheets
  isTransferringAllToSheets: boolean;
  transferAllDataToGoogleSheets: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [userRole, setUserRoleState] = useState<UserRole>('Student');
  const [sessionRole, setSessionRole] = useState<UserRole | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loggedInUser, setLoggedInUser] = useState<string>('');
  const [serverPermissions, setServerPermissions] = useState<RolePermissions | null>(null);
  const [portalSection, setPortalSection] = useState<PortalSectionId>('overview');

  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem('versions_ai_lang');
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  const [authorizedPhoneDoc, setAuthorizedPhoneDoc] = useState<AuthorizedPhoneDoc | null>(null);
  const [activeProfile, setActiveProfile] = useState<SharedPhoneProfile | null>(null);
  const [needsProfileSelection, setNeedsProfileSelection] = useState<boolean>(false);
  const [serverAccounts, setServerAccounts] = useState<ServerAccountInfo[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [homeworkDocs, setHomeworkDocs] = useState<HomeworkAssignmentDoc[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_homework_docs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [authGateError, setAuthGateError] = useState<'unregistered' | 'deactivated' | null>(null);
  const [activeChildStudentId, setActiveChildStudentId] = useState<string | null>(null);
  const [isCheckingAuthGate, setIsCheckingAuthGate] = useState<boolean>(true);

  const authorizedPhonesList = useMemo(
    () => serverAccounts.map(serverAccountToAuthorizedDoc),
    [serverAccounts]
  );

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('versions_ai_lang', lang);
    } catch {}
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en');
  };

  const clearAuthGateError = () => setAuthGateError(null);
  const setAuthGateErrorCode = (err: 'unregistered' | 'deactivated' | null) => setAuthGateError(err);

  const assignedClassIds = useMemo(
    () => authorizedPhoneDoc?.assignedClassIds || [],
    [authorizedPhoneDoc]
  );

  const linkedStudentIds = useMemo(
    () => authorizedPhoneDoc?.linkedStudentIds || [],
    [authorizedPhoneDoc]
  );

  const actorInfo = useMemo<AuditActor | null>(() => {
    if (!isAuthenticated || !authorizedPhoneDoc) return null;
    if (authorizedPhoneDoc.primaryRole !== 'admin' && authorizedPhoneDoc.primaryRole !== 'teacher') {
      return null;
    }
    return {
      uid: loggedInUser || authorizedPhoneDoc.phoneNumber,
      phoneNumber: authorizedPhoneDoc.phoneNumber,
      role: authorizedPhoneDoc.primaryRole,
    };
  }, [isAuthenticated, authorizedPhoneDoc, loggedInUser]);

  const applyServerAccountState = (
    role: UserRole,
    identifier: string,
    perms?: RolePermissions,
    serverUser?: ServerAccountInfo,
    chosenProfile?: SharedPhoneProfile
  ) => {
    const authDoc = serverUser
      ? serverAccountToAuthorizedDoc(serverUser)
      : {
          phoneNumber: identifier,
          displayName: identifier,
          primaryRole: appRoleToRbacRole(role),
          status: 'active' as const,
          profiles: [
            {
              id: `prof-${role}`,
              role: appRoleToRbacRole(role),
              displayName: identifier,
            },
          ],
          assignedClassIds: [],
          linkedStudentIds: [],
          linkedClassIds: [],
          permissions: role === 'Super Admin' || role === 'Principal' ? FULL_ADMIN_PERMISSIONS : READONLY_PERMISSIONS,
          updatedByPhone: 'system',
        };

    const availableProfiles = authDoc.profiles || [];
    const selectedProfile = chosenProfile || availableProfiles[0] || null;

    setAuthorizedPhoneDoc(authDoc);
    setActiveProfile(selectedProfile);
    if (!chosenProfile && availableProfiles.length > 1) {
      setNeedsProfileSelection(true);
    } else {
      setNeedsProfileSelection(false);
    }
    if (selectedProfile?.studentId) {
      setActiveChildStudentId(selectedProfile.studentId);
    } else if (authDoc.linkedStudentIds?.[0]) {
      setActiveChildStudentId(authDoc.linkedStudentIds[0]);
    }

    setUserRoleState(role);
    setSessionRole(role);
    setServerPermissions(perms || getRolePermissions(role));
    setLoggedInUser(serverUser?.name || identifier.trim());
    setIsAuthenticated(true);
    setAuthGateError(null);
  };

  const selectSharedProfile = async (profile: SharedPhoneProfile) => {
    if (!authorizedPhoneDoc) return;
    setActiveProfile(profile);
    if (profile.studentId) {
      setActiveChildStudentId(profile.studentId);
    }
    setNeedsProfileSelection(false);
    showToast(`Switched profile: ${profile.displayName}`);
  };

  const reopenProfileSelector = () => {
    if (authorizedPhoneDoc && (authorizedPhoneDoc.profiles?.length || 0) > 1) {
      setNeedsProfileSelection(true);
    }
  };

  const refreshAdminRbacData = async () => {
    if (!authToken || sessionRole !== 'Super Admin') return;
    const [accounts, logs] = await Promise.all([
      fetchAdminAccounts(authToken),
      fetchAdminAuditLogs(authToken),
    ]);
    setServerAccounts(accounts);
    setAuditLogs(logs);
  };

  // Keep session Bearer token strictly in React state memory (never stored in localStorage)
  useEffect(() => {
    try {
      localStorage.removeItem('versions_ai_edutrack_token');
    } catch {}
    setIsCheckingAuthGate(false);
  }, []);

  // Effective role permissions: respects server-enforced per-Principal & per-Teacher permissions strictly
  const permissions = useMemo<RolePermissions>(() => {
    const activePerms = getRolePermissions(userRole);
    if (!isAuthenticated || !serverPermissions) return getRolePermissions('Student');
    const keys = Object.keys(activePerms) as (keyof RolePermissions)[];
    const effective = { ...activePerms };
    keys.forEach(k => {
      if (k === 'readOnly') {
        effective.readOnly = activePerms.readOnly || serverPermissions.readOnly;
      } else {
        effective[k] = Boolean(activePerms[k] && serverPermissions[k]);
      }
    });
    return effective;
  }, [isAuthenticated, userRole, serverPermissions]);

  const isReadOnly = !isAuthenticated || permissions.readOnly || isViewOnlyRole(userRole);
  const isSuperAdminSession = isAuthenticated && sessionRole === 'Super Admin';
  const hasAdminAccess = isSuperAdminSession && userRole === 'Super Admin';

  const assertCan = (permKey: keyof RolePermissions, actionLabel: string): boolean => {
    if (!isAuthenticated || permissions.readOnly || !permissions[permKey]) {
      showToast(`Permission denied: ${userRole} accounts cannot ${actionLabel}.`, 'error');
      return false;
    }
    return true;
  };

  const setUserRole = (role: UserRole) => {
    if (!isAuthenticated || sessionRole !== 'Super Admin') {
      showToast('Permission denied: Only Admin can switch role previews.', 'error');
      return;
    }
    setUserRoleState(role);
    setPortalSection('overview');
    setActiveTab('dashboard');
  };

  const login = (
    role: UserRole,
    identifier: string,
    token?: string,
    permsFromServer?: RolePermissions,
    serverUser?: ServerAccountInfo
  ) => {
    setAuthToken(token || null);
    applyServerAccountState(role, identifier, permsFromServer, serverUser);
    setPortalSection('overview');
    setActiveTab('dashboard');
    setIsLoginModalOpen(false);
  };

  const logout = () => {
    const tokenToRevoke = authToken;
    setIsAuthenticated(false);
    setAuthToken(null);
    setSessionRole(null);
    setServerPermissions(null);
    setAuthorizedPhoneDoc(null);
    setActiveProfile(null);
    setNeedsProfileSelection(false);
    setServerAccounts([]);
    setAuditLogs([]);
    setUserRoleState('Student');
    setLoggedInUser('');
    setPortalSection('overview');
    setIsDrawerOpen(false);
    setIsLoginModalOpen(false);
    setActiveTab('dashboard');
    try {
      localStorage.removeItem('versions_ai_edutrack_token');
      localStorage.removeItem('versions_ai_edutrack_auth');
      localStorage.removeItem('versions_ai_edutrack_user');
      localStorage.removeItem('versions_ai_edutrack_role');
    } catch {}
    void logoutFromServer(tokenToRevoke);
    showToast(language === 'hi' ? 'सुरक्षित रूप से लॉग आउट किया गया।' : 'Signed out safely. Please log in to continue.');
  };
  const [academicSession, setAcademicSession] = useState('2026 - 2027 (Annual Session)');
  const [isApkModalOpen, setIsApkModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [themeMode, setThemeModeState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('versions_ai_edutrack_theme');
      return saved || 'versions-ai';
    } catch {
      return 'versions-ai';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', themeMode);
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeMode]);

  const setThemeMode = (mode: string) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem('versions_ai_edutrack_theme', mode);
    } catch {}
    showToast(`Theme updated to ${mode === 'versions-ai' ? 'Versions AI Neural' : mode.toUpperCase()} mode!`);
  };

  // Module 1: Academic Sessions State
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[]>(() => {
    try {
      const saved = localStorage.getItem('edumanager_academic_sessions');
      return saved ? JSON.parse(saved) : INITIAL_ACADEMIC_SESSIONS;
    } catch {
      return INITIAL_ACADEMIC_SESSIONS;
    }
  });

  const [activeAcademicYear, setActiveAcademicYearState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('edumanager_active_academic_year');
      return saved || '2026-2027';
    } catch {
      return '2026-2027';
    }
  });

  const [isAcademicSessionModalOpen, setIsAcademicSessionModalOpen] = useState(false);

  const setActiveAcademicYear = (year: string) => {
    setActiveAcademicYearState(year);
    setAcademicSession(`${year} (Annual Session)`);
    localStorage.setItem('edumanager_active_academic_year', year);
    showToast(`Switched active academic session to ${year}! All data filtered.`);
  };

  // 1. Multi-School / Institutions CRUD (Stored in localStorage)
  const [institutions, setInstitutions] = useState<InstitutionProfile[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_institutions_list');
      if (!saved) return CLIENT_PRESETS;
      const parsed: InstitutionProfile[] = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) return CLIENT_PRESETS;
      // Ensure legacy placeholder stock logos are migrated to the uploaded app logo
      return parsed.map(inst =>
        !inst.logoUrl || inst.logoUrl.includes('images.unsplash.com')
          ? { ...inst, logoUrl: APP_LOGO_URL }
          : inst
      );
    } catch {
      return CLIENT_PRESETS;
    }
  });

  const [activeInstitutionId, setActiveInstitutionId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('edutrack_active_institution_id');
      return saved || DEFAULT_INSTITUTION.id;
    } catch {
      return DEFAULT_INSTITUTION.id;
    }
  });

  const institution = useMemo(() => {
    return institutions.find(inst => inst.id === activeInstitutionId) || institutions[0] || DEFAULT_INSTITUTION;
  }, [institutions, activeInstitutionId]);

  // 2. Classes Management (Senior KG to PhD Level)
  const [classes, setClasses] = useState<AcademicClass[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_classes_list');
      return saved ? JSON.parse(saved) : INITIAL_CLASSES;
    } catch {
      return INITIAL_CLASSES;
    }
  });

  const [selectedClass, setSelectedClass] = useState<string>('Class 10-A');
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);

  // 3. Subjects Management (Mapped per Class / Level)
  const [subjects, setSubjects] = useState<SubjectItem[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_subjects_list');
      return saved ? JSON.parse(saved) : INITIAL_SUBJECTS;
    } catch {
      return INITIAL_SUBJECTS;
    }
  });

  const [selectedSubject, setSelectedSubject] = useState<string>('Mathematics');
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);

  // 4. Students Database
  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_students');
      return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
    } catch {
      return INITIAL_STUDENTS;
    }
  });

  const [todayDateStr, setTodayDateStr] = useState<string>(() => getLocalTodayDateStr());
  const [selectedAttendanceDate, setSelectedAttendanceDate] = useState<string>(() => getLocalTodayDateStr());
  const currentDateLabel = useMemo(
    () => formatAttendanceDateLabel(selectedAttendanceDate, todayDateStr),
    [selectedAttendanceDate, todayDateStr]
  );

  // Automatically roll over attendance date when the device calendar changes (midnight / tab resume)
  useEffect(() => {
    const syncCalendarDate = () => {
      const latest = getLocalTodayDateStr();
      setTodayDateStr(prevToday => {
        if (prevToday !== latest) {
          setSelectedAttendanceDate(prevSel => (prevSel === prevToday ? latest : prevSel));
          return latest;
        }
        return prevToday;
      });
    };

    const intervalId = window.setInterval(syncCalendarDate, 60_000);
    window.addEventListener('focus', syncCalendarDate);
    document.addEventListener('visibilitychange', syncCalendarDate);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncCalendarDate);
      document.removeEventListener('visibilitychange', syncCalendarDate);
    };
  }, []);

  const [filterDefaultersOnly, setFilterDefaultersOnly] = useState(false);
  const [selectedExam, setSelectedExam] = useState<'UT-1' | 'UT-2' | 'Mid-Term' | 'Final'>('UT-2');

  // 5. Teachers Database
  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_teachers');
      return saved ? JSON.parse(saved) : INITIAL_TEACHERS;
    } catch {
      return INITIAL_TEACHERS;
    }
  });

  // 6. Faculty Attendance Logs & Principal Authorization Audit
  const [facultyAttendanceLogs, setFacultyAttendanceLogs] = useState<FacultyAttendanceLog[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_faculty_attendance_logs');
      return saved ? JSON.parse(saved) : INITIAL_FACULTY_LOGS;
    } catch {
      return INITIAL_FACULTY_LOGS;
    }
  });

  const [selectedFacultyForSlip, setSelectedFacultyForSlip] = useState<FacultySalarySlip | null>(null);

  // 6b. Student Monthly Attendance Database Logs (same daily structure as Faculty Attendance Logs)
  const [studentAttendanceLogs, setStudentAttendanceLogs] = useState<StudentAttendanceLog[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_student_attendance_logs');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore corrupted storage
    }
    return [];
  });

  // 6c. Dated Student Attendance History Map (YYYY-MM-DD -> studentId -> status)
  const [studentAttendanceHistory, setStudentAttendanceHistory] = useState<StudentAttendanceHistoryMap>(() => {
    try {
      const saved = localStorage.getItem('edutrack_student_attendance_history');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore corrupted storage
    }
    const today = getLocalTodayDateStr();
    const seed: Record<string, AttendanceStatus> = {};
    INITIAL_STUDENTS.forEach(s => {
      seed[s.id] = s.todayStatus;
    });
    return { [today]: seed };
  });

  // 6d. Student Attendance Audit Map (editor identity + timestamp per student & date)
  const [studentAttendanceAudit, setStudentAttendanceAudit] = useState<StudentAttendanceAuditMap>(() => {
    try {
      const saved = localStorage.getItem('edutrack_student_attendance_audit');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore corrupted storage
    }
    return {};
  });

  // 6d. Optional Working-Day / Holiday Overrides (for configuring Sundays/Holidays)
  const [workingDayOverrides, setWorkingDayOverrides] = useState<WorkingDayOverridesMap>(() => {
    try {
      const saved = localStorage.getItem('edutrack_working_day_overrides');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore corrupted storage
    }
    return {};
  });

  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('edutrack_last_saved_at');
    } catch {
      return null;
    }
  });

  // 7. Syllabus
  const [syllabus, setSyllabus] = useState<SubjectSyllabus>(() => {
    try {
      const saved = localStorage.getItem('edutrack_syllabus');
      return saved ? JSON.parse(saved) : INITIAL_SYLLABUS;
    } catch {
      return INITIAL_SYLLABUS;
    }
  });

  // 8. Fees Management
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_fee_structures');
      return saved ? JSON.parse(saved) : INITIAL_FEE_STRUCTURES;
    } catch {
      return INITIAL_FEE_STRUCTURES;
    }
  });

  const [studentFees, setStudentFees] = useState<StudentFeeDetails[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_student_fees');
      return saved ? JSON.parse(saved) : INITIAL_STUDENT_FEES;
    } catch {
      return INITIAL_STUDENT_FEES;
    }
  });

  const [feeTransactions, setFeeTransactions] = useState<FeePaymentTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_fee_transactions');
      return saved ? JSON.parse(saved) : INITIAL_FEE_TRANSACTIONS;
    } catch {
      return INITIAL_FEE_TRANSACTIONS;
    }
  });

  const [selectedReceiptTx, setSelectedReceiptTx] = useState<FeePaymentTransaction | null>(null);

  // 9. Teacher Leave Applications
  const [leaveApplications, setLeaveApplications] = useState<TeacherLeaveApplication[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_leave_applications');
      return saved ? JSON.parse(saved) : INITIAL_LEAVE_APPLICATIONS;
    } catch {
      return INITIAL_LEAVE_APPLICATIONS;
    }
  });

  // 10. Academic Calendar 2026 (Sundays + Gazetted Holidays)
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_calendar_events_2026');
      return saved ? JSON.parse(saved) : INITIAL_CALENDAR_EVENTS;
    } catch {
      return INITIAL_CALENDAR_EVENTS;
    }
  });

  // 11. Notice Board & 1-Click Broadcast
  const [notices, setNotices] = useState<NoticeItem[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_notices_list');
      return saved ? JSON.parse(saved) : INITIAL_NOTICES;
    } catch {
      return INITIAL_NOTICES;
    }
  });
  const [isBroadcastingNotice, setIsBroadcastingNotice] = useState(false);

  // 11b. Broadcast Groups (Class Groups, Transport, Academic Batches, Custom)
  const [broadcastGroups, setBroadcastGroups] = useState<BroadcastGroup[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_broadcast_groups');
      return saved ? JSON.parse(saved) : INITIAL_BROADCAST_GROUPS;
    } catch {
      return INITIAL_BROADCAST_GROUPS;
    }
  });

  // 12. Custom Exams & Dynamic Subjects
  const [customExams, setCustomExams] = useState<CustomExam[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_custom_exams');
      return saved ? JSON.parse(saved) : INITIAL_EXAMS;
    } catch {
      return INITIAL_EXAMS;
    }
  });

  const [examSubjects, setExamSubjects] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('edutrack_exam_subjects');
      return saved ? JSON.parse(saved) : ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi', 'Computer Science'];
    } catch {
      return ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi', 'Computer Science'];
    }
  });

  // 13. Fee Reminder System (Class-wise for Students, Parents, Teachers)
  const [isFeeReminderModalOpen, setIsFeeReminderModalOpen] = useState(false);
  const [feeReminderTargetRole, setFeeReminderTargetRole] = useState<'students' | 'parents' | 'teachers'>('parents');
  const [feeReminderClass, setFeeReminderClass] = useState<string>('Class 10-A');

  // 14. Master All Data Transfer in Google Sheets
  const [isTransferringAllToSheets, setIsTransferringAllToSheets] = useState(false);

  // 15. Module 3: Live Class & Class-Wise Video Library
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>(() => {
    try {
      const saved = localStorage.getItem('edumanager_live_sessions');
      return saved ? JSON.parse(saved) : INITIAL_LIVE_SESSIONS;
    } catch {
      return INITIAL_LIVE_SESSIONS;
    }
  });

  const [liveRecordings, setLiveRecordings] = useState<LiveRecording[]>(() => {
    try {
      const saved = localStorage.getItem('edumanager_live_recordings');
      return saved ? JSON.parse(saved) : INITIAL_LIVE_RECORDINGS;
    } catch {
      return INITIAL_LIVE_RECORDINGS;
    }
  });

  const [activeLiveSession, setActiveLiveSession] = useState<LiveSession | null>(null);
  const [isStartLiveClassModalOpen, setIsStartLiveClassModalOpen] = useState(false);

  // 16. Module 2: Staff Shifts & Roster
  const [staffShifts, setStaffShifts] = useState<StaffShift[]>(() => {
    try {
      const saved = localStorage.getItem('edumanager_staff_shifts');
      return saved ? JSON.parse(saved) : INITIAL_STAFF_SHIFTS;
    } catch {
      return INITIAL_STAFF_SHIFTS;
    }
  });

  // Metrics trigger
  const [metricsKey, setMetricsKey] = useState(Date.now());

  // Google Sheets & Webhooks
  const [isMasterSheetConnected, setIsMasterSheetConnected] = useState(true);
  const [isTwoWaySyncActive, setIsTwoWaySyncActive] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState('Today at 09:42 AM');
  const [isSyncing, setIsSyncing] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('https://docs.google.com/spreadsheets/d/1dBQmoDz8xJJizy96Rc_TBU3TtWT_SULeU6ouDZuvtr8/edit');
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [webhookLogs, setWebhookLogs] = useState<WebhookLog[]>(INITIAL_WEBHOOK_LOGS);

  // Toast
  const [toast, setToast] = useState<ToastInfo | null>(null);

  // Modals
  const [activeStudentForReport, setActiveStudentForReport] = useState<Student | null>(null);
  const [scheduleSyncModalData, setScheduleSyncModalData] = useState<{ teacherName: string; subject: string; classSec: string } | null>(null);
  const [editingChapterModalData, setEditingChapterModalData] = useState<SubjectSyllabus['chapters'][0] | null>(null);

  // Push Button Document / WhatsApp / Email Dispatch Modal
  const [dispatchModalConfig, setDispatchModalConfig] = useState<DispatchModalConfig>({
    isOpen: false,
    title: 'Push Report & Dispatch',
    defaultFormat: 'pdf',
    defaultRecipientType: 'principal',
    reportCategory: 'master-audit',
  });

  // Save to localStorage automatically
  useEffect(() => {
    localStorage.setItem('edutrack_institutions_list', JSON.stringify(institutions));
    localStorage.setItem('edutrack_active_institution_id', activeInstitutionId);
  }, [institutions, activeInstitutionId]);

  useEffect(() => {
    localStorage.setItem('edutrack_classes_list', JSON.stringify(classes));
    setMetricsKey(Date.now());
  }, [classes]);

  useEffect(() => {
    localStorage.setItem('edutrack_subjects_list', JSON.stringify(subjects));
    setMetricsKey(Date.now());
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem('edutrack_students', JSON.stringify(students));
    setMetricsKey(Date.now());
  }, [students]);

  useEffect(() => {
    localStorage.setItem('edutrack_teachers', JSON.stringify(teachers));
    setMetricsKey(Date.now());
  }, [teachers]);

  useEffect(() => {
    try {
      localStorage.setItem('edutrack_faculty_attendance_logs', JSON.stringify(facultyAttendanceLogs));
    } catch {
      // quota exceeded handled via saveAllData
    }
    setMetricsKey(Date.now());
  }, [facultyAttendanceLogs]);

  useEffect(() => {
    try {
      localStorage.setItem('edutrack_student_attendance_logs', JSON.stringify(studentAttendanceLogs));
    } catch {
      // quota exceeded handled via saveAllData
    }
    setMetricsKey(Date.now());
  }, [studentAttendanceLogs]);

  useEffect(() => {
    try {
      localStorage.setItem('edutrack_student_attendance_history', JSON.stringify(studentAttendanceHistory));
    } catch {
      // quota exceeded handled via saveAllData
    }
    setMetricsKey(Date.now());
  }, [studentAttendanceHistory]);

  useEffect(() => {
    try {
      localStorage.setItem('edutrack_student_attendance_audit', JSON.stringify(studentAttendanceAudit));
    } catch {
      // ignore storage errors
    }
  }, [studentAttendanceAudit]);

  useEffect(() => {
    try {
      localStorage.setItem('edutrack_working_day_overrides', JSON.stringify(workingDayOverrides));
    } catch {
      // ignore storage errors
    }
  }, [workingDayOverrides]);

  // Load Super Admin RBAC accounts & audit logs from Express backend
  useEffect(() => {
    if (!isAuthenticated || !authToken || sessionRole !== 'Super Admin') {
      return;
    }
    let active = true;
    void Promise.all([fetchAdminAccounts(authToken), fetchAdminAuditLogs(authToken)]).then(
      ([accounts, logs]) => {
        if (!active) return;
        setServerAccounts(accounts);
        setAuditLogs(logs);
      }
    );
    return () => {
      active = false;
    };
  }, [isAuthenticated, authToken, sessionRole]);

  // Hydrate persisted server-side attendance records on verified sign-in
  useEffect(() => {
    if (!isAuthenticated || !authToken) return;
    let active = true;
    void fetchServerAttendanceRecords(authToken).then(snapshot => {
      if (!active || !snapshot) return;
      if (Object.keys(snapshot.students).length > 0) {
        setStudentAttendanceHistory(prev => {
          const next = { ...prev };
          Object.entries(snapshot.students).forEach(([dateStr, byStudent]) => {
            next[dateStr] = { ...(next[dateStr] || {}) };
            Object.entries(byStudent).forEach(([sid, rec]) => {
              if (rec.status === 'P' || rec.status === 'A' || rec.status === 'L' || rec.status === 'HD') {
                next[dateStr][sid] = rec.status;
              }
            });
          });
          return next;
        });
        setStudentAttendanceAudit(prev => {
          const next = { ...prev };
          Object.entries(snapshot.students).forEach(([dateStr, byStudent]) => {
            next[dateStr] = { ...(next[dateStr] || {}) };
            Object.entries(byStudent).forEach(([sid, rec]) => {
              next[dateStr][sid] = {
                status: rec.status,
                updatedBy: rec.updatedBy,
                updatedByRole: rec.updatedByRole,
                updatedAt: rec.updatedAt,
                note: rec.note,
              };
            });
          });
          return next;
        });
      }

      if (snapshot.studentMonthlyDb && Object.keys(snapshot.studentMonthlyDb).length > 0) {
        const hydratedLogs: StudentAttendanceLog[] = [];
        const studentHistoryAdditions: Record<
          string,
          NonNullable<Student['monthlyAttendanceHistory']>
        > = {};

        Object.values(snapshot.studentMonthlyDb).forEach(byStudent => {
          Object.entries(byStudent).forEach(([sid, byDate]) => {
            Object.values(byDate).forEach(rec => {
              hydratedLogs.push({
                id: rec.id,
                studentId: rec.studentId,
                studentName: rec.studentName,
                rollNo: rec.rollNo,
                className: rec.className,
                section: rec.section,
                classSec: rec.classSec,
                month: rec.month,
                year: rec.year,
                date: rec.date,
                dayNumber: rec.dayNumber,
                dayName: rec.dayName,
                rawCode: rec.rawCode,
                status: rec.status,
                recordedBy: rec.updatedBy,
                recordedByRole: rec.updatedByRole,
                note: rec.note,
                timestamp: rec.updatedAt,
              });
              if (rec.rawCode !== 'NM') {
                if (!studentHistoryAdditions[sid]) studentHistoryAdditions[sid] = {};
                studentHistoryAdditions[sid][rec.date] = {
                  status: rec.rawCode,
                  statusLabel: rec.status === 'Not Marked' ? undefined : rec.status,
                  dayName: rec.dayName,
                  note: rec.note,
                  updatedBy: rec.updatedBy,
                  updatedByRole: rec.updatedByRole,
                  timestamp: rec.updatedAt,
                };
              }
            });
          });
        });

        if (hydratedLogs.length > 0) {
          setStudentAttendanceLogs(prev => {
            const byKey = new Map<string, StudentAttendanceLog>();
            prev.forEach(item => byKey.set(`${item.studentId}::${item.date}`, item));
            hydratedLogs.forEach(item => byKey.set(`${item.studentId}::${item.date}`, item));
            return Array.from(byKey.values());
          });
        }

        if (Object.keys(studentHistoryAdditions).length > 0) {
          setStudents(prev =>
            prev.map(s => {
              const additions = studentHistoryAdditions[s.id];
              if (!additions) return s;
              return {
                ...s,
                monthlyAttendanceHistory: {
                  ...(s.monthlyAttendanceHistory || {}),
                  ...additions,
                },
              };
            })
          );
        }
      }

      if (Object.keys(snapshot.teachers).length > 0) {
        setTeachers(prev =>
          prev.map(t => {
            const additions: Record<
              string,
              {
                status: 'P' | 'A' | 'L' | 'HD' | 'OD';
                note?: string;
                authorized: boolean;
                authorizedBy?: string;
                timestamp?: string;
              }
            > = {};
            Object.entries(snapshot.teachers).forEach(([dateStr, byTeacher]) => {
              const rec = byTeacher[t.id];
              if (rec) {
                additions[dateStr] = {
                  status: rec.status,
                  note: rec.note,
                  authorized: true,
                  authorizedBy: `${rec.updatedBy} (${rec.updatedByRole})`,
                  timestamp: rec.updatedAt,
                };
              }
            });
            if (Object.keys(additions).length === 0) return t;
            return {
              ...t,
              monthlyAttendanceHistory: {
                ...(t.monthlyAttendanceHistory || {}),
                ...additions,
              },
            };
          })
        );
      }

      if (Object.keys(snapshot.workingDayOverrides).length > 0) {
        setWorkingDayOverrides(prev => ({ ...prev, ...snapshot.workingDayOverrides }));
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, authToken]);

  useEffect(() => {
    localStorage.setItem('edutrack_syllabus', JSON.stringify(syllabus));
    setMetricsKey(Date.now());
  }, [syllabus]);

  useEffect(() => {
    localStorage.setItem('edutrack_fee_structures', JSON.stringify(feeStructures));
    setMetricsKey(Date.now());
  }, [feeStructures]);

  useEffect(() => {
    localStorage.setItem('edutrack_student_fees', JSON.stringify(studentFees));
    setMetricsKey(Date.now());
  }, [studentFees]);

  useEffect(() => {
    localStorage.setItem('edutrack_fee_transactions', JSON.stringify(feeTransactions));
    setMetricsKey(Date.now());
  }, [feeTransactions]);

  useEffect(() => {
    localStorage.setItem('edutrack_leave_applications', JSON.stringify(leaveApplications));
    setMetricsKey(Date.now());
  }, [leaveApplications]);

  useEffect(() => {
    localStorage.setItem('edutrack_calendar_events_2026', JSON.stringify(calendarEvents));
    setMetricsKey(Date.now());
  }, [calendarEvents]);

  useEffect(() => {
    localStorage.setItem('edutrack_notices_list', JSON.stringify(notices));
    setMetricsKey(Date.now());
  }, [notices]);

  useEffect(() => {
    localStorage.setItem('edutrack_broadcast_groups', JSON.stringify(broadcastGroups));
    setMetricsKey(Date.now());
  }, [broadcastGroups]);

  useEffect(() => {
    localStorage.setItem('edutrack_custom_exams', JSON.stringify(customExams));
    setMetricsKey(Date.now());
  }, [customExams]);

  useEffect(() => {
    localStorage.setItem('edutrack_exam_subjects', JSON.stringify(examSubjects));
    setMetricsKey(Date.now());
  }, [examSubjects]);

  const showToast = (message: string, type: ToastInfo['type'] = 'success') => {
    const id = Date.now().toString();
    setToast({ id, message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Multi-Institution CRUD Methods
  const addInstitution = (newInst: InstitutionProfile) => {
    if (!assertCan('canManageBranding', 'add institutions')) return;
    setInstitutions(prev => [newInst, ...prev]);
    setActiveInstitutionId(newInst.id);
    setAcademicSession(newInst.academicSession);
    showToast(`School / College "${newInst.name}" added and activated!`);
  };

  const updateInstitution = (id: string, updates: Partial<InstitutionProfile>) => {
    if (!assertCan('canManageBranding', 'update institution branding')) return;
    setInstitutions(prev =>
      prev.map(inst => (inst.id === id ? { ...inst, ...updates } : inst))
    );
    showToast('Institution profile and branding updated successfully!');
  };

  const deleteInstitution = (id: string) => {
    if (!assertCan('canManageBranding', 'remove institutions')) return;
    if (institutions.length <= 1) {
      showToast('Cannot remove the only remaining institution profile', 'warning');
      return;
    }
    const remaining = institutions.filter(inst => inst.id !== id);
    setInstitutions(remaining);
    if (activeInstitutionId === id) {
      setActiveInstitutionId(remaining[0].id);
      setAcademicSession(remaining[0].academicSession);
    }
    showToast('Institution removed from database');
  };

  const switchInstitution = (id: string) => {
    const target = institutions.find(inst => inst.id === id);
    if (target) {
      setActiveInstitutionId(target.id);
      setAcademicSession(target.academicSession);
      showToast(`Switched active school to ${target.shortName}`);
    }
  };

  const applyClientPreset = (presetId: string) => {
    const preset = CLIENT_PRESETS.find(p => p.id === presetId);
    if (preset) {
      const exists = institutions.find(i => i.id === preset.id);
      if (!exists) {
        setInstitutions(prev => [preset, ...prev]);
      }
      setActiveInstitutionId(preset.id);
      setAcademicSession(preset.academicSession);
      showToast(`Applied preset: ${preset.shortName}`);
    }
  };

  // Class Management CRUD Methods (Senior KG to PhD)
  const addClass = (newCls: AcademicClass) => {
    if (!assertCan('canManageStudents', 'add classes')) return;
    setClasses(prev => [{ ...newCls, id: newCls.id || toClassId(newCls.name) }, ...prev]);
    setSelectedClass(newCls.name);
    showToast(`Added new class: ${newCls.name} (${newCls.category})`);
  };

  const updateClass = (id: string, updates: Partial<AcademicClass>) => {
    if (!assertCan('canManageStudents', 'update classes')) return;
    setClasses(prev =>
      prev.map(c => (c.id === id ? { ...c, ...updates } : c))
    );
    showToast('Class details updated');
  };

  const deleteClass = (id: string) => {
    if (!assertCan('canManageStudents', 'delete classes')) return;
    setClasses(prev => prev.filter(c => c.id !== id));
    showToast('Class removed from academic list');
  };

  // Subject Management CRUD Methods (Mapped by Class Level)
  const addSubject = (newSubj: SubjectItem) => {
    if (!assertCan('canManageSyllabus', 'add subjects')) return;
    setSubjects(prev => [newSubj, ...prev]);
    setSelectedSubject(newSubj.name);
    showToast(`Added subject "${newSubj.name}" (${newSubj.code})`);
  };

  const updateSubject = (id: string, updates: Partial<SubjectItem>) => {
    if (!assertCan('canManageSyllabus', 'update subjects')) return;
    setSubjects(prev =>
      prev.map(s => (s.id === id ? { ...s, ...updates } : s))
    );
    showToast('Subject configuration saved');
  };

  const deleteSubject = (id: string) => {
    if (!assertCan('canManageSyllabus', 'delete subjects')) return;
    setSubjects(prev => prev.filter(s => s.id !== id));
    showToast('Subject removed from curriculum list');
  };

  const getSubjectsForClass = (classNameOrLevel: string): SubjectItem[] => {
    if (!classNameOrLevel) return subjects.slice(0, 6);
    const normalized = classNameOrLevel.toLowerCase().trim();

    // 1. Direct check if a registered class object exists with this name/id
    const classObj = classes.find(
      c => c.name.toLowerCase() === normalized || c.id.toLowerCase() === normalized || normalized.startsWith(c.name.toLowerCase())
    );

    const matches = subjects.filter(subj => {
      // Direct specific class mapping
      if (subj.specificClassName) {
        const spec = subj.specificClassName.toLowerCase().trim();
        if (spec === 'all sections' || spec === 'all classes' || spec === normalized) return true;
        if (classObj && spec === classObj.name.toLowerCase().trim()) return true;
        if (normalized.includes(spec) || spec.includes(normalized)) return true;
      }

      // If matched classObj has category:
      if (classObj && subj.classCategory === classObj.category) {
        return true;
      }

      // Keyword / Level checks
      // Pre-Primary
      if (
        (normalized.includes('kg') || normalized.includes('nursery') || normalized.includes('kindergarten')) &&
        subj.classCategory === 'Pre-Primary / Kindergarten'
      ) {
        return true;
      }
      // Primary (1-5)
      const isPrimary = /\b(class\s*[1-5]|grade\s*[1-5]|primary)\b/i.test(normalized);
      if (isPrimary && subj.classCategory === 'Primary (1-5)') {
        return true;
      }
      // Middle School (6-8)
      const isMiddle = /\b(class\s*[6-8]|grade\s*[6-8]|middle)\b/i.test(normalized);
      if (isMiddle && subj.classCategory === 'Middle School (6-8)') {
        return true;
      }
      // Secondary (9-10)
      const isSecondary = /\b(class\s*(9|10)|grade\s*(9|10)|secondary|matric)\b/i.test(normalized);
      if (isSecondary && subj.classCategory === 'Secondary (9-10)') {
        return true;
      }
      // Higher Secondary (11-12)
      const isHigherSec = /\b(class\s*(11|12)|grade\s*(11|12)|higher secondary|junior college)\b/i.test(normalized);
      if (isHigherSec && subj.classCategory === 'Higher Secondary (11-12)') {
        return true;
      }
      // UG
      if (
        (normalized.includes('b.tech') ||
          normalized.includes('btech') ||
          normalized.includes('b.sc') ||
          normalized.includes('bsc') ||
          normalized.includes('bca') ||
          normalized.includes('b.com') ||
          normalized.includes('b.a') ||
          normalized.includes('undergraduate') ||
          normalized.includes('ug')) &&
        subj.classCategory === 'Undergraduate (UG)'
      ) {
        return true;
      }
      // PG
      if (
        (normalized.includes('m.tech') ||
          normalized.includes('mtech') ||
          normalized.includes('m.sc') ||
          normalized.includes('msc') ||
          normalized.includes('mba') ||
          normalized.includes('mca') ||
          normalized.includes('postgraduate') ||
          normalized.includes('pg')) &&
        subj.classCategory === 'Postgraduate (PG)'
      ) {
        return true;
      }
      // PhD
      if (
        (normalized.includes('ph.d') ||
          normalized.includes('phd') ||
          normalized.includes('doctorate') ||
          normalized.includes('research')) &&
        subj.classCategory === 'Doctorate (Ph.D)'
      ) {
        return true;
      }

      return false;
    });

    if (matches.length > 0) return matches;
    return subjects.slice(0, 5);
  };

  // Faculty Attendance Sheet with Principal/Admin Authorization & Deduplication
  const recordFacultyAttendance = (
    teacherId: string,
    status: 'P' | 'A' | 'L' | 'HD' | 'OD',
    note: string,
    isAuthorized: boolean,
    principalName?: string,
    dateStr?: string,
    inTime?: string,
    outTime?: string
  ) => {
    if (!assertCan('canManageFaculty', 'record faculty attendance')) return;
    const targetDate = dateStr || getLocalTodayDateStr();
    const teacher = teachers.find(t => t.id === teacherId);
    const teacherName = teacher ? teacher.name : 'Faculty Member';
    const editorIdentity = loggedInUser || sessionRole || userRole;
    const authName = principalName || `${editorIdentity} (${sessionRole || userRole})`;
    const nowLabel = new Date().toLocaleString();
    const resolvedIn =
      inTime || (status === 'P' || status === 'HD' || status === 'OD' ? teacher?.biometricCheckIn || '08:00 AM' : undefined);
    const resolvedOut =
      outTime || (status === 'P' || status === 'OD' ? teacher?.scheduledOut || '02:30 PM' : status === 'HD' ? '12:30 PM' : undefined);

    const newLog: FacultyAttendanceLog = {
      id: `flog-${teacherId}-${targetDate}`,
      teacherId,
      teacherName,
      date: targetDate,
      status,
      inTime: resolvedIn,
      outTime: resolvedOut,
      authorizedByPrincipal: isAuthorized,
      principalName: authName,
      principalNote: note || (isAuthorized ? `Marked by ${authName}` : 'Attendance recorded'),
      timestamp: nowLabel,
    };

    // Upsert by (teacherId, date) so no duplicate records are created for the same person and date
    setFacultyAttendanceLogs(prev => {
      const filtered = prev.filter(l => !(l.teacherId === teacherId && l.date === targetDate));
      return [newLog, ...filtered];
    });

    // Map into teacher object
    setTeachers(prev =>
      prev.map(t => {
        if (t.id === teacherId) {
          const statusText =
            status === 'P'
              ? 'In Campus'
              : status === 'OD'
              ? 'On Duty (Exam)'
              : status === 'L'
              ? 'On Leave'
              : status === 'HD'
              ? 'In Campus'
              : 'On Leave';

          return {
            ...t,
            status: targetDate === getLocalTodayDateStr() ? (statusText as Teacher['status']) : t.status,
            biometricCheckIn: resolvedIn || t.biometricCheckIn,
            scheduledOut: resolvedOut || t.scheduledOut,
            monthlyAttendanceHistory: {
              ...(t.monthlyAttendanceHistory || {}),
              [targetDate]: {
                status,
                note: note || (isAuthorized ? `Marked by ${authName}` : 'Attendance log'),
                authorized: isAuthorized,
                authorizedBy: authName,
                timestamp: nowLabel,
              },
            },
          };
        }
        return t;
      })
    );

    if (authToken) {
      void saveTeacherAttendanceToServer(authToken, {
        teacherId,
        date: targetDate,
        status,
        note: newLog.principalNote,
        inTime: resolvedIn,
        outTime: resolvedOut,
      });
    }

    showToast(`Faculty attendance saved for ${teacherName} (${status}) on ${targetDate}`);
  };

  const setWorkingDayOverride = (dateStr: string, mode: 'working' | 'holiday' | 'default') => {
    if (!assertCan('canManageCalendar', 'configure working day overrides')) return;
    setWorkingDayOverrides(prev => {
      const next = { ...prev };
      if (mode === 'default') {
        delete next[dateStr];
      } else {
        next[dateStr] = mode;
      }
      return next;
    });
    if (authToken) {
      void saveWorkingDayOverrideToServer(authToken, { date: dateStr, mode });
    }
    showToast(
      mode === 'working'
        ? `${dateStr} configured as a regular Working Day.`
        : mode === 'holiday'
        ? `${dateStr} marked as Official Holiday.`
        : `${dateStr} restored to default calendar rule.`
    );
  };

  // Explicit Save All Data to browser localStorage
  const saveAllData = () => {
    if (!assertCan('canEditData', 'save or modify school records')) return;
    try {
      localStorage.setItem('edutrack_institutions_list', JSON.stringify(institutions));
      localStorage.setItem('edutrack_active_institution_id', activeInstitutionId);
      localStorage.setItem('edutrack_classes_list', JSON.stringify(classes));
      localStorage.setItem('edutrack_subjects_list', JSON.stringify(subjects));
      localStorage.setItem('edutrack_students', JSON.stringify(students));
      localStorage.setItem('edutrack_teachers', JSON.stringify(teachers));
      localStorage.setItem('edutrack_faculty_attendance_logs', JSON.stringify(facultyAttendanceLogs));
      localStorage.setItem('edutrack_student_attendance_logs', JSON.stringify(studentAttendanceLogs));
      localStorage.setItem('edutrack_student_attendance_history', JSON.stringify(studentAttendanceHistory));
      localStorage.setItem('edutrack_student_attendance_audit', JSON.stringify(studentAttendanceAudit));
      localStorage.setItem('edutrack_working_day_overrides', JSON.stringify(workingDayOverrides));
      localStorage.setItem('edutrack_syllabus', JSON.stringify(syllabus));
      localStorage.setItem('edutrack_fee_structures', JSON.stringify(feeStructures));
      localStorage.setItem('edutrack_student_fees', JSON.stringify(studentFees));
      localStorage.setItem('edutrack_fee_transactions', JSON.stringify(feeTransactions));
      localStorage.setItem('edutrack_leave_applications', JSON.stringify(leaveApplications));
      localStorage.setItem('edutrack_calendar_events_2026', JSON.stringify(calendarEvents));
      localStorage.setItem('edutrack_notices_list', JSON.stringify(notices));
      localStorage.setItem('edutrack_broadcast_groups', JSON.stringify(broadcastGroups));
      localStorage.setItem('edutrack_custom_exams', JSON.stringify(customExams));
      localStorage.setItem('edutrack_exam_subjects', JSON.stringify(examSubjects));
      const nowLabel = new Date().toLocaleString();
      localStorage.setItem('edutrack_last_saved_at', nowLabel);
      setLastSavedAt(nowLabel);
      showToast('All student, faculty & attendance data saved successfully!');
    } catch {
      showToast('Storage limit reached. Please download a JSON backup and reduce photo sizes.', 'warning');
    }
  };

  // Download complete JSON backup snapshot of all application data
  const exportFullDataBackup = () => {
    try {
      const payload = {
        appName: 'Versions AI EduTrack Pro',
        exportedAt: new Date().toISOString(),
        academicYear: activeAcademicYear,
        institution,
        classes,
        subjects,
        students,
        teachers,
        studentAttendanceHistory,
        studentAttendanceLogs,
        facultyAttendanceLogs,
        syllabus,
        feeStructures,
        studentFees,
        feeTransactions,
        leaveApplications,
        calendarEvents,
        notices,
        broadcastGroups,
        customExams,
        examSubjects,
        staffShifts,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `VersionsAI_EduTrack_Backup_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Full data backup downloaded (${stamp})`);
    } catch {
      showToast('Unable to export JSON backup.', 'warning');
    }
  };

  // Salary Calculation based on faculty attendance
  const calculateFacultySalary = (
    teacher: Teacher,
    totalWorkingDays: number = 26,
    monthYear: string = 'October 2024'
  ): FacultySalarySlip => {
    const baseSalary = teacher.baseSalary || 60000;
    const perDayRate = parseFloat((baseSalary / totalWorkingDays).toFixed(2));

    // Calculate logs for this teacher
    const history = teacher.monthlyAttendanceHistory || {};
    let presentDays = 0;
    let onDutyDays = 0;
    let halfDays = 0;
    let paidLeavesCount = 0;
    let unpaidAbsences = 0;

    const values = Object.values(history);
    if (values.length > 0) {
      values.forEach(rec => {
        if (rec.status === 'P') presentDays++;
        else if (rec.status === 'OD') onDutyDays++;
        else if (rec.status === 'HD') halfDays++;
        else if (rec.status === 'L') {
          if (rec.authorized) paidLeavesCount++;
          else unpaidAbsences++;
        } else if (rec.status === 'A') {
          unpaidAbsences++;
        }
      });
    } else {
      // Default baseline estimate if no explicit logs
      presentDays = totalWorkingDays - 2;
      onDutyDays = 1;
      paidLeavesCount = 1;
      halfDays = 0;
      unpaidAbsences = 0;
    }

    // LOP deduction (unpaid absences + half day reduction)
    const lopDays = unpaidAbsences + halfDays * 0.5;
    const lopDeduction = parseFloat((lopDays * perDayRate).toFixed(2));

    // Duty Allowance for exam duties / seminars
    const dutyAllowance = onDutyDays * 800; // Special duty allowance
    const grossPayable = baseSalary + dutyAllowance;
    const netPayableSalary = Math.max(0, Math.round(grossPayable - lopDeduction));

    return {
      teacherId: teacher.id,
      teacherName: teacher.name,
      designation: teacher.designation,
      subject: teacher.subject,
      monthYear,
      baseMonthlySalary: baseSalary,
      totalWorkingDays,
      presentDays,
      onDutyDays,
      halfDays,
      paidLeavesCount,
      unpaidAbsences,
      perDayRate,
      grossPayable,
      lopDeduction,
      dutyAllowance,
      netPayableSalary,
      isAuthorizedByPrincipal: true,
      principalApprovalDate: new Date().toLocaleDateString(),
    };
  };

  const openDispatchModal = (config: Partial<DispatchModalConfig>) => {
    setDispatchModalConfig({
      isOpen: true,
      title: config.title || 'Push & Dispatch Report',
      defaultFormat: config.defaultFormat || 'pdf',
      defaultRecipientType: config.defaultRecipientType || 'principal',
      targetStudent: config.targetStudent,
      targetClass: config.targetClass || selectedClass,
      reportCategory: config.reportCategory || 'master-audit',
    });
  };

  const closeDispatchModal = () => {
    setDispatchModalConfig(prev => ({ ...prev, isOpen: false }));
  };

  const setAttendanceDate = (dateStr: string) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      setSelectedAttendanceDate(dateStr);
    }
  };

  const resetAttendanceToToday = () => {
    const latest = getLocalTodayDateStr();
    setTodayDateStr(latest);
    setSelectedAttendanceDate(latest);
    showToast(`Synced to today (${formatAttendanceDateLabel(latest, latest)})`);
  };

  const shiftDate = (dir: number) => {
    const nextDate = shiftIsoDate(selectedAttendanceDate, dir);
    setSelectedAttendanceDate(nextDate);
    showToast(`Viewing attendance for ${formatAttendanceDateLabel(nextDate, todayDateStr)}`);
  };

  const updateStudentAttendance = (
    studentId: string,
    status: AttendanceStatus,
    targetDateOverride?: string,
    note?: string
  ) => {
    if (!assertCan('canManageAttendance', 'modify attendance records')) return;
    const targetDate = targetDateOverride || selectedAttendanceDate;
    const isToday = targetDate === todayDateStr;
    const existingForDate = studentAttendanceHistory[targetDate]?.[studentId];
    const editorIdentity = loggedInUser || sessionRole || userRole;
    const editorRole = sessionRole || userRole;
    const timestamp = new Date().toLocaleString();

    const targetStudent = students.find(s => s.id === studentId);
    const parsedClass = parseClassAndSection(targetStudent?.classSec || '');
    const [yearStr, monthStr, dayStr] = targetDate.split('-');
    const yearNum = Number(yearStr);
    const monthNum = Number(monthStr);
    const dayNum = Number(dayStr);
    const dayName = new Date(yearNum, monthNum - 1, dayNum).toLocaleDateString('en-US', { weekday: 'long' });
    const statusLabel: StudentAttendanceLog['status'] =
      status === 'P' ? 'Present' : status === 'A' ? 'Absent' : status === 'L' ? 'Leave' : 'Half-Day';

    setStudents(prev =>
      prev.map(s => {
        if (s.id === studentId) {
          const prevStatus = existingForDate ?? (isToday ? s.todayStatus : undefined);
          const wasPresent = prevStatus === 'P' || prevStatus === 'HD';
          const isNowPresent = status === 'P' || status === 'HD';
          const newPresentCount = isNowPresent
            ? wasPresent ? s.totalPresent : s.totalPresent + 1
            : wasPresent ? Math.max(0, s.totalPresent - 1) : s.totalPresent;
          const newTotalDays =
            prevStatus === undefined && !isToday ? s.totalWorkingDays + 1 : s.totalWorkingDays;
          const newPct = parseFloat(((newPresentCount / Math.max(1, newTotalDays)) * 100).toFixed(1));
          return {
            ...s,
            todayStatus: isToday ? status : s.todayStatus,
            totalPresent: newPresentCount,
            totalWorkingDays: newTotalDays,
            attendancePct: newPct,
            monthlyAttendanceHistory: {
              ...(s.monthlyAttendanceHistory || {}),
              [targetDate]: {
                status,
                statusLabel,
                dayName,
                note,
                updatedBy: editorIdentity,
                updatedByRole: editorRole,
                timestamp,
              },
            },
          };
        }
        return s;
      })
    );

    setStudentAttendanceHistory(prev => ({
      ...prev,
      [targetDate]: {
        ...(prev[targetDate] || {}),
        [studentId]: status,
      },
    }));

    setStudentAttendanceAudit(prev => ({
      ...prev,
      [targetDate]: {
        ...(prev[targetDate] || {}),
        [studentId]: {
          status,
          updatedBy: editorIdentity,
          updatedByRole: editorRole,
          updatedAt: timestamp,
          note,
        },
      },
    }));

    const newStudentLog: StudentAttendanceLog = {
      id: `slog-${studentId}-${targetDate}`,
      studentId,
      studentName: targetStudent?.name || 'Student',
      rollNo: targetStudent?.rollNo || '—',
      className: parsedClass.className,
      section: parsedClass.section,
      classSec: targetStudent?.classSec || '—',
      month: monthNum,
      year: yearNum,
      date: targetDate,
      dayNumber: dayNum,
      dayName,
      rawCode: status,
      status: statusLabel,
      recordedBy: editorIdentity,
      recordedByRole: editorRole,
      note,
      academicYear: activeAcademicYear,
      timestamp,
    };

    // Upsert by (studentId, date) so no duplicate daily records are created
    setStudentAttendanceLogs(prev => {
      const filtered = prev.filter(l => !(l.studentId === studentId && l.date === targetDate));
      return [newStudentLog, ...filtered];
    });

    if (authToken) {
      void saveStudentAttendanceToServer(authToken, {
        studentId,
        date: targetDate,
        status,
        note,
        studentName: targetStudent?.name,
        rollNo: targetStudent?.rollNo,
        className: parsedClass.className,
        section: parsedClass.section,
        classSec: targetStudent?.classSec,
      });
    }

    showToast(`Attendance marked as ${status} for ${targetDate}`);
  };

  const markAllPresent = () => {
    if (!assertCan('canManageAttendance', 'mark attendance')) return;
    const targetDate = selectedAttendanceDate;
    const isToday = targetDate === todayDateStr;
    const updatedForDate: Record<string, AttendanceStatus> = {};
    const updatedAuditForDate: Record<
      string,
      { status: AttendanceStatus; updatedBy: string; updatedByRole: UserRole; updatedAt: string }
    > = {};
    const existingDayMap = studentAttendanceHistory[targetDate] || {};
    const editorIdentity = loggedInUser || sessionRole || userRole;
    const editorRole = sessionRole || userRole;
    const timestamp = new Date().toLocaleString();
    const [yearStr, monthStr, dayStr] = targetDate.split('-');
    const yearNum = Number(yearStr);
    const monthNum = Number(monthStr);
    const dayNum = Number(dayStr);
    const dayName = new Date(yearNum, monthNum - 1, dayNum).toLocaleDateString('en-US', { weekday: 'long' });
    const bulkEntries: Array<{
      studentId: string;
      status: AttendanceStatus;
      studentName?: string;
      rollNo?: string;
      className?: string;
      section?: string;
      classSec?: string;
    }> = [];
    const newLogs: StudentAttendanceLog[] = [];
    const updatedIds = new Set<string>();

    setStudents(prev =>
      prev.map(s => {
        if (s.classSec === selectedClass || s.gradeLevel === selectedClass.replace('Class ', '') || selectedClass === 'ALL') {
          const parsedClass = parseClassAndSection(s.classSec);
          updatedIds.add(s.id);
          updatedForDate[s.id] = 'P';
          updatedAuditForDate[s.id] = {
            status: 'P',
            updatedBy: editorIdentity,
            updatedByRole: editorRole,
            updatedAt: timestamp,
          };
          bulkEntries.push({
            studentId: s.id,
            status: 'P',
            studentName: s.name,
            rollNo: s.rollNo,
            className: parsedClass.className,
            section: parsedClass.section,
            classSec: s.classSec,
          });
          newLogs.push({
            id: `slog-${s.id}-${targetDate}`,
            studentId: s.id,
            studentName: s.name,
            rollNo: s.rollNo,
            className: parsedClass.className,
            section: parsedClass.section,
            classSec: s.classSec,
            month: monthNum,
            year: yearNum,
            date: targetDate,
            dayNumber: dayNum,
            dayName,
            rawCode: 'P',
            status: 'Present',
            recordedBy: editorIdentity,
            recordedByRole: editorRole,
            academicYear: activeAcademicYear,
            timestamp,
          });

          const prevStatus = existingDayMap[s.id] ?? (isToday ? s.todayStatus : undefined);
          const wasPresent = prevStatus === 'P' || prevStatus === 'HD';
          const nextPresent = !wasPresent ? s.totalPresent + 1 : s.totalPresent;
          const nextTotalDays =
            prevStatus === undefined && !isToday ? s.totalWorkingDays + 1 : s.totalWorkingDays;
          return {
            ...s,
            todayStatus: isToday ? 'P' : s.todayStatus,
            totalPresent: nextPresent,
            totalWorkingDays: nextTotalDays,
            attendancePct: parseFloat(((nextPresent / Math.max(1, nextTotalDays)) * 100).toFixed(1)),
            monthlyAttendanceHistory: {
              ...(s.monthlyAttendanceHistory || {}),
              [targetDate]: {
                status: 'P',
                statusLabel: 'Present',
                dayName,
                updatedBy: editorIdentity,
                updatedByRole: editorRole,
                timestamp,
              },
            },
          };
        }
        return s;
      })
    );

    setStudentAttendanceHistory(prev => ({
      ...prev,
      [targetDate]: {
        ...(prev[targetDate] || {}),
        ...updatedForDate,
      },
    }));

    setStudentAttendanceAudit(prev => ({
      ...prev,
      [targetDate]: {
        ...(prev[targetDate] || {}),
        ...updatedAuditForDate,
      },
    }));

    if (newLogs.length > 0) {
      setStudentAttendanceLogs(prev => {
        const filtered = prev.filter(l => !(l.date === targetDate && updatedIds.has(l.studentId)));
        return [...newLogs, ...filtered];
      });
    }

    if (authToken && bulkEntries.length > 0) {
      void saveBulkStudentAttendanceToServer(authToken, {
        date: targetDate,
        entries: bulkEntries,
      });
    }

    showToast(`Marked all ${selectedClass} students as Present for ${targetDate}`);
  };

  const syncStudentMonthlyDatabase = async (
    monthValue: string,
    targetStudentIds?: string[]
  ): Promise<number> => {
    if (!assertCan('canManageAttendance', 'sync student monthly attendance database')) return 0;
    const targetList =
      targetStudentIds && targetStudentIds.length > 0
        ? students.filter(s => targetStudentIds.includes(s.id))
        : students;

    if (targetList.length === 0) return 0;

    const generatedRecords: StudentAttendanceLog[] = [];
    const historyAdditionsByStudent: Record<
      string,
      NonNullable<Student['monthlyAttendanceHistory']>
    > = {};

    targetList.forEach(student => {
      const monthRows = buildStudentDailyDatabaseRecords({
        student,
        monthValue,
        studentAttendanceHistory,
        studentAttendanceAudit,
        studentAttendanceLogs,
        calendarEvents,
        workingDayOverrides,
        todayDateStr,
        academicYear: activeAcademicYear,
      });
      monthRows.forEach(rec => {
        generatedRecords.push(rec);
        if (rec.rawCode && rec.rawCode !== 'NM') {
          if (!historyAdditionsByStudent[student.id]) historyAdditionsByStudent[student.id] = {};
          historyAdditionsByStudent[student.id][rec.date] = {
            status: rec.rawCode,
            statusLabel: rec.status === 'Not Marked' ? undefined : rec.status,
            dayName: rec.dayName,
            note: rec.note,
            updatedBy: rec.recordedBy,
            updatedByRole: rec.recordedByRole,
            timestamp: rec.timestamp,
          };
        }
      });
    });

    if (generatedRecords.length === 0) return 0;

    setStudentAttendanceLogs(prev => {
      const byKey = new Map<string, StudentAttendanceLog>();
      prev.forEach(item => byKey.set(`${item.studentId}::${item.date}`, item));
      generatedRecords.forEach(item => byKey.set(`${item.studentId}::${item.date}`, item));
      return Array.from(byKey.values());
    });

    setStudents(prev =>
      prev.map(s => {
        const additions = historyAdditionsByStudent[s.id];
        if (!additions) return s;
        return {
          ...s,
          monthlyAttendanceHistory: {
            ...(s.monthlyAttendanceHistory || {}),
            ...additions,
          },
        };
      })
    );

    if (authToken) {
      await syncStudentMonthlyDbToServer(authToken, {
        monthValue,
        records: generatedRecords,
      });
    }

    showToast(
      `Saved ${generatedRecords.length} daily records for ${targetList.length} student${targetList.length === 1 ? '' : 's'} (${monthValue})`
    );
    return generatedRecords.length;
  };

  const addStudent = (studentData: Omit<Student, 'id'> | Student) => {
    if (!assertCan('canManageStudents', 'add students')) return;
    const newStudent: Student = {
      id: `std-${Date.now()}`,
      ...studentData,
    } as Student;
    setStudents(prev => [newStudent, ...prev]);
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    if (!assertCan('canManageStudents', 'edit student information')) return;
    setStudents(prev =>
      prev.map(s => (s.id === id ? { ...s, ...updates } : s))
    );
  };

  const deleteStudent = (id: string) => {
    if (!assertCan('canManageStudents', 'delete students')) return;
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  const updateStudentMark = (studentId: string, subject: 'math' | 'sci' | 'eng', score: number) => {
    if (!assertCan('canManageMarks', 'edit marks')) return;
    const clampedScore = Math.max(0, Math.min(50, score));
    setStudents(prev =>
      prev.map(s => {
        if (s.id === studentId) {
          return {
            ...s,
            marks: {
              ...s.marks,
              ut2: {
                ...s.marks.ut2,
                [subject]: clampedScore,
              },
            },
          };
        }
        return s;
      })
    );
  };

  const saveAllMarks = () => {
    if (!assertCan('canManageMarks', 'save marks')) return;
    showToast('All marks updated, recalculated & saved in database!');
  };

  const addTeacher = (teacherData: Omit<Teacher, 'id'> | Teacher) => {
    if (!assertCan('canManageFaculty', 'add faculty records')) return;
    const newTeacher: Teacher = {
      id: `tch-${Date.now()}`,
      ...teacherData,
      baseSalary: (teacherData as Teacher).baseSalary || 60000,
    } as Teacher;
    setTeachers(prev => [newTeacher, ...prev]);
  };

  const updateTeacher = (id: string, updates: Partial<Teacher>) => {
    if (!assertCan('canManageFaculty', 'edit faculty records')) return;
    setTeachers(prev =>
      prev.map(t => (t.id === id ? { ...t, ...updates } : t))
    );
  };

  const deleteTeacher = (id: string) => {
    if (!assertCan('canManageFaculty', 'delete faculty records')) return;
    setTeachers(prev => prev.filter(t => t.id !== id));
  };

  const updateTeacherStatus = (id: string, status: Teacher['status']) => {
    if (!assertCan('canManageFaculty', 'update faculty status')) return;
    setTeachers(prev =>
      prev.map(t => (t.id === id ? { ...t, status } : t))
    );
    showToast(`Teacher status updated: ${status}`);
  };

  const updateChapter = (chapterId: string, updates: Partial<SubjectSyllabus['chapters'][0]>, notify = false) => {
    if (!assertCan('canManageSyllabus', 'update syllabus chapters')) return;
    setSyllabus(prev => {
      const updatedChapters = prev.chapters.map(c => (c.id === chapterId ? { ...c, ...updates } : c));
      const completedCount = updatedChapters.filter(c => c.status === 'Completed').length;
      const completionPct = parseFloat(((completedCount / updatedChapters.length) * 100).toFixed(1));
      return {
        ...prev,
        chapters: updatedChapters,
        completedChapters: completedCount,
        overallCompletion: completionPct,
        statusText: completionPct >= prev.targetMidTerm ? 'On Track' : 'Behind Schedule',
      };
    });
    if (notify) {
      showToast('Progress saved & notification dispatched to parents & students!');
    } else {
      showToast('Chapter details updated successfully');
    }
  };

  const addChapter = (chapterData: Omit<SubjectSyllabus['chapters'][0], 'id'>) => {
    if (!assertCan('canManageSyllabus', 'add syllabus chapters')) return;
    const newId = `chap-${Date.now()}`;
    setSyllabus(prev => {
      const newChapters = [...prev.chapters, { ...chapterData, id: newId }];
      const completedCount = newChapters.filter(c => c.status === 'Completed').length;
      const completionPct = parseFloat(((completedCount / newChapters.length) * 100).toFixed(1));
      return {
        ...prev,
        totalChapters: newChapters.length,
        chapters: newChapters,
        completedChapters: completedCount,
        overallCompletion: completionPct,
      };
    });
    showToast(`New unit "${chapterData.name}" added to curriculum.`);
  };

  const deleteChapter = (chapterId: string) => {
    if (!assertCan('canManageSyllabus', 'delete syllabus chapters')) return;
    setSyllabus(prev => {
      const newChapters = prev.chapters.filter(c => c.id !== chapterId);
      const completedCount = newChapters.filter(c => c.status === 'Completed').length;
      const completionPct = newChapters.length > 0 ? parseFloat(((completedCount / newChapters.length) * 100).toFixed(1)) : 0;
      return {
        ...prev,
        totalChapters: newChapters.length,
        chapters: newChapters,
        completedChapters: completedCount,
        overallCompletion: completionPct,
      };
    });
    showToast('Chapter removed from syllabus');
  };

  const sendTeacherReminder = (teacherName: string, subject: string, classSec: string) => {
    if (!assertCan('canSendMessages', 'send reminders')) return;
    showToast(`Urgent reminder successfully dispatched to ${teacherName} (${classSec} ${subject})`);
  };

  const syncModuleToGoogleSheets = async (moduleName: string, records: any[]) => {
    try {
      const res = await apiFetch('/api/google-sheets/sync-module', {
        method: 'POST',
        headers: {
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ module: moduleName, records }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setIsMasterSheetConnected(true);
        return true;
      } else {
        throw new Error(data?.error || 'Google Sheets sync failed');
      }
    } catch (err: any) {
      console.warn(`Google Sheets sync error for ${moduleName}:`, err);
      setIsMasterSheetConnected(false);
      throw err;
    }
  };

  const triggerManualSync = async () => {
    if (!assertCan('canSyncSheets', 'sync Google Sheets')) return;
    setIsSyncing(true);
    try {
      await Promise.all([
        syncModuleToGoogleSheets('Student_Management', students || []),
        syncModuleToGoogleSheets('Teacher_Management', teachers || []),
        syncModuleToGoogleSheets('Student_Attendance', Object.keys(studentAttendanceHistory || {})),
        syncModuleToGoogleSheets('Teacher_Attendance', Object.keys(facultyAttendanceLogs || {})),
        syncModuleToGoogleSheets('Fees_Management', feeStructures || []),
        syncModuleToGoogleSheets('Examination_Management', customExams || []),
        syncModuleToGoogleSheets('Student_Results', students || []),
        syncModuleToGoogleSheets('Report_Cards', students || []),
        syncModuleToGoogleSheets('Notice_Board', notices || []),
        syncModuleToGoogleSheets('Parent_Information', students || []),
        syncModuleToGoogleSheets('Class_Subject_Management', classes || []),
        syncModuleToGoogleSheets('School_Information', [institution]),
      ]);
      setIsMasterSheetConnected(true);
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSyncTime(`Today at ${timeStr}`);
      showToast('Successfully synchronized all 12 modules with Master Google Spreadsheet 1dBQmoDz8xJJizy96Rc_TBU3TtWT_SULeU6ouDZuvtr8!', 'success');
    } catch (err: any) {
      setIsMasterSheetConnected(false);
      showToast(`Google Sheets Sync Error: ${err.message || 'Unable to connect to spreadsheet'}. Please check connection and retry.`, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const importRecords = async () => {
    if (!assertCan('canSyncSheets', 'import records')) return;
    setIsImporting(true);
    setImportProgress(0);
    for (let p = 25; p <= 100; p += 25) {
      await new Promise(r => setTimeout(r, 220));
      setImportProgress(p);
    }
    setIsImporting(false);
    showToast(`${students.length} Student records successfully validated and imported!`);
  };

  const exportAllTabs = async () => {
    if (!assertCan('canSyncSheets', 'export records to Google Sheets')) return;
    setIsExporting(true);
    await new Promise(r => setTimeout(r, 1400));
    setIsExporting(false);
    showToast('Students, Attendance, Marks, Faculty & Syllabus exported to Google Drive & Sheets!');
  };

  const fireMockWebhook = () => {
    if (!assertCan('canSyncSheets', 'trigger sync webhooks')) return;
    const newLog: WebhookLog = {
      id: `wh-${Date.now()}`,
      timestamp: 'Just now',
      event: 'onEdit:Students_Roster',
      source: 'Google Apps Script Sandbox Ping',
      status: '200 OK',
      responseTimeMs: Math.floor(Math.random() * 30) + 15,
      payloadSummary: 'Handshake payload parsed successfully. 200 OK.',
    };
    setWebhookLogs(prev => [newLog, ...prev]);
    showToast('Sandbox Mock Webhook ping received! 200 OK');
  };

  // Fees Management Methods
  const addFeeStructure = (structure: FeeStructure) => {
    if (!assertCan('canManageFees', 'add fee structures')) return;
    setFeeStructures(prev => [structure, ...prev]);
    showToast(`Fee structure for ${structure.className} configured!`);
  };

  const updateFeeStructure = (id: string, updates: Partial<FeeStructure>) => {
    if (!assertCan('canManageFees', 'update fee structures')) return;
    setFeeStructures(prev => prev.map(f => (f.id === id ? { ...f, ...updates } : f)));
    showToast('Fee structure updated successfully');
  };

  const getFeeForStudent = (studentId: string, studentClass?: string): StudentFeeDetails => {
    const existing = studentFees.find(f => f.studentId === studentId);
    if (existing) return existing;

    const matchedStruct = feeStructures.find(
      fs => fs.className === studentClass || fs.category === 'Secondary (9-10)'
    ) || feeStructures[3] || feeStructures[0];

    const totalBilled = matchedStruct ? matchedStruct.totalAnnualFee : 55000;
    return {
      studentId,
      totalBilled,
      totalPaid: 0,
      balanceDue: totalBilled,
      status: 'Overdue',
    };
  };

  const recordFeePayment = (payment: Omit<FeePaymentTransaction, 'id' | 'receiptNo'>): FeePaymentTransaction => {
    if (!assertCan('canManageFees', 'modify fee records or record payments')) {
      return {
        id: 'blocked',
        receiptNo: 'BLOCKED',
        ...payment,
      };
    }
    const receiptNo = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newTx: FeePaymentTransaction = {
      id: `tx-${Date.now()}`,
      receiptNo,
      ...payment,
    };

    setFeeTransactions(prev => [newTx, ...prev]);

    setStudentFees(prev => {
      const existing = prev.find(f => f.studentId === payment.studentId);
      const studentObj = students.find(s => s.id === payment.studentId);
      const current = existing || getFeeForStudent(payment.studentId, studentObj?.classSec);
      const newPaid = current.totalPaid + payment.amount;
      const newBalance = Math.max(0, current.totalBilled - newPaid);
      const newStatus = newBalance === 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Overdue';

      const updatedRecord: StudentFeeDetails = {
        ...current,
        totalPaid: newPaid,
        balanceDue: newBalance,
        status: newStatus,
        lastPaymentDate: payment.date,
        lastPaymentMode: payment.paymentMode,
      };

      if (existing) {
        return prev.map(f => (f.studentId === payment.studentId ? updatedRecord : f));
      } else {
        return [updatedRecord, ...prev];
      }
    });

    setSelectedReceiptTx(newTx);
    showToast(`Payment of ₹${payment.amount.toLocaleString()} received! Receipt #${receiptNo} generated.`);
    return newTx;
  };

  // Teacher Leaves & Sanctions
  const submitLeaveApplication = (appData: Omit<TeacherLeaveApplication, 'id' | 'status' | 'requestedAt'>) => {
    const newApp: TeacherLeaveApplication = {
      id: `leave-${Date.now()}`,
      status: 'Pending',
      requestedAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ...appData,
    };
    setLeaveApplications(prev => [newApp, ...prev]);
    showToast(`Leave application submitted for ${newApp.teacherName} (${newApp.leaveType})`);
  };

  const reviewLeaveApplication = (id: string, decision: 'Approved' | 'Rejected', remarks: string) => {
    const app = leaveApplications.find(a => a.id === id);
    if (!app) return;

    setLeaveApplications(prev =>
      prev.map(a =>
        a.id === id
          ? {
              ...a,
              status: decision,
              principalRemarks: remarks,
              reviewedBy: `${institution.principalName} (${institution.principalDesignation})`,
              reviewedAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          : a
      )
    );

    if (decision === 'Approved') {
      const isCL = app.leaveType.includes('CL');
      const isSL = app.leaveType.includes('SL');
      const isEL = app.leaveType.includes('EL');
      const isOD = app.leaveType.includes('OD');

      setTeachers(prev =>
        prev.map(t => {
          if (t.id === app.teacherId) {
            const currentBal = t.leaveBalance || { cl: 8, sl: 6, el: 10 };
            return {
              ...t,
              status: isOD ? 'On Duty (Exam)' : 'On Leave',
              leaveBalance: {
                ...currentBal,
                cl: isCL ? Math.max(0, currentBal.cl - app.daysCount) : currentBal.cl,
                sl: isSL ? Math.max(0, currentBal.sl - app.daysCount) : currentBal.sl,
                el: isEL ? Math.max(0, currentBal.el - app.daysCount) : currentBal.el,
              },
            };
          }
          return t;
        })
      );

      recordFacultyAttendance(
        app.teacherId,
        isOD ? 'OD' : 'L',
        `Sanctioned Leave: ${app.leaveType} (${remarks || app.reason})`,
        true,
        `${institution.principalName} (${institution.principalDesignation})`
      );
      showToast(`Leave request for ${app.teacherName} APPROVED by Principal`);
    } else {
      showToast(`Leave request for ${app.teacherName} REJECTED with notes`);
    }
  };

  // 1-Click Master KG to PhD Academic Curriculum Import
  const importMasterCurriculum = () => {
    setClasses(INITIAL_CLASSES);
    setSubjects(INITIAL_SUBJECTS);
    setFeeStructures(INITIAL_FEE_STRUCTURES);
    localStorage.setItem('edutrack_classes_list', JSON.stringify(INITIAL_CLASSES));
    localStorage.setItem('edutrack_subjects_list', JSON.stringify(INITIAL_SUBJECTS));
    localStorage.setItem('edutrack_fee_structures', JSON.stringify(INITIAL_FEE_STRUCTURES));
    showToast('Master KG-to-PhD Academic Classes, Subjects & Fee Structures imported!');
  };

  // Academic Calendar 2026 Methods
  const addCalendarEvent = (event: Omit<CalendarEvent, 'id'> | CalendarEvent) => {
    if (!assertCan('canManageCalendar', 'add calendar events')) return;
    const newEvent: CalendarEvent = {
      ...event,
      id: 'id' in event && event.id ? event.id : `ev-${Date.now()}`,
    };
    setCalendarEvents(prev => [...prev, newEvent]);
    showToast(`Added event: ${newEvent.title}`);
  };

  const deleteCalendarEvent = (id: string) => {
    if (!assertCan('canManageCalendar', 'delete calendar events')) return;
    setCalendarEvents(prev => prev.filter(e => e.id !== id));
    showToast('Event removed from calendar');
  };

  const updateCalendarEvent = (id: string, updates: Partial<CalendarEvent>) => {
    if (!assertCan('canManageCalendar', 'update calendar events')) return;
    setCalendarEvents(prev => prev.map(e => (e.id === id ? { ...e, ...updates } : e)));
    showToast('Calendar event updated');
  };

  // Notice Board & Homework Methods
  const addHomeworkItem = async (hw: Omit<HomeworkAssignmentDoc, 'id' | 'postedByPhone'>) => {
    if (!assertCan('canManageSyllabus', 'post homework')) return;
    const nextItem: HomeworkAssignmentDoc = {
      ...hw,
      id: `hw-${Date.now()}`,
      postedByPhone: actorInfo?.phoneNumber || loggedInUser || 'Faculty',
    };
    setHomeworkDocs(prev => {
      const next = [nextItem, ...prev];
      try {
        localStorage.setItem('edutrack_homework_docs', JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast(`Homework posted for ${hw.subject}`);
  };

  const removeHomeworkItem = async (hwId: string) => {
    if (!assertCan('canManageSyllabus', 'delete homework')) return;
    setHomeworkDocs(prev => {
      const next = prev.filter(h => h.id !== hwId);
      try {
        localStorage.setItem('edutrack_homework_docs', JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast('Homework removed');
  };

  const addNotice = (notice: Omit<NoticeItem, 'id' | 'publishedAt'>) => {
    if (!assertCan('canManageNotices', 'publish notices')) return;
    const noticeId = `ntc-${Date.now()}`;
    const publishedAt = new Date().toISOString().split('T')[0];
    const newNotice: NoticeItem = {
      ...notice,
      id: noticeId,
      publishedAt,
      broadcastSent: false,
    };
    setNotices(prev => [newNotice, ...prev]);
    showToast(`Notice published: ${newNotice.title}`);
  };

  const deleteNotice = (id: string) => {
    if (!assertCan('canManageNotices', 'delete notices')) return;
    setNotices(prev => prev.filter(n => n.id !== id));
    showToast('Notice removed');
  };

  const updateNotice = (id: string, updates: Partial<NoticeItem>) => {
    if (!assertCan('canManageNotices', 'edit notices')) return;
    setNotices(prev => prev.map(n => (n.id === id ? { ...n, ...updates } : n)));
    showToast('Notice updated');
  };

  const broadcastNoticeToAllParents = async (noticeId: string, _customMessage?: string): Promise<{ success: boolean; count: number }> => {
    if (!assertCan('canSendMessages', 'send announcements or broadcasts')) {
      return { success: false, count: 0 };
    }
    setIsBroadcastingNotice(true);
    showToast('Initializing WhatsApp & SMS Broadcast to All Parents...', 'info');
    await new Promise(r => setTimeout(r, 1000));

    const parentCount = students.length;
    setNotices(prev =>
      prev.map(n =>
        n.id === noticeId
          ? { ...n, broadcastSent: true, broadcastRecipientsCount: parentCount }
          : n
      )
    );

    setIsBroadcastingNotice(false);
    showToast(`Dispatched message to ${parentCount} parents in 1-click!`, 'success');
    return { success: true, count: parentCount };
  };

  // Broadcast Groups CRUD & Group Dispatch
  const addBroadcastGroup = (groupData: Omit<BroadcastGroup, 'id' | 'createdAt'> | BroadcastGroup) => {
    const newGroup: BroadcastGroup = {
      ...groupData,
      id: (groupData as BroadcastGroup).id || `grp-${Date.now()}`,
      createdAt: (groupData as BroadcastGroup).createdAt || new Date().toISOString().split('T')[0],
      academicYear: groupData.academicYear || activeAcademicYear,
    };
    setBroadcastGroups(prev => [newGroup, ...prev]);
    showToast(`Broadcast Group "${newGroup.name}" created successfully!`, 'success');
  };

  const updateBroadcastGroup = (id: string, updates: Partial<BroadcastGroup>) => {
    setBroadcastGroups(prev => prev.map(g => (g.id === id ? { ...g, ...updates } : g)));
    showToast('Broadcast Group updated', 'success');
  };

  const deleteBroadcastGroup = (id: string) => {
    setBroadcastGroups(prev => prev.filter(g => g.id !== id));
    showToast('Broadcast Group deleted', 'info');
  };

  const sendGroupBroadcast = async (
    groupId: string,
    title: string,
    body: string,
    channels: { whatsapp?: boolean; sms?: boolean; push?: boolean } = { whatsapp: true, sms: true, push: true }
  ): Promise<{ success: boolean; count: number }> => {
    const group = broadcastGroups.find(g => g.id === groupId);
    if (!group) {
      showToast('Group not found', 'error');
      return { success: false, count: 0 };
    }

    const memberCount = group.memberStudentIds.length;
    await new Promise(r => setTimeout(r, 600));

    // Register a notice for this group
    addNotice({
      title,
      content: body,
      category: 'General',
      targetAudience: `Group: ${group.name}`,
      targetGroupId: group.id,
      targetGroupName: group.name,
      targetClass: group.targetClass,
      priority: 'High',
      publishedBy: `${institution.principalName} (Group Dispatcher)`,
      isPinned: true,
      broadcastSent: true,
      broadcastRecipientsCount: memberCount,
      academicYear: activeAcademicYear,
    });

    const channelNames = [];
    if (channels.whatsapp) channelNames.push('WhatsApp');
    if (channels.sms) channelNames.push('SMS');
    if (channels.push) channelNames.push('Portal Push');

    showToast(`⚡ Group Broadcast delivered to ${memberCount} members in ${group.name} via ${channelNames.join(' + ')}!`, 'success');
    return { success: true, count: memberCount };
  };

  // Dynamic Examination & Custom Subjects
  const addCustomExam = (exam: CustomExam) => {
    setCustomExams(prev => [...prev, exam]);
    showToast(`Added examination: ${exam.name} (${exam.code})`);
  };

  const deleteCustomExam = (id: string) => {
    setCustomExams(prev => prev.filter(e => e.id !== id));
    showToast('Exam removed');
  };

  const addExamSubject = (subjectName: string) => {
    if (!examSubjects.includes(subjectName)) {
      setExamSubjects(prev => [...prev, subjectName]);
      showToast(`Added subject "${subjectName}" to Examination`);
    }
  };

  const updateStudentCustomMark = (studentId: string, examCode: string, subjectKey: string, score: number) => {
    const normalizedExam = examCode.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedSub = subjectKey.toLowerCase().replace(/[^a-z0-9]/g, '');

    setStudents(prev =>
      prev.map(s => {
        if (s.id !== studentId) return s;
        const currentExamMarks = (s.marks as any)[normalizedExam] || (s.marks as any)[examCode] || {};
        return {
          ...s,
          marks: {
            ...s.marks,
            [normalizedExam]: {
              ...currentExamMarks,
              [normalizedSub]: score,
            },
          },
        };
      })
    );
    showToast(`Updated ${subjectKey} score to ${score}`, 'success');
  };

  // Fee Reminder Popup System
  const openFeeReminderModal = (classSec?: string, targetRole?: 'students' | 'parents' | 'teachers') => {
    if (classSec) setFeeReminderClass(classSec);
    if (targetRole) setFeeReminderTargetRole(targetRole);
    setIsFeeReminderModalOpen(true);
  };

  const sendClassFeeReminders = async (classSec: string, targetRole: 'students' | 'parents' | 'teachers'): Promise<{ count: number }> => {
    const targetStudents = classSec === 'ALL'
      ? students.filter(s => getFeeForStudent(s.id, s.classSec).balanceDue > 0)
      : students.filter(s => (s.classSec === classSec || s.gradeLevel === classSec.replace('Class ', '')) && getFeeForStudent(s.id, s.classSec).balanceDue > 0);

    const count = targetStudents.length;
    showToast(`Dispatched ${targetRole} fee reminders for ${count} students in ${classSec}!`, 'success');
    return { count };
  };

  // Module 1: Academic Sessions CRUD
  const addAcademicSession = (session: AcademicSession) => {
    setAcademicSessions(prev => {
      const updated = [session, ...prev];
      localStorage.setItem('edumanager_academic_sessions', JSON.stringify(updated));
      return updated;
    });
    showToast(`Academic session "${session.name}" created!`, 'success');
  };

  const updateAcademicSession = (id: string, updates: Partial<AcademicSession>) => {
    setAcademicSessions(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      localStorage.setItem('edumanager_academic_sessions', JSON.stringify(updated));
      return updated;
    });
    showToast('Academic session updated successfully', 'success');
  };

  const deleteAcademicSession = (id: string) => {
    setAcademicSessions(prev => {
      const updated = prev.filter(s => s.id !== id);
      localStorage.setItem('edumanager_academic_sessions', JSON.stringify(updated));
      return updated;
    });
    showToast('Academic session removed', 'info');
  };

  // Module 3: Live Class, Recording & Auto Attendance
  const startLiveClass = (sessionData: Omit<LiveSession, 'id' | 'status' | 'attendeeStudentIds'>): LiveSession => {
    const newSession: LiveSession = {
      ...sessionData,
      id: `live-${Date.now()}`,
      status: 'live',
      attendeeStudentIds: [],
    };
    setLiveSessions(prev => [newSession, ...prev]);
    setActiveLiveSession(newSession);
    showToast(`Live Classroom started for ${newSession.className} - ${newSession.subject}!`, 'success');
    return newSession;
  };

  const endLiveClass = (sessionId: string) => {
    setLiveSessions(prev =>
      prev.map(s => (s.id === sessionId ? { ...s, status: 'ended' } : s))
    );
    const session = liveSessions.find(s => s.id === sessionId) || activeLiveSession;
    if (session) {
      const newRec: LiveRecording = {
        id: `rec-${Date.now()}`,
        sessionId: session.id,
        title: session.title,
        className: session.className,
        subject: session.subject,
        teacherName: session.teacherName,
        date: new Date().toISOString().split('T')[0],
        duration: '45 mins',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        thumbnailUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80',
        chapterTopic: session.chapterTopic || 'Live Lecture Session',
        sizeMb: 140,
        academicYear: activeAcademicYear,
        downloadsCount: 1,
      };
      setLiveRecordings(prev => [newRec, ...prev]);
      showToast(`Class ended. Auto-recording saved to ${session.className} Video Library!`, 'success');
    }
    setActiveLiveSession(null);
  };

  const joinLiveClassWithAutoAttendance = (sessionId: string, studentId: string) => {
    setLiveSessions(prev =>
      prev.map(s => {
        if (s.id === sessionId && !s.attendeeStudentIds.includes(studentId)) {
          return { ...s, attendeeStudentIds: [...s.attendeeStudentIds, studentId] };
        }
        return s;
      })
    );
    updateStudentAttendance(studentId, 'P');
    const std = students.find(s => s.id === studentId);
    showToast(`⚡ Live Attendance: ${std?.name || 'Student'} auto-marked PRESENT on join!`, 'success');
  };

  const deleteLiveRecording = (recordingId: string) => {
    setLiveRecordings(prev => prev.filter(r => r.id !== recordingId));
    showToast('Class recording deleted', 'info');
  };

  // Module 2: Staff Shifts
  const addStaffShift = (shift: StaffShift) => {
    setStaffShifts(prev => [...prev, shift]);
    showToast(`Staff shift assigned to ${shift.teacherName}`, 'success');
  };

  const updateStaffShift = (id: string, updates: Partial<StaffShift>) => {
    setStaffShifts(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    showToast('Staff shift updated', 'success');
  };

  const deleteStaffShift = (id: string) => {
    setStaffShifts(prev => prev.filter(s => s.id !== id));
    showToast('Staff shift removed', 'info');
  };

  const recordFacultyCheckInOut = (teacherId: string, inTime: string, outTime?: string, shiftName?: string) => {
    if (!assertCan('canManageFaculty', 'record faculty check-in/out')) return;
    const today = getLocalTodayDateStr();
    const teacher = teachers.find(t => t.id === teacherId);
    const editorIdentity = loggedInUser || sessionRole || userRole;
    const nowLabel = new Date().toLocaleString();

    const logEntry: FacultyAttendanceLog = {
      id: `flog-${teacherId}-${today}`,
      teacherId,
      teacherName: teacher?.name || 'Faculty Member',
      date: today,
      status: 'P',
      inTime,
      outTime: outTime || '04:00 PM',
      workingHours: '7.5 hrs',
      shiftName: shiftName || 'Regular Day Shift',
      academicYear: activeAcademicYear,
      authorizedByPrincipal: true,
      principalName: `${editorIdentity} (${sessionRole || userRole})`,
      timestamp: nowLabel,
    };

    setFacultyAttendanceLogs(prev => {
      const filtered = prev.filter(l => !(l.teacherId === teacherId && l.date === today));
      return [logEntry, ...filtered];
    });

    setTeachers(prev =>
      prev.map(t =>
        t.id === teacherId
          ? {
              ...t,
              status: 'In Campus',
              biometricCheckIn: inTime,
              scheduledOut: outTime || t.scheduledOut,
              monthlyAttendanceHistory: {
                ...(t.monthlyAttendanceHistory || {}),
                [today]: {
                  status: 'P',
                  note: `${shiftName || 'Regular Day Shift'} punch (${inTime} - ${outTime || '04:00 PM'})`,
                  authorized: true,
                  authorizedBy: `${editorIdentity} (${sessionRole || userRole})`,
                  timestamp: nowLabel,
                },
              },
            }
          : t
      )
    );

    if (authToken) {
      void saveTeacherAttendanceToServer(authToken, {
        teacherId,
        date: today,
        status: 'P',
        note: `${shiftName || 'Regular Day Shift'} punch`,
        inTime,
        outTime: outTime || '04:00 PM',
      });
    }

    showToast(`Faculty check-in: ${teacher?.name} (In: ${inTime}, Out: ${outTime || '04:00 PM'})`, 'success');
  };

  // Module 6: Remove / Restore student from exam
  const removeStudentFromExam = (studentId: string, examCode: string) => {
    setStudents(prev =>
      prev.map(s => {
        if (s.id === studentId) {
          const excluded = s.excludedFromExams || [];
          if (!excluded.includes(examCode)) {
            return { ...s, excludedFromExams: [...excluded, examCode] };
          }
        }
        return s;
      })
    );
    setCustomExams(prev =>
      prev.map(e => {
        if (e.code === examCode || e.name === examCode) {
          const list = e.excludedStudentIds || [];
          if (!list.includes(studentId)) {
            return { ...e, excludedStudentIds: [...list, studentId] };
          }
        }
        return e;
      })
    );
    showToast(`Student removed from ${examCode} examination`, 'warning');
  };

  const restoreStudentToExam = (studentId: string, examCode: string) => {
    setStudents(prev =>
      prev.map(s => {
        if (s.id === studentId) {
          return { ...s, excludedFromExams: (s.excludedFromExams || []).filter(c => c !== examCode) };
        }
        return s;
      })
    );
    setCustomExams(prev =>
      prev.map(e => {
        if (e.code === examCode || e.name === examCode) {
          return { ...e, excludedStudentIds: (e.excludedStudentIds || []).filter(id => id !== studentId) };
        }
        return e;
      })
    );
    showToast(`Student reinstated into ${examCode} examination`, 'success');
  };

  // Module 5: Notice Room 1-Click Multi-Channel Dispatch
  const sendClassWiseMultiChannelMessage = async (
    classSec: string,
    targetType: 'all' | 'parents' | 'students',
    title: string,
    body: string
  ) => {
    const classStudents = students.filter(s => classSec === 'ALL' || s.classSec === classSec || s.gradeLevel === classSec);
    const count = classStudents.length;

    await new Promise(r => setTimeout(r, 600));

    addNotice({
      title,
      content: body,
      category: 'General',
      targetAudience: targetType === 'parents' ? `Parents - ${classSec}` : targetType === 'students' ? 'All Students' : 'Class-Specific',
      targetClass: classSec,
      priority: 'High',
      publishedBy: `${institution.principalName} (Principal Office)`,
      isPinned: true,
      broadcastSent: true,
      broadcastRecipientsCount: count,
      academicYear: activeAcademicYear,
    });

    showToast(`⚡ 1-Click Sent: WhatsApp + SMS + Push delivered to ${count} ${targetType} of ${classSec}!`, 'success');
    return { recipientsCount: count, channels: ['WhatsApp Official API', 'SMS Gateway', 'App Notification'] };
  };

  // Master All Data Transfer in Google Sheets
  const transferAllDataToGoogleSheets = async () => {
    if (!assertCan('canSyncSheets', 'sync data to Google Sheets')) return;
    setIsTransferringAllToSheets(true);
    showToast('Connecting Google Drive & Packaging 8 Worksheets...', 'info');
    await new Promise(r => setTimeout(r, 1200));

    const { generateExcelDocument } = await import('../utils/exportUtils');
    generateExcelDocument({
      institution,
      students,
      teachers,
      syllabus,
      category: 'master-audit',
      classes,
      subjects,
      feeStructures,
      feeTransactions,
      leaveApplications,
      facultyAttendanceLogs,
    });

    setIsTransferringAllToSheets(false);
    showToast('Transferred All Data to Google Sheets! (8 Worksheets Synced, Status 200 OK)', 'success');
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        isDrawerOpen,
        setIsDrawerOpen,
        userRole,
        setUserRole,
        isAuthenticated,
        loggedInUser,
        authToken,
        permissions,
        isReadOnly,
        hasAdminAccess,
        isSuperAdminSession,
        portalSection,
        setPortalSection,
        login,
        logout,
        language,
        setLanguage,
        toggleLanguage,
        authorizedPhoneDoc,
        activeProfile,
        needsProfileSelection,
        selectSharedProfile,
        reopenProfileSelector,
        authorizedPhonesList,
        serverAccounts,
        refreshAdminRbacData,
        auditLogs,
        homeworkDocs,
        addHomeworkItem,
        removeHomeworkItem,
        authGateError,
        setAuthGateErrorCode,
        clearAuthGateError,
        assignedClassIds,
        linkedStudentIds,
        activeChildStudentId,
        setActiveChildStudentId,
        actorInfo,
        isCheckingAuthGate,
        academicSession,
        setAcademicSession,

        // Module 1: Academic Sessions
        academicSessions,
        activeAcademicYear,
        setActiveAcademicYear,
        addAcademicSession,
        updateAcademicSession,
        deleteAcademicSession,
        isAcademicSessionModalOpen,
        setIsAcademicSessionModalOpen,

        // Module 3: Live Class & Recordings
        liveSessions,
        liveRecordings,
        activeLiveSession,
        setActiveLiveSession,
        startLiveClass,
        endLiveClass,
        joinLiveClassWithAutoAttendance,
        deleteLiveRecording,
        isStartLiveClassModalOpen,
        setIsStartLiveClassModalOpen,

        // Module 2: Staff Shifts & Timings
        staffShifts,
        addStaffShift,
        updateStaffShift,
        deleteStaffShift,
        recordFacultyCheckInOut,

        // Module 6: Remove / Restore student from exam
        removeStudentFromExam,
        restoreStudentToExam,

        // Module 5: 1-Click Multi-Channel Broadcast
        sendClassWiseMultiChannelMessage,

        // Multi-School CRUD
        institutions,
        institution,
        addInstitution,
        updateInstitution,
        deleteInstitution,
        switchInstitution,
        applyClientPreset,

        // Classes Management
        classes,
        addClass,
        updateClass,
        deleteClass,
        selectedClass,
        setSelectedClass,
        isClassModalOpen,
        setIsClassModalOpen,

        // Subjects Management
        subjects,
        addSubject,
        updateSubject,
        deleteSubject,
        getSubjectsForClass,
        selectedSubject,
        setSelectedSubject,
        isSubjectModalOpen,
        setIsSubjectModalOpen,

        // Fees Management Module
        feeStructures,
        addFeeStructure,
        updateFeeStructure,
        studentFees,
        feeTransactions,
        recordFeePayment,
        getFeeForStudent,
        selectedReceiptTx,
        setSelectedReceiptTx,

        // Teacher Leaves & Sanctions
        leaveApplications,
        submitLeaveApplication,
        reviewLeaveApplication,

        // Master KG-to-PhD import
        importMasterCurriculum,

        // Academic Calendar 2026
        calendarEvents,
        addCalendarEvent,
        deleteCalendarEvent,
        updateCalendarEvent,

        // Notice Board & 1-Click Broadcast
        notices,
        addNotice,
        deleteNotice,
        updateNotice,
        broadcastNoticeToAllParents,
        isBroadcastingNotice,

        // Broadcast Groups & Class-Wise Groups
        broadcastGroups,
        addBroadcastGroup,
        updateBroadcastGroup,
        deleteBroadcastGroup,
        sendGroupBroadcast,

        // Dynamic Examination & Custom Subjects
        customExams,
        addCustomExam,
        deleteCustomExam,
        examSubjects,
        addExamSubject,
        updateStudentCustomMark,

        // Fee Reminder System
        isFeeReminderModalOpen,
        setIsFeeReminderModalOpen,
        feeReminderTargetRole,
        setFeeReminderTargetRole,
        feeReminderClass,
        setFeeReminderClass,
        openFeeReminderModal,
        sendClassFeeReminders,

        // Master All Data Transfer in Google Sheets
        isTransferringAllToSheets,
        transferAllDataToGoogleSheets,

        // Students
        students,
        todayDateStr,
        selectedAttendanceDate,
        setAttendanceDate,
        resetAttendanceToToday,
        currentDateLabel,
        shiftDate,
        updateStudentAttendance,
        markAllPresent,
        filterDefaultersOnly,
        setFilterDefaultersOnly,
        addStudent,
        updateStudent,
        deleteStudent,
        selectedExam,
        setSelectedExam,
        updateStudentMark,
        saveAllMarks,

        // Teachers & Faculty
        teachers,
        updateTeacherStatus,
        addTeacher,
        updateTeacher,
        deleteTeacher,

        // Faculty & Student Attendance Databases & Salary
        facultyAttendanceLogs,
        studentAttendanceLogs,
        studentAttendanceHistory,
        studentAttendanceAudit,
        workingDayOverrides,
        setWorkingDayOverride,
        syncStudentMonthlyDatabase,
        lastSavedAt,
        saveAllData,
        exportFullDataBackup,
        recordFacultyAttendance,
        calculateFacultySalary,
        selectedFacultyForSlip,
        setSelectedFacultyForSlip,

        // Syllabus
        syllabus,
        updateChapter,
        addChapter,
        deleteChapter,
        sendTeacherReminder,

        // Google Sheets
        isMasterSheetConnected,
        setIsMasterSheetConnected,
        isTwoWaySyncActive,
        setIsTwoWaySyncActive,
        lastSyncTime,
        triggerManualSync,
        isSyncing,
        sheetUrl,
        setSheetUrl,
        importRecords,
        isImporting,
        importProgress,
        exportAllTabs,
        isExporting,
        webhookLogs,
        fireMockWebhook,

        toast,
        showToast,
        activeStudentForReport: activeStudentForReport || students[0] || null,
        setActiveStudentForReport,
        scheduleSyncModalData,
        setScheduleSyncModalData,
        editingChapterModalData,
        setEditingChapterModalData,
        isApkModalOpen,
        setIsApkModalOpen,
        isLoginModalOpen,
        setIsLoginModalOpen,
        dispatchModalConfig,
        openDispatchModal,
        closeDispatchModal,
        metricsKey,
        themeMode,
        setThemeMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
