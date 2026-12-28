import React, { useCallback, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { NavigationDrawer } from './components/NavigationDrawer';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { ScheduleSyncModal } from './components/ScheduleSyncModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ExportDispatchModal } from './components/ExportDispatchModal';
import { ClassManageModal } from './components/ClassManageModal';
import { SubjectManageModal } from './components/SubjectManageModal';
import { FeeReminderModal } from './components/FeeReminderModal';
import { AcademicSessionModal } from './components/AcademicSessionModal';
import { LoginModal } from './components/LoginModal';
import { SplashScreen } from './components/SplashScreen';
import { ShieldAlert, Lock } from 'lucide-react';
import { ALLOWED_TABS_BY_ROLE, isViewOnlyRole } from './utils/permissions';

import { DashboardView } from './views/DashboardView';
import { StudentParentDashboardView } from './views/StudentParentDashboardView';
import { AttendanceView } from './views/AttendanceView';
import { SyllabusView } from './views/SyllabusView';
import { MarksView } from './views/MarksView';
import { SheetsSyncView } from './views/SheetsSyncView';
import { StudentsDirectoryView } from './views/StudentsDirectoryView';
import { TeachersRegisterView } from './views/TeachersRegisterView';
import { SettingsView } from './views/SettingsView';
import { InstitutionCustomizerView } from './views/InstitutionCustomizerView';
import { FeesManagementView } from './views/FeesManagementView';
import { AcademicCalendarView } from './views/AcademicCalendarView';
import { NoticeBoardView } from './views/NoticeBoardView';
import { LoginPortalView } from './views/LoginPortalView';

const AccessRestrictedPanel: React.FC = () => {
  const { setActiveTab, setIsLoginModalOpen, userRole } = useApp();
  return (
    <div className="min-h-[65vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#dae2fd] shadow-lg p-6 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7 text-amber-600" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#131b2e]">Access Restricted</h2>
          <p className="text-xs text-[#737686] leading-relaxed">
            Your current role ({userRole}) does not have permission to open this management section. Please return to your dashboard or sign in with an authorized account.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex-1 min-h-[40px] bg-[#f2f3ff] hover:bg-[#eaedff] text-[#434655] rounded-xl text-xs font-bold transition-colors px-3"
          >
            Back to Dashboard
          </button>
          <button
            type="button"
            onClick={() => setIsLoginModalOpen(true)}
            className="flex-1 min-h-[40px] bg-[#004ac6] hover:bg-[#1e3a8a] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors px-3"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const MainContent: React.FC = () => {
  const {
    activeTab,
    themeMode,
    isAuthenticated,
    userRole,
    isReadOnly,
    isLoginModalOpen,
    setIsLoginModalOpen,
  } = useApp();

  const [showSplash, setShowSplash] = useState(true);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  const getThemeBackground = () => {
    if (themeMode === 'dark') return 'bg-[#0f172a] text-slate-100';
    if (themeMode === 'emerald') return 'bg-[#ecfdf5] text-[#022c22]';
    if (themeMode === 'indigo') return 'bg-[#eef2ff] text-[#1e1b4b]';
    if (themeMode === 'crimson') return 'bg-[#fff1f2] text-[#4c0519]';
    return 'bg-[#faf8ff] text-[#131b2e]';
  };

  // Show the full-screen front login page first before accessing the app
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full antialiased">
        {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
        <LoginPortalView />
        <Toast />
        <OfflineIndicator />
      </div>
    );
  }

  const strictViewOnly = isReadOnly || isViewOnlyRole(userRole);
  const allowedTabs = ALLOWED_TABS_BY_ROLE[userRole] || new Set(['dashboard', 'login']);
  const isTabAllowed = allowedTabs.has(activeTab);

  return (
    <div className={`min-h-screen flex flex-col ${getThemeBackground()} antialiased overflow-x-hidden`}>
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}

      {/* Persistent Desktop Sidebar / Mobile Drawer */}
      <NavigationDrawer />

      {/* Top Fixed Header (offset on desktop for sidebar) */}
      <Header />

      {/* Main View Area */}
      <main className="flex-1 pt-14 sm:pt-16 pb-20 lg:pb-8 lg:pl-64 w-full min-w-0 overflow-x-hidden transition-[padding] duration-200">
        {strictViewOnly ? (
          activeTab === 'login' ? <LoginPortalView /> : <StudentParentDashboardView />
        ) : !isTabAllowed ? (
          <AccessRestrictedPanel />
        ) : (
          <>
            {activeTab === 'dashboard' && <DashboardView />}
            {activeTab === 'attendance' && <AttendanceView />}
            {activeTab === 'fees' && <FeesManagementView />}
            {activeTab === 'calendar' && <AcademicCalendarView />}
            {activeTab === 'notices' && <NoticeBoardView />}
            {activeTab === 'syllabus' && <SyllabusView />}
            {activeTab === 'exams' && <MarksView />}
            {activeTab === 'sync' && <SheetsSyncView />}
            {activeTab === 'students' && <StudentsDirectoryView />}
            {activeTab === 'teachers' && <TeachersRegisterView />}
            {activeTab === 'branding' && <InstitutionCustomizerView />}
            {activeTab === 'settings' && <SettingsView />}
            {activeTab === 'login' && <LoginPortalView />}
          </>
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation (hidden on desktop where sidebar is persistent) */}
      <BottomNav />

      {/* Toast Feedback */}
      <Toast />

      {/* Management Modals — NEVER mounted for read-only Student / Parent sessions */}
      {!strictViewOnly && (
        <>
          <ScheduleSyncModal />
          <ExportDispatchModal />
          <ClassManageModal />
          <SubjectManageModal />
          <FeeReminderModal />
          <AcademicSessionModal />
        </>
      )}

      <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />

      {/* Offline Status */}
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}
