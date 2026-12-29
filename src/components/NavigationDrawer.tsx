import React from 'react';
import { useApp } from '../context/AppContext';
import { ActiveTab } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { ALLOWED_TABS_BY_ROLE, PortalSectionId, isViewOnlyRole } from '../utils/permissions';
import { t } from '../utils/i18n';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  BookOpen,
  Award,
  RefreshCw,
  Palette,
  Settings,
  X,
  GraduationCap,
  Send,
  LogOut,
  UserCheck,
  Layers,
  BookmarkCheck,
  Wallet,
  Calendar,
  BellRing,
  Lock,
  UserCircle2,
  FileText,
  Clock,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

const PORTAL_NAV_ITEMS: { id: PortalSectionId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-[18px] h-[18px]" /> },
  { id: 'profile', label: 'Student Profile', icon: <UserCircle2 className="w-[18px] h-[18px]" /> },
  { id: 'attendance', label: 'Daily Attendance', icon: <CalendarCheck className="w-[18px] h-[18px]" /> },
  { id: 'marks', label: 'Marks & Results', icon: <Award className="w-[18px] h-[18px]" /> },
  { id: 'report-card', label: 'Report Card', icon: <FileText className="w-[18px] h-[18px]" /> },
  { id: 'fees', label: 'Fee Status', icon: <Wallet className="w-[18px] h-[18px]" /> },
  { id: 'notices', label: 'School Notices', icon: <BellRing className="w-[18px] h-[18px]" /> },
  { id: 'homework', label: 'Homework & Syllabus', icon: <BookOpen className="w-[18px] h-[18px]" /> },
  { id: 'timetable', label: 'Class Timetable', icon: <Clock className="w-[18px] h-[18px]" /> },
  { id: 'teachers', label: 'Teachers Directory', icon: <UserCheck className="w-[18px] h-[18px]" /> },
  { id: 'updates', label: 'School Updates', icon: <Sparkles className="w-[18px] h-[18px]" /> },
];

