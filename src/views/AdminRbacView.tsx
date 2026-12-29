import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ApprovalStatus, StaffAccessPermissions, UserRole } from '../types';
import { t } from '../utils/i18n';
import {
  DEFAULT_PRINCIPAL_STAFF_PERMISSIONS,
  DEFAULT_TEACHER_STAFF_PERMISSIONS,
  sanitizeRecordId,
  toClassId,
} from '../utils/permissions';
import {
  ServerAccountInfo,
  createAdminAccount,
  deleteAdminAccount,
  updateAdminAccount,
} from '../utils/auth';
import {
  ShieldCheck,
  UserPlus,
  Search,
  Users,
  Layers,
  History,
  CheckCircle2,
  Ban,
  Trash2,
  Edit3,
  Plus,
  X,
  RefreshCw,
  Lock,
  UserCheck,
  GraduationCap,
  Clock,
  ShieldAlert,
} from 'lucide-react';

type AdminSubTab = 'users' | 'approvals' | 'classes' | 'audit';
type RoleFilterOption = 'all' | 'Super Admin' | 'Principal' | 'Teacher / Faculty' | 'Parent' | 'Student';

const STAFF_PERMISSION_OPTIONS: Array<{
  key: keyof StaffAccessPermissions;
  labelEn: string;
  labelHi: string;
}> = [
  { key: 'canAddStudents', labelEn: 'Add & Edit Students / Parent Numbers', labelHi: 'छात्र और अभिभावक नंबर जोड़ना' },
  { key: 'canEditAttendance', labelEn: 'Edit Daily Attendance', labelHi: 'उपस्थिति बदलना' },
  { key: 'canEditMarks', labelEn: 'Edit Marks & Report Cards', labelHi: 'अंक (Marks) और रिपोर्ट कार्ड' },
  { key: 'canPostNotices', labelEn: 'Post Notices & Broadcasts', labelHi: 'सूचना (Notice) भेजना' },
  { key: 'canManageFees', labelEn: 'Manage Fees & Receipts', labelHi: 'फीस प्रबंधन' },
  { key: 'canManageSyllabus', labelEn: 'Manage Syllabus & Homework', labelHi: 'पाठ्यक्रम और होमवर्क' },
  { key: 'canManageTimetable', labelEn: 'Manage Timetable', labelHi: 'टाइमटेबल प्रबंधन' },
  { key: 'canManageFaculty', labelEn: 'Manage Faculty Roster & Logs', labelHi: 'शिक्षक प्रबंधन और लॉग' },
  { key: 'canManageCalendar', labelEn: 'Manage Academic Calendar', labelHi: 'शैक्षणिक कैलेंडर' },
];

