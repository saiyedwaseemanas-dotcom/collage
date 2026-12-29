import React from 'react';
import { useApp } from '../context/AppContext';
import { ActiveTab } from '../types';
import { PortalSectionId, isViewOnlyRole } from '../utils/permissions';
import {
  LayoutDashboard,
  CalendarCheck,
  Award,
  Wallet,
  Users,
  BellRing,
  BookOpen,
} from 'lucide-react';

export const BottomNav: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    userRole,
    isReadOnly,
    permissions,
    portalSection,
    setPortalSection,
  } = useApp();

  const strictViewOnly = isReadOnly || isViewOnlyRole(userRole);

  if (strictViewOnly) {
    const portalTabs: { id: PortalSectionId; label: string; icon: React.ReactNode }[] = [
      { id: 'overview', label: 'Home', icon: <LayoutDashboard className="w-[18px] h-[18px]" /> },
      { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-[18px] h-[18px]" /> },
      { id: 'marks', label: 'Marks', icon: <Award className="w-[18px] h-[18px]" /> },
      { id: 'fees', label: 'Fees', icon: <Wallet className="w-[18px] h-[18px]" /> },
      { id: 'notices', label: 'Notices', icon: <BellRing className="w-[18px] h-[18px]" /> },
    ];

    return (
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 w-full z-40 pb-safe bg-white/95 dark:bg-[#070f20]/95 backdrop-blur-md border-t border-[#dbe8fb] dark:border-[#16274a]">
        <div className="flex justify-around items-center h-15 px-1 max-w-xl mx-auto">
          {portalTabs.map(tab => {
            const isActive = activeTab === 'dashboard' && portalSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPortalSection(tab.id);
                  setActiveTab('dashboard');
                }}
                className={`flex flex-col items-center justify-center flex-1 min-h-[44px] py-1 px-1 rounded-xl transition-colors ${
                  isActive
                    ? 'text-[#0b5fff] dark:text-[#38bdf8] bg-[#e4efff] dark:bg-[#0f2247]'
                    : 'text-[#526380] dark:text-slate-400 hover:text-[#081226] dark:hover:text-white'
                }`}
              >
                {tab.icon}
                <span className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  const staffTabs: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Home', icon: <LayoutDashboard className="w-[18px] h-[18px]" /> },
    { id: 'students', label: 'Students', icon: <Users className="w-[18px] h-[18px]" /> },
    { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-[18px] h-[18px]" /> },
    permissions.canManageFees
      ? { id: 'fees', label: 'Fees', icon: <Wallet className="w-[18px] h-[18px]" /> }
      : { id: 'syllabus', label: 'Syllabus', icon: <BookOpen className="w-[18px] h-[18px]" /> },
    { id: 'exams', label: 'Exams', icon: <Award className="w-[18px] h-[18px]" /> },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 w-full z-40 pb-safe bg-white/95 dark:bg-[#070f20]/95 backdrop-blur-md border-t border-[#dbe8fb] dark:border-[#16274a]">
      <div className="flex justify-around items-center h-15 px-1 max-w-xl mx-auto">
        {staffTabs.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center flex-1 min-h-[44px] py-1 px-1 rounded-xl transition-colors ${
                isActive
                  ? 'text-[#0b5fff] dark:text-[#38bdf8] bg-[#e4efff] dark:bg-[#0f2247]'
                  : 'text-[#526380] dark:text-slate-400 hover:text-[#081226] dark:hover:text-white'
              }`}
            >
              {tab.icon}
              <span className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