export const NavigationDrawer: React.FC = () => {
  const {
    isDrawerOpen,
    setIsDrawerOpen,
    activeTab,
    setActiveTab,
    setIsClassModalOpen,
    setIsSubjectModalOpen,
    institution,
    openDispatchModal,
    openFeeReminderModal,
    activeAcademicYear,
    setIsAcademicSessionModalOpen,
    userRole,
    permissions,
    isReadOnly,
    portalSection,
    setPortalSection,
    loggedInUser,
    logout,
    language,
    authorizedPhoneDoc,
    reopenProfileSelector,
    serverAccounts,
    hasAdminAccess,
  } = useApp();

  const strictViewOnly = isReadOnly || isViewOnlyRole(userRole);
  const allowedTabs = ALLOWED_TABS_BY_ROLE[userRole] || new Set<ActiveTab>(['dashboard', 'login']);
  const pendingCount = serverAccounts.filter(
    u =>
      (u.role === 'Principal' || u.role === 'Teacher / Faculty') &&
      (u.approvalStatus || 'approved') === 'pending'
  ).length;

  const allNavItems: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'dashboard',
      label:
        userRole === 'Principal'
          ? 'Principal Overview'
          : userRole === 'Teacher / Faculty'
          ? 'Faculty Dashboard'
          : 'Executive Dashboard',
      icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
    },
    {
      id: 'access',
      label: t(language, 'accessControl'),
      icon: <ShieldCheck className="w-[18px] h-[18px]" />,
      badge: hasAdminAccess && pendingCount > 0 ? `${pendingCount} Pending` : 'RBAC',
    },
    { id: 'students', label: 'Students Database', icon: <Users className="w-[18px] h-[18px]" /> },
    { id: 'teachers', label: 'Faculty & Staff Roster', icon: <UserCheck className="w-[18px] h-[18px]" /> },
    { id: 'attendance', label: 'Daily Attendance Ledger', icon: <CalendarCheck className="w-[18px] h-[18px]" /> },
    { id: 'fees', label: 'Student Fees & Accounts', icon: <Wallet className="w-[18px] h-[18px]" />, badge: 'INR' },
    { id: 'calendar', label: 'Academic Calendar', icon: <Calendar className="w-[18px] h-[18px]" /> },
    { id: 'notices', label: 'Notice Board & Broadcast', icon: <BellRing className="w-[18px] h-[18px]" /> },
    { id: 'syllabus', label: 'Curriculum & Syllabus', icon: <BookOpen className="w-[18px] h-[18px]" /> },
    { id: 'exams', label: 'Marks & Report Cards', icon: <Award className="w-[18px] h-[18px]" /> },
    { id: 'sync', label: 'Google Sheets & Webhook', icon: <RefreshCw className="w-[18px] h-[18px]" /> },
    { id: 'branding', label: 'Schools & Campuses', icon: <Palette className="w-[18px] h-[18px]" /> },
    { id: 'settings', label: 'System Settings', icon: <Settings className="w-[18px] h-[18px]" /> },
    { id: 'login', label: 'Switch Account', icon: <Lock className="w-[18px] h-[18px]" /> },
  ];

  const navItems = allNavItems.filter(item => allowedTabs.has(item.id));

  const handleStaffNav = (tab: ActiveTab) => {
    setActiveTab(tab);
    setIsDrawerOpen(false);
  };

  const handlePortalNav = (section: PortalSectionId) => {
    setPortalSection(section);
    setActiveTab('dashboard');
    setIsDrawerOpen(false);
  };

  const canManageClasses = !strictViewOnly && permissions.canManageStudents;
  const canManageSubjects = !strictViewOnly && permissions.canManageSyllabus;
  const canManageSessions = !strictViewOnly && permissions.canManageSettings;
  const canManageFees = !strictViewOnly && permissions.canManageFees;
  const canDispatchReports = !strictViewOnly && permissions.canSendMessages;

  return (
    <>
      {/* Mobile/Tablet Backdrop */}
      <div
        className={`fixed inset-0 bg-[#030712]/65 backdrop-blur-[2px] z-50 transition-opacity duration-300 lg:hidden ${
          isDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsDrawerOpen(false)}
      />

      {/* Versions AI Obsidian Sidebar + Mobile Slide-over Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 w-[280px] max-w-[85vw] lg:w-64 bg-[#050b18] text-slate-100 z-50 lg:z-30 shadow-2xl lg:shadow-none border-r border-[#142547] transition-transform duration-300 ease-in-out flex flex-col pt-safe ${
          isDrawerOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-14 sm:h-16 px-4 flex items-center justify-between border-b border-[#142547] shrink-0 bg-gradient-to-r from-[#050b18] to-[#08152e]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={institution.logoUrl || APP_LOGO_URL}
              alt={institution.name}
              className="w-9 h-9 rounded-full object-contain bg-[#030712] ring-1 ring-[#38bdf8]/60 shadow-[0_0_14px_rgba(56,189,248,0.28)] shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-sm text-white truncate">{institution.shortName}</span>
              <span className="text-[11px] text-[#7dd3fc] truncate font-medium">
                {institution.boardName.split(' ')[0]} · Versions AI
              </span>
            </div>
          </div>
          <button
            aria-label="Close menu"
            onClick={() => setIsDrawerOpen(false)}
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:bg-[#0d1c3a] hover:text-white transition-colors shrink-0"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Academic Session Summary */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          {canManageSessions ? (
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                setIsAcademicSessionModalOpen(true);
              }}
              className="w-full text-left bg-[#0a162e] hover:bg-[#0f1f40] p-2.5 rounded-xl border border-[#192f59] transition-colors"
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Academic Year
                </span>
                <span className="text-[10px] text-[#38bdf8] font-semibold">Manage</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <GraduationCap className="w-4 h-4 text-[#38bdf8] shrink-0" />
                <span className="truncate">{activeAcademicYear}</span>
              </div>
            </button>
          ) : (
            <div className="bg-[#0a162e] p-2.5 rounded-xl border border-[#192f59]">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Academic Year
                </span>
                {strictViewOnly && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                    <ShieldCheck className="w-3 h-3" />
                    View Only
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <GraduationCap className="w-4 h-4 text-[#38bdf8] shrink-0" />
                <span className="truncate">{activeAcademicYear}</span>
              </div>
            </div>
          )}
        </div>

        {/* Role-Scoped Staff Quick Management Actions */}
        {!strictViewOnly && (canManageClasses || canManageSubjects || canManageFees || canDispatchReports) && (
          <div className="px-3 pb-2 space-y-1.5 shrink-0">
            {(canManageClasses || canManageSubjects) && (
              <div className={`grid gap-1.5 ${canManageClasses && canManageSubjects ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {canManageClasses && (
                  <button
                    onClick={() => {
                      setIsDrawerOpen(false);
                      setIsClassModalOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 min-h-[38px] bg-[#0b1833] hover:bg-[#11244a] text-[#7dd3fc] rounded-xl text-[11px] font-semibold border border-[#1b3363] active:scale-[0.98] transition-all px-2"
                    type="button"
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Classes</span>
                  </button>
                )}
                {canManageSubjects && (
                  <button
                    onClick={() => {
                      setIsDrawerOpen(false);
                      setIsSubjectModalOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 min-h-[38px] bg-[#0b1833] hover:bg-[#11244a] text-emerald-300 rounded-xl text-[11px] font-semibold border border-[#1b3363] active:scale-[0.98] transition-all px-2"
                    type="button"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Subjects</span>
                  </button>
                )}
              </div>
            )}

            {canManageFees && (
              <button
                onClick={() => {
                  setIsDrawerOpen(false);
                  openFeeReminderModal(undefined, 'parents');
                }}
                className="w-full flex items-center justify-center gap-2 min-h-[38px] rounded-xl bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 text-xs font-semibold border border-rose-500/30 active:scale-[0.98] transition-all"
                type="button"
              >
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span>Fee Reminders</span>
              </button>
            )}

            {canDispatchReports && (
              <button
                onClick={() => {
                  setIsDrawerOpen(false);
                  openDispatchModal({
                    title: 'Push Report & Dispatch',
                    reportCategory: 'master-audit',
                    defaultFormat: 'pdf',
                    defaultRecipientType: 'principal',
                  });
                }}
                className="w-full flex items-center justify-center gap-2 min-h-[38px] rounded-xl bg-gradient-to-r from-[#0b5fff] to-[#0284c7] hover:opacity-95 text-white text-xs font-semibold shadow-[0_4px_16px_rgba(11,95,255,0.35)] active:scale-[0.98] transition-all"
                type="button"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>Push Report</span>
              </button>
            )}
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-1 space-y-0.5">
          {strictViewOnly ? (
            <>
              <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {userRole === 'Parent' ? 'Parent Portal (Read-Only)' : 'Student Portal (Read-Only)'}
              </div>
              {PORTAL_NAV_ITEMS.map(item => {
                const isActive = activeTab === 'dashboard' && portalSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePortalNav(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl text-[13px] font-medium transition-colors text-left ${
                      isActive
                        ? 'bg-gradient-to-r from-[#0b5fff]/30 to-[#38bdf8]/10 text-white font-semibold border border-[#38bdf8]/40'
                        : 'text-slate-300 hover:bg-[#0c1933] hover:text-white border border-transparent'
                    }`}
                  >
                    <span className={isActive ? 'text-[#38bdf8]' : 'text-slate-400'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </>
          ) : (
            navItems.map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleStaffNav(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl text-[13px] font-medium transition-colors text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0b5fff]/30 to-[#38bdf8]/10 text-white font-semibold border border-[#38bdf8]/40'
                      : 'text-slate-300 hover:bg-[#0c1933] hover:text-white border border-transparent'
                  }`}
                >
                  <span className={isActive ? 'text-[#38bdf8]' : 'text-slate-400'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto text-[10px] font-semibold text-[#7dd3fc] shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </nav>

        {/* Footer Account Summary & Sign Out */}
        <div className="p-3 border-t border-[#142547] pb-safe bg-[#040914] shrink-0 space-y-2">
          {authorizedPhoneDoc && (authorizedPhoneDoc.profiles?.length || 0) > 1 && (
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                reopenProfileSelector();
              }}
              className="w-full h-9 rounded-xl bg-[#0b1833] hover:bg-[#11244a] border border-[#1b3363] text-[#7dd3fc] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>{t(language, 'switchProfile')}</span>
            </button>
          )}
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#0a162e] border border-[#172b54]">
            <div className="w-9 h-9 rounded-full bg-[#0b5fff]/25 border border-[#38bdf8]/40 text-[#7dd3fc] font-bold text-xs flex items-center justify-center shrink-0">
              {(loggedInUser || userRole).slice(0, 2).toUpperCase()}
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-xs font-bold text-white truncate">{loggedInUser || userRole}</span>
              <span className="text-[11px] text-slate-400 truncate">
                {userRole}{strictViewOnly ? ` · ${t(language, 'readOnly')}` : ''}
              </span>
            </div>
            <button
              aria-label="Sign out"
              title="Sign out"
              onClick={logout}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-950/60 hover:text-rose-300 transition-colors shrink-0 cursor-pointer"
              type="button"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