export const AdminRbacView: React.FC = () => {
  const {
    serverAccounts,
    refreshAdminRbacData,
    auditLogs,
    classes,
    addClass,
    deleteClass,
    students,
    authToken,
    loggedInUser,
    language,
    showToast,
    hasAdminAccess,
  } = useApp();

  const [subTab, setSubTab] = useState<AdminSubTab>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilterOption>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deactivated' | 'pending'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // User Add/Edit & Approval Modal State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formName, setFormName] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Teacher / Faculty');
  const [formStatus, setFormStatus] = useState<'active' | 'deactivated'>('active');
  const [formApprovalStatus, setFormApprovalStatus] = useState<ApprovalStatus>('approved');
  const [formSubject, setFormSubject] = useState('Mathematics');
  const [formDesignation, setFormDesignation] = useState('Senior Faculty');
  const [formAssignedClasses, setFormAssignedClasses] = useState<string[]>([]);
  const [formLinkedStudents, setFormLinkedStudents] = useState<string[]>([]);
  const [formStaffPermissions, setFormStaffPermissions] = useState<StaffAccessPermissions>(
    DEFAULT_TEACHER_STAFF_PERMISSIONS
  );
  const [isSavingUser, setIsSavingUser] = useState(false);

  // Class Add/Edit Modal State
  const [isClassEditorOpen, setIsClassEditorOpen] = useState(false);
  const [classIdInput, setClassIdInput] = useState('');
  const [classNameInput, setClassNameInput] = useState('');
  const [classGradeInput, setClassGradeInput] = useState('10');
  const [classSectionInput, setClassSectionInput] = useState('A');
  const [classTeacherIds, setClassTeacherIds] = useState<string[]>([]);
  const [isSavingClass, setIsSavingClass] = useState(false);

  const normalizedClasses = useMemo(() => {
    return classes.map(c => ({
      id: sanitizeRecordId(c.id || toClassId(c.name)),
      name: c.name,
      section: c.section || c.name.split('-')[1] || 'A',
    }));
  }, [classes]);

  const pendingApprovals = useMemo(
    () =>
      serverAccounts.filter(
        u =>
          (u.role === 'Principal' || u.role === 'Teacher / Faculty') &&
          (u.approvalStatus || 'approved') === 'pending'
      ),
    [serverAccounts]
  );

  const registeredTeachers = useMemo(
    () =>
      serverAccounts.filter(
        u =>
          u.role === 'Teacher / Faculty' &&
          u.status === 'active' &&
          (u.approvalStatus || 'approved') === 'approved'
      ),
    [serverAccounts]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return serverAccounts.filter(u => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'pending') {
        if ((u.approvalStatus || 'approved') !== 'pending') return false;
      } else if (statusFilter !== 'all' && u.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.mobile.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [serverAccounts, searchQuery, roleFilter, statusFilter]);

  const filteredApprovals = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = serverAccounts.filter(
      u => u.role === 'Principal' || u.role === 'Teacher / Faculty'
    );
    const ordered = [...list].sort((a, b) => {
      const aScore = (a.approvalStatus || 'approved') === 'pending' ? 0 : (a.approvalStatus || 'approved') === 'rejected' ? 1 : 2;
      const bScore = (b.approvalStatus || 'approved') === 'pending' ? 0 : (b.approvalStatus || 'approved') === 'rejected' ? 1 : 2;
      return aScore - bScore;
    });
    if (!q) return ordered;
    return ordered.filter(
      u =>
        u.name.toLowerCase().includes(q) ||
        u.mobile.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [serverAccounts, searchQuery]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return auditLogs;
    return auditLogs.filter(
      l =>
        l.action.toLowerCase().includes(q) ||
        l.actorPhone.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.targetPath.toLowerCase().includes(q)
    );
  }, [auditLogs, searchQuery]);

  if (!hasAdminAccess) {
    return (
      <div className="max-w-xl mx-auto p-6 text-center">
        <div className="bg-white dark:bg-[#0a1326] rounded-3xl border border-[#c8dcf8] dark:border-[#192f59] p-8 space-y-3">
          <Lock className="w-8 h-8 text-amber-600 mx-auto" />
          <h2 className="text-lg font-bold text-[#081226] dark:text-white">Admin Access Only</h2>
          <p className="text-xs text-[#526380] dark:text-slate-400">
            Only the Super Admin can approve Principal and Teacher portal requests, grant permissions, and view server audit logs.
          </p>
        </div>
      </div>
    );
  }

  const deriveStaffPermissions = (acc: ServerAccountInfo): StaffAccessPermissions => {
    const base =
      acc.role === 'Principal'
        ? DEFAULT_PRINCIPAL_STAFF_PERMISSIONS
        : DEFAULT_TEACHER_STAFF_PERMISSIONS;
    return {
      canAddStudents: acc.staffPermissions?.canAddStudents ?? acc.teacherPermissions?.canAddStudents ?? base.canAddStudents,
      canEditAttendance: acc.staffPermissions?.canEditAttendance ?? acc.teacherPermissions?.canEditAttendance ?? base.canEditAttendance,
      canEditMarks: acc.staffPermissions?.canEditMarks ?? acc.teacherPermissions?.canEditMarks ?? base.canEditMarks,
      canPostNotices: acc.staffPermissions?.canPostNotices ?? acc.teacherPermissions?.canPostNotices ?? base.canPostNotices,
      canManageFees: acc.staffPermissions?.canManageFees ?? acc.teacherPermissions?.canManageFees ?? base.canManageFees,
      canManageSyllabus: acc.staffPermissions?.canManageSyllabus ?? base.canManageSyllabus,
      canManageTimetable: acc.staffPermissions?.canManageTimetable ?? base.canManageTimetable,
      canManageFaculty: acc.staffPermissions?.canManageFaculty ?? base.canManageFaculty,
      canManageCalendar: acc.staffPermissions?.canManageCalendar ?? base.canManageCalendar,
    };
  };

  const openNewUserModal = () => {
    setEditingAccountId(null);
    setFormPhone('');
    setFormEmail('');
    setFormName('');
    setFormPassword('');
    setFormRole('Teacher / Faculty');
    setFormStatus('active');
    setFormApprovalStatus('approved');
    setFormSubject('Mathematics');
    setFormDesignation('Faculty');
    setFormAssignedClasses(normalizedClasses[0] ? [normalizedClasses[0].id] : []);
    setFormLinkedStudents([]);
    setFormStaffPermissions(DEFAULT_TEACHER_STAFF_PERMISSIONS);
    setIsUserModalOpen(true);
  };

  const openEditUserModal = (acc: ServerAccountInfo, forceApproveMode = false) => {
    setEditingAccountId(acc.id);
    setFormPhone(acc.mobile || '');
    setFormEmail(acc.email || '');
    setFormName(acc.name);
    setFormPassword('');
    setFormRole(acc.role);
    setFormStatus(acc.status);
    setFormApprovalStatus(forceApproveMode ? 'approved' : acc.approvalStatus || 'approved');
    setFormSubject(acc.subject || 'General');
    setFormDesignation(acc.designation || (acc.role === 'Principal' ? 'Principal' : 'Faculty'));
    setFormAssignedClasses(acc.assignedClassIds || []);
    setFormLinkedStudents(acc.linkedStudentIds || (acc.linkedEntityId ? [acc.linkedEntityId] : []));
    setFormStaffPermissions(deriveStaffPermissions(acc));
    setIsUserModalOpen(true);
  };

  const handleQuickApprove = async (acc: ServerAccountInfo) => {
    if (!authToken) return;
    const res = await updateAdminAccount(authToken, acc.id, {
      approvalStatus: 'approved',
      status: 'active',
      staffPermissions: deriveStaffPermissions(acc),
    });
    if (!res.ok) {
      showToast(res.error || 'Could not approve request.', 'error');
      return;
    }
    await refreshAdminRbacData();
    showToast(`Approved & granted ${acc.role} portal access to ${acc.name}!`);
  };

  const handleQuickReject = async (acc: ServerAccountInfo) => {
    if (!authToken) return;
    const res = await updateAdminAccount(authToken, acc.id, {
      approvalStatus: 'rejected',
      rejectedReason: 'Declined by Super Admin',
    });
    if (!res.ok) {
      showToast(res.error || 'Could not decline request.', 'error');
      return;
    }
    await refreshAdminRbacData();
    showToast(`Declined portal access request from ${acc.name}.`, 'warning');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      showToast('Admin session required.', 'error');
      return;
    }
    if (!formName.trim()) {
      showToast('Please enter full name.', 'warning');
      return;
    }
    if (!formPhone.trim() && !formEmail.trim()) {
      showToast('Please enter at least a mobile number or email address.', 'warning');
      return;
    }
    if (!editingAccountId && formPassword.trim().length < 4) {
      showToast('Please set an initial password (minimum 4 characters).', 'warning');
      return;
    }

    const isStaffManaged = formRole === 'Teacher / Faculty' || formRole === 'Principal';
    setIsSavingUser(true);
    try {
      const payload = {
        name: formName.trim(),
        mobile: formPhone.trim(),
        email: formEmail.trim(),
        role: formRole,
        status: formStatus,
        approvalStatus: isStaffManaged ? formApprovalStatus : ('approved' as ApprovalStatus),
        ...(formPassword.trim() ? { password: formPassword.trim() } : {}),
        assignedClassIds: formRole === 'Teacher / Faculty' ? formAssignedClasses : [],
        linkedStudentIds:
          formRole === 'Parent' || formRole === 'Student' ? formLinkedStudents : [],
        linkedEntityId:
          formRole === 'Parent' || formRole === 'Student' ? formLinkedStudents[0] || '' : '',
        staffPermissions: isStaffManaged ? formStaffPermissions : undefined,
        teacherPermissions: isStaffManaged
          ? {
              canAddStudents: formStaffPermissions.canAddStudents,
              canEditAttendance: formStaffPermissions.canEditAttendance,
              canEditMarks: formStaffPermissions.canEditMarks,
              canPostNotices: formStaffPermissions.canPostNotices,
              canManageFees: formStaffPermissions.canManageFees,
            }
          : undefined,
        subject: formRole === 'Teacher / Faculty' ? formSubject : undefined,
        designation: isStaffManaged ? formDesignation : undefined,
      };

      const res = editingAccountId
        ? await updateAdminAccount(authToken, editingAccountId, payload)
        : await createAdminAccount(authToken, { ...payload, password: formPassword.trim() });

      if (!res.ok) {
        showToast(res.error || 'Failed to save user account.', 'error');
        return;
      }

      await refreshAdminRbacData();
      showToast(`Saved & updated access for ${formName.trim()}!`);
      setIsUserModalOpen(false);
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleToggleUserStatus = async (u: ServerAccountInfo) => {
    if (!authToken) return;
    const nextStatus = u.status === 'active' ? 'deactivated' : 'active';
    const res = await updateAdminAccount(authToken, u.id, { status: nextStatus });
    if (!res.ok) {
      showToast(res.error || 'Status update failed.', 'error');
      return;
    }
    await refreshAdminRbacData();
    showToast(`${u.name} is now ${nextStatus}.`);
  };

  const handleDeleteUser = async (u: ServerAccountInfo) => {
    if (!authToken) return;
    if (!confirm(`Remove ${u.name} permanently? They will lose access immediately.`)) {
      return;
    }
    const res = await deleteAdminAccount(authToken, u.id);
    if (!res.ok) {
      showToast(res.error || 'Failed to delete user.', 'error');
      return;
    }
    await refreshAdminRbacData();
    showToast(`Removed ${u.name}`);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    if (!classNameInput.trim()) {
      showToast('Class name is required.', 'warning');
      return;
    }

    const finalId = sanitizeRecordId(classIdInput || toClassId(classNameInput));
    setIsSavingClass(true);
    try {
      const exists = classes.some(c => sanitizeRecordId(c.id || toClassId(c.name)) === finalId);
      if (!exists) {
        addClass({
          id: finalId,
          name: classNameInput.trim(),
          category: 'Secondary (9-10)',
          section: classSectionInput.trim() || 'A',
        });
      }

      for (const tch of serverAccounts.filter(u => u.role === 'Teacher / Faculty')) {
        const shouldHave = classTeacherIds.includes(tch.id);
        const currentlyHas = (tch.assignedClassIds || []).includes(finalId);
        if (shouldHave !== currentlyHas) {
          const nextClasses = shouldHave
            ? Array.from(new Set([...(tch.assignedClassIds || []), finalId]))
            : (tch.assignedClassIds || []).filter(c => c !== finalId);
          await updateAdminAccount(authToken, tch.id, { assignedClassIds: nextClasses });
        }
      }

      await refreshAdminRbacData();
      showToast(`Class ${classNameInput.trim()} updated & teachers assigned.`);
      setIsClassEditorOpen(false);
    } finally {
      setIsSavingClass(false);
    }
  };

  const handleRefreshAccounts = async () => {
    setIsRefreshing(true);
    try {
      await refreshAdminRbacData();
      showToast('Authorized accounts and audit log synced with server.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const toggleStaffPermKey = (key: keyof StaffAccessPermissions) => {
    setFormStaffPermissions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 space-y-4 pb-28 text-left">
      {/* Top Banner */}
      <div className="bg-white dark:bg-[#0a1326] rounded-3xl border border-[#c8dcf8] dark:border-[#192f59] p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b5fff] dark:text-[#38bdf8]">
            <ShieldCheck className="w-4 h-4" />
            <span>Private Role-Based Access Control</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#081226] dark:text-white tracking-tight">
            {t(language, 'accessControl')}
          </h1>
          <p className="text-xs text-[#526380] dark:text-slate-400">
            Approve Principal &amp; Teacher portal requests, grant granular module permissions, assign classes, and review server audit logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void handleRefreshAccounts()}
            className="h-10 px-3.5 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#dbe8fb] border border-[#c8dcf8] dark:border-[#1c3463] text-xs font-bold text-[#081226] dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#0b5fff] dark:text-[#38bdf8] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : t(language, 'seedSampleData')}</span>
          </button>
          <button
            type="button"
            onClick={openNewUserModal}
            className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#0b5fff] to-[#06183b] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#7dd3fc]" />
            <span>{t(language, 'addUser')}</span>
          </button>
        </div>
      </div>

      {/* Pending Principal / Teacher Approval Queue Callout */}
      {pendingApprovals.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/35 rounded-2xl border border-amber-300 dark:border-amber-700/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                Pending Staff Approval Requests (<span className="tabular-nums">{pendingApprovals.length}</span>)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('approvals')}
              className="text-xs font-bold text-[#0b5fff] dark:text-[#38bdf8] hover:underline cursor-pointer"
            >
              Manage in Approvals Tab →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pendingApprovals.map(reqUser => (
              <div
                key={reqUser.id}
                className="bg-white dark:bg-[#0a1326] rounded-xl border border-amber-200 dark:border-amber-800/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-[#081226] dark:text-white truncate">
                      {reqUser.name}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-[#0b5fff] dark:text-[#38bdf8]">
                      {reqUser.role}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#526380] dark:text-slate-400 truncate">
                    {reqUser.mobile || reqUser.email}
                    {reqUser.designation || reqUser.subject
                      ? ` · ${reqUser.designation || reqUser.subject}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditUserModal(reqUser, true)}
                    className="h-9 px-2.5 rounded-lg bg-[#eef5ff] dark:bg-[#101e3b] text-[#081226] dark:text-white text-[11px] font-bold cursor-pointer"
                  >
                    Permissions
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickApprove(reqUser)}
                    className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t(language, 'approveGiveAccess')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickReject(reqUser)}
                    className="h-9 px-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold cursor-pointer"
                  >
                    {t(language, 'rejectRequest')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation Sub-Tabs & Search */}
      <div className="bg-white dark:bg-[#0a1326] rounded-2xl border border-[#dbe8fb] dark:border-[#192f59] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { id: 'users' as const, label: `${t(language, 'usersTab')} (${serverAccounts.length})`, icon: <Users className="w-4 h-4" /> },
              { id: 'approvals' as const, label: `Principal & Teacher Access (${pendingApprovals.length} Pending)`, icon: <ShieldAlert className="w-4 h-4" /> },
              { id: 'classes' as const, label: `${t(language, 'classesTab')} (${normalizedClasses.length})`, icon: <Layers className="w-4 h-4" /> },
              { id: 'audit' as const, label: `${t(language, 'auditTab')} (${auditLogs.length})`, icon: <History className="w-4 h-4" /> },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  subTab === tab.id
                    ? 'bg-[#0b5fff] text-white shadow-xs'
                    : 'bg-[#eef5ff] dark:bg-[#101e3b] text-[#3d4d6b] dark:text-slate-300 hover:bg-[#dbe8fb]'
                }`}
              >
                {tab.icon}
                <span className="tabular-nums">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search name, phone, email, action..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] text-xs text-[#081226] dark:text-white outline-none focus:border-[#0b5fff]"
            />
          </div>
        </div>

        {subTab === 'users' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'Super Admin', label: 'Admin' },
                { key: 'Principal', label: 'Principal' },
                { key: 'Teacher / Faculty', label: 'Teacher' },
                { key: 'Parent', label: 'Parent' },
                { key: 'Student', label: 'Student' },
              ] as const
            ).map(r => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRoleFilter(r.key)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wide cursor-pointer ${
                  roleFilter === r.key
                    ? 'bg-[#081b44] text-white dark:bg-[#38bdf8] dark:text-[#040914]'
                    : 'bg-[#f4f8ff] dark:bg-[#0d1933] text-[#526380] dark:text-slate-300 border border-[#dbe8fb] dark:border-[#192f59]'
                }`}
              >
                {r.label}
              </button>
            ))}

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as 'all' | 'active' | 'deactivated' | 'pending')}
              className="ml-auto h-8 px-2.5 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] text-xs font-semibold text-[#081226] dark:text-white"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending Approval</option>
              <option value="active">{t(language, 'active')}</option>
              <option value="deactivated">{t(language, 'deactivated')}</option>
            </select>
          </div>
        )}
      </div>

      {/* USERS LIST */}
      {subTab === 'users' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredUsers.map(user => {
            const isSelf = user.name === loggedInUser;
            const isDeactivated = user.status === 'deactivated';
            const approval = user.approvalStatus || 'approved';
            const isStaffManaged = user.role === 'Teacher / Faculty' || user.role === 'Principal';
            const sp = deriveStaffPermissions(user);

            return (
              <div
                key={user.id}
                className={`bg-white dark:bg-[#0a1326] rounded-2xl border p-4 flex flex-col justify-between space-y-3 ${
                  isDeactivated || approval === 'rejected'
                    ? 'border-rose-300 dark:border-rose-800/60 opacity-85'
                    : approval === 'pending'
                    ? 'border-amber-300 dark:border-amber-700/70'
                    : 'border-[#dbe8fb] dark:border-[#192f59]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#081226] dark:text-white truncate">
                        {user.name} {isSelf && '(You)'}
                      </h3>
                      {user.mobile && (
                        <p className="text-xs font-mono font-semibold text-[#0b5fff] dark:text-[#38bdf8] tabular-nums">
                          {user.mobile}
                        </p>
                      )}
                      {user.email && (
                        <p className="text-[11px] text-[#526380] dark:text-slate-400 truncate">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase ${
                          isDeactivated
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {user.status}
                      </span>
                      {isStaffManaged && approval !== 'approved' && (
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase ${
                            approval === 'pending'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {approval === 'pending' ? 'Pending Approval' : 'Declined'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-[#eef5ff] dark:bg-[#101e3b] text-[#081226] dark:text-slate-200 font-bold uppercase">
                      {user.role}
                    </span>
                    {user.designation && (
                      <span className="text-[11px] text-[#526380] dark:text-slate-400 truncate">
                        · {user.designation}
                      </span>
                    )}
                  </div>

                  {isStaffManaged && (
                    <div className="space-y-1.5 pt-1 border-t border-[#eef5ff] dark:border-[#16274a]">
                      {user.role === 'Teacher / Faculty' && (
                        <p className="text-[11px] font-semibold text-[#526380] dark:text-slate-400">
                          Classes: {user.assignedClassIds?.length ? user.assignedClassIds.join(', ') : 'None assigned'}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        {sp.canAddStudents && <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold">+Students</span>}
                        {sp.canEditAttendance && <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold">Attendance</span>}
                        {sp.canEditMarks && <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold">Marks</span>}
                        {sp.canPostNotices && <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold">Notices</span>}
                        {sp.canManageFees && <span className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-semibold">Fees</span>}
                        {sp.canManageFaculty && <span className="px-1.5 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 font-semibold">Faculty</span>}
                      </div>
                    </div>
                  )}

                  {(user.role === 'Parent' || user.role === 'Student') && (
                    <div className="pt-1 border-t border-[#eef5ff] dark:border-[#16274a] text-[11px] text-[#526380] dark:text-slate-400">
                      Students: {user.linkedStudentIds?.length ? user.linkedStudentIds.join(', ') : user.linkedEntityId || 'Not linked'}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#dbe8fb] dark:border-[#16274a]">
                  {isStaffManaged && approval === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void handleQuickApprove(user)}
                      className="flex-1 h-9 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditUserModal(user)}
                    className="flex-1 h-9 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#dbe8fb] text-[#081226] dark:text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isStaffManaged ? 'Give Access' : 'Edit'}</span>
                  </button>

                  {!isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleToggleUserStatus(user)}
                        className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          isDeactivated
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50'
                        }`}
                      >
                        {isDeactivated ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        <span>{isDeactivated ? t(language, 'activate') : t(language, 'deactivate')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteUser(user)}
                        aria-label={`Remove ${user.name}`}
                        className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {filteredUsers.length === 0 && (
            <div className="md:col-span-2 lg:col-span-3 bg-white dark:bg-[#0a1326] rounded-2xl border border-[#dbe8fb] dark:border-[#192f59] p-8 text-center text-xs text-[#526380] dark:text-slate-400">
              No matching authorized accounts found. Use &ldquo;{t(language, 'addUser')}&rdquo; to register Principals, Teachers, Parents, or Students.
            </div>
          )}
        </div>
      )}

      {/* PRINCIPAL & TEACHER APPROVALS MANAGEMENT TAB */}
      {subTab === 'approvals' && (
        <div className="bg-white dark:bg-[#0a1326] rounded-2xl border border-[#dbe8fb] dark:border-[#192f59] overflow-hidden">
          <div className="p-4 border-b border-[#dbe8fb] dark:border-[#192f59] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#081226] dark:text-white">
                Principal &amp; Teacher Portal Access Control
              </h2>
              <p className="text-xs text-[#526380] dark:text-slate-400">
                Approve pending Principal/Teacher requests, configure module permissions, or revoke access at any time.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#eef5ff] dark:divide-[#16274a]">
            {filteredApprovals.map(staff => {
              const approval = staff.approvalStatus || 'approved';
              const sp = deriveStaffPermissions(staff);
              const enabledCount = STAFF_PERMISSION_OPTIONS.filter(opt => sp[opt.key]).length;
              return (
                <div
                  key={staff.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#f4f8ff]/60 dark:hover:bg-[#101e3b]/40"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#081226] dark:text-white">
                        {staff.name}
                      </span>
                      <span className="text-[11px] font-bold uppercase text-[#0b5fff] dark:text-[#38bdf8]">
                        {staff.role}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          approval === 'approved'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : approval === 'pending'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {approval}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#526380] dark:text-slate-400 tabular-nums">
                      {staff.mobile || staff.email} · {staff.designation || staff.subject || 'Faculty'} ·{' '}
                      <span className="font-sans font-semibold text-[#081226] dark:text-slate-200">
                        {enabledCount}/{STAFF_PERMISSION_OPTIONS.length} Permissions Granted
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {approval !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => void handleQuickApprove(staff)}
                        className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t(language, 'approveGiveAccess')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditUserModal(staff, approval === 'pending')}
                      className="h-9 px-3.5 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#dbe8fb] text-[#081226] dark:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Configure Access</span>
                    </button>
                    {approval === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleQuickReject(staff)}
                        className="h-9 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                      >
                        {t(language, 'rejectRequest')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredApprovals.length === 0 && (
              <div className="p-8 text-center text-xs text-[#526380] dark:text-slate-400">
                No Principal or Teacher accounts match your search.
              </div>
            )}
          </div>
        </div>
      )}

      {/* CLASSES & SECTIONS TAB */}
      {subTab === 'classes' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setClassIdInput('');
                setClassNameInput('');
                setClassGradeInput('10');
                setClassSectionInput('A');
                setClassTeacherIds([]);
                setIsClassEditorOpen(true);
              }}
              className="h-10 px-4 rounded-xl bg-[#0b5fff] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Class &amp; Assign Teachers</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {normalizedClasses.map(cls => {
              const assignedTeachers = serverAccounts.filter(
                u => u.role === 'Teacher / Faculty' && (u.assignedClassIds || []).includes(cls.id)
              );
              return (
                <div
                  key={cls.id}
                  className="bg-white dark:bg-[#0a1326] rounded-2xl border border-[#dbe8fb] dark:border-[#192f59] p-4 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#081226] dark:text-white">{cls.name}</h3>
                      <span className="text-[11px] font-mono text-[#0b5fff] dark:text-[#38bdf8]">{cls.id}</span>
                    </div>
                    <p className="text-xs text-[#526380] dark:text-slate-400 mt-1">
                      Assigned Teachers (<span className="tabular-nums">{assignedTeachers.length}</span>):{' '}
                      {assignedTeachers.length > 0
                        ? assignedTeachers.map(tItem => tItem.name).join(', ')
                        : 'None yet'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#dbe8fb] dark:border-[#16274a]">
                    <button
                      type="button"
                      onClick={() => {
                        setClassIdInput(cls.id);
                        setClassNameInput(cls.name);
                        setClassGradeInput(cls.name.replace(/^Class\s+/i, '').split('-')[0] || '10');
                        setClassSectionInput(cls.section || 'A');
                        setClassTeacherIds(assignedTeachers.map(tItem => tItem.id));
                        setIsClassEditorOpen(true);
                      }}
                      className="flex-1 h-9 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] text-xs font-bold text-[#081226] dark:text-white flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#0b5fff]" />
                      <span>Assign Teachers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete class ${cls.name}?`)) {
                          deleteClass(cls.id);
                        }
                      }}
                      className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {subTab === 'audit' && (
        <div className="bg-white dark:bg-[#0a1326] rounded-2xl border border-[#dbe8fb] dark:border-[#192f59] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-[#f4f8ff] dark:bg-[#0d1933] border-b border-[#dbe8fb] dark:border-[#192f59] text-[#526380] dark:text-slate-300">
                  <th className="py-3 px-4 font-bold">When</th>
                  <th className="py-3 px-4 font-bold">Actor</th>
                  <th className="py-3 px-4 font-bold">Action</th>
                  <th className="py-3 px-4 font-bold">Target</th>
                  <th className="py-3 px-4 font-bold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef5ff] dark:divide-[#16274a]">
                {filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-[#f4f8ff]/60 dark:hover:bg-[#101e3b]/50">
                    <td className="py-3 px-4 font-mono text-[11px] text-[#526380] dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {log.createdAtLabel || 'Just now'}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#081226] dark:text-white whitespace-nowrap">
                      {log.actorPhone}{' '}
                      <span className="text-[10px] uppercase text-[#0b5fff] dark:text-[#38bdf8]">
                        ({log.actorRole})
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#eef5ff] dark:bg-[#101e3b] font-bold text-[#0b5fff] dark:text-[#38bdf8]">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#526380] dark:text-slate-400">
                      {log.targetPath}
                    </td>
                    <td className="py-3 px-4 text-[#081226] dark:text-slate-200">{log.details}</td>
                  </tr>
                ))}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#526380] dark:text-slate-400">
                      No audit entries logged yet. Approvals, access changes, and account updates appear here automatically.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / EDIT USER & GRANT PERMISSIONS MODAL */}
      {isUserModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#030712]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setIsUserModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#0a1326] w-full max-w-xl rounded-3xl border border-[#c8dcf8] dark:border-[#192f59] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col text-left"
            onClick={e => e.stopPropagation()}
          >
            <div className="vai-circuit-bg text-white p-4 sm:p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5 text-[#38bdf8]" />
                <h3 className="text-base font-bold">
                  {editingAccountId ? t(language, 'editUser') : t(language, 'addUser')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Sunita Verma"
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-semibold text-[#081226] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={e => setFormPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-mono font-bold text-[#081226] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={e => setFormEmail(e.target.value)}
                    placeholder="user@school.edu"
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-semibold text-[#081226] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">
                    {editingAccountId ? 'New Password (optional)' : 'Initial Password'}
                  </label>
                  <input
                    type="password"
                    required={!editingAccountId}
                    value={formPassword}
                    onChange={e => setFormPassword(e.target.value)}
                    placeholder={editingAccountId ? 'Leave blank to keep existing' : 'Minimum 4 characters'}
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-semibold text-[#081226] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">Portal Role</label>
                  <select
                    value={formRole}
                    onChange={e => {
                      const nextRole = e.target.value as UserRole;
                      setFormRole(nextRole);
                      if (nextRole === 'Principal') {
                        setFormStaffPermissions(DEFAULT_PRINCIPAL_STAFF_PERMISSIONS);
                      } else if (nextRole === 'Teacher / Faculty') {
                        setFormStaffPermissions(DEFAULT_TEACHER_STAFF_PERMISSIONS);
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-bold text-[#081226] dark:text-white"
                  >
                    <option value="Teacher / Faculty">{t(language, 'roleTeacher')}</option>
                    <option value="Principal">Principal</option>
                    <option value="Parent">{t(language, 'roleParent')}</option>
                    <option value="Student">{t(language, 'roleStudent')}</option>
                    <option value="Super Admin">{t(language, 'roleAdmin')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">Status</label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as 'active' | 'deactivated')}
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-bold text-[#081226] dark:text-white"
                  >
                    <option value="active">{t(language, 'active')}</option>
                    <option value="deactivated">{t(language, 'deactivated')}</option>
                  </select>
                </div>

                {(formRole === 'Principal' || formRole === 'Teacher / Faculty') && (
                  <div className="space-y-1 col-span-2 sm:col-span-1">
                    <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">
                      Admin Approval
                    </label>
                    <select
                      value={formApprovalStatus}
                      onChange={e => setFormApprovalStatus(e.target.value as ApprovalStatus)}
                      className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-bold text-[#081226] dark:text-white"
                    >
                      <option value="approved">Approved (Access Given)</option>
                      <option value="pending">Pending Approval</option>
                      <option value="rejected">Declined</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Principal & Teacher Portal Permissions + Class Assignment */}
              {(formRole === 'Teacher / Faculty' || formRole === 'Principal') && (
                <div className="space-y-3 p-3.5 rounded-2xl bg-[#f4f8ff] dark:bg-[#0d1933] border border-[#dbe8fb] dark:border-[#192f59]">
                  <div className="grid grid-cols-2 gap-2.5">
                    {formRole === 'Teacher / Faculty' && (
                      <div>
                        <label className="text-[11px] font-bold text-[#526380] block mb-1">Subject</label>
                        <input
                          type="text"
                          value={formSubject}
                          onChange={e => setFormSubject(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] text-[#081226] dark:text-white"
                        />
                      </div>
                    )}
                    <div className={formRole === 'Principal' ? 'col-span-2' : ''}>
                      <label className="text-[11px] font-bold text-[#526380] block mb-1">Designation</label>
                      <input
                        type="text"
                        value={formDesignation}
                        onChange={e => setFormDesignation(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] text-[#081226] dark:text-white"
                      />
                    </div>
                  </div>

                  {formRole === 'Teacher / Faculty' && (
                    <div>
                      <label className="text-[11px] font-bold text-[#081226] dark:text-white block mb-1.5">
                        {t(language, 'assignedClasses')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {normalizedClasses.map(c => {
                          const checked = formAssignedClasses.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                setFormAssignedClasses(prev =>
                                  checked ? prev.filter(id => id !== c.id) : [...prev, c.id]
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer ${
                                checked
                                  ? 'bg-[#0b5fff] text-white border-[#0b5fff]'
                                  : 'bg-white dark:bg-[#101e3b] text-[#3d4d6b] dark:text-slate-300 border-[#c8dcf8] dark:border-[#1c3463]'
                              }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] font-bold text-[#081226] dark:text-white block">
                      {formRole === 'Principal'
                        ? 'Principal Portal Access Permissions (Admin Controlled)'
                        : 'Teacher Portal Access Permissions (Admin Controlled)'}
                    </label>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {STAFF_PERMISSION_OPTIONS.map(opt => (
                        <label
                          key={opt.key}
                          className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-[#101e3b] border border-[#dbe8fb] dark:border-[#192f59] cursor-pointer"
                        >
                          <span className="font-semibold text-[#081226] dark:text-slate-200">
                            {language === 'hi' ? opt.labelHi : opt.labelEn}
                          </span>
                          <input
                            type="checkbox"
                            checked={formStaffPermissions[opt.key]}
                            onChange={() => toggleStaffPermKey(opt.key)}
                            className="w-4 h-4 accent-[#0b5fff]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Parent / Student Linked Children */}
              {(formRole === 'Parent' || formRole === 'Student') && (
                <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#f4f8ff] dark:bg-[#0d1933] border border-[#dbe8fb] dark:border-[#192f59]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#081226] dark:text-white flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-[#0b5fff]" />
                      <span>Link Students</span>
                    </span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {students.map(s => {
                      const checked = formLinkedStudents.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-[#101e3b] border border-[#dbe8fb] dark:border-[#192f59] cursor-pointer"
                        >
                          <span className="text-[#081226] dark:text-slate-200 font-semibold">
                            {s.name} ({s.classSec} · #{s.rollNo})
                          </span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setFormLinkedStudents(prev =>
                                checked ? prev.filter(id => id !== s.id) : [...prev, s.id]
                              )
                            }
                            className="w-4 h-4 accent-[#0b5fff]"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="flex-1 h-11 rounded-xl bg-[#edf4ff] dark:bg-[#101e3b] text-[#3d4d6b] dark:text-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#0b5fff] to-[#06183b] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingUser ? 'Saving...' : 'Save & Give Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CLASS & TEACHER ASSIGNMENT MODAL */}
      {isClassEditorOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#030712]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setIsClassEditorOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#0a1326] w-full max-w-md rounded-3xl border border-[#c8dcf8] dark:border-[#192f59] shadow-2xl overflow-hidden text-left"
            onClick={e => e.stopPropagation()}
          >
            <div className="vai-circuit-bg text-white p-4 sm:p-5 flex items-center justify-between">
              <h3 className="text-base font-bold">Class &amp; Teacher Assignment</h3>
              <button
                type="button"
                onClick={() => setIsClassEditorOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="p-4 sm:p-5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">Class Name</label>
                <input
                  type="text"
                  required
                  value={classNameInput}
                  onChange={e => setClassNameInput(e.target.value)}
                  placeholder="e.g. Class 10-A"
                  className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] font-bold text-[#081226] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">Grade Level</label>
                  <input
                    type="text"
                    value={classGradeInput}
                    onChange={e => setClassGradeInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] text-[#081226] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">Section</label>
                  <input
                    type="text"
                    value={classSectionInput}
                    onChange={e => setClassSectionInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#c8dcf8] dark:border-[#1c3463] text-[#081226] dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-[#3d4d6b] dark:text-slate-300 block">
                  Assign Approved Teachers
                </label>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {registeredTeachers.map(tch => {
                    const checked = classTeacherIds.includes(tch.id);
                    return (
                      <label
                        key={tch.id}
                        className="flex items-center justify-between p-2 rounded-xl bg-[#f4f8ff] dark:bg-[#101e3b] border border-[#dbe8fb] dark:border-[#192f59] cursor-pointer"
                      >
                        <span className="font-semibold text-[#081226] dark:text-slate-200">
                          {tch.name} ({tch.mobile || tch.email})
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setClassTeacherIds(prev =>
                              checked ? prev.filter(id => id !== tch.id) : [...prev, tch.id]
                            )
                          }
                          className="w-4 h-4 accent-[#0b5fff]"
                        />
                      </label>
                    );
                  })}
                  {registeredTeachers.length === 0 && (
                    <p className="text-[11px] text-[#526380] dark:text-slate-400">
                      Approve or add active Teachers in the Users tab first.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsClassEditorOpen(false)}
                  className="flex-1 h-11 rounded-xl bg-[#edf4ff] dark:bg-[#101e3b] text-[#3d4d6b] dark:text-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingClass}
                  className="flex-1 h-11 rounded-xl bg-[#0b5fff] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingClass ? 'Saving...' : 'Save Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
