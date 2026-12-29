import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  Menu,
  Send,
  SlidersHorizontal,
  ChevronDown,
  Check,
  Bell,
  Lock,
  Calendar,
  UserCheck,
  GraduationCap,
  Users,
  Building2,
  LogOut,
  ShieldCheck,
  Languages,
} from 'lucide-react';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { isViewOnlyRole } from '../utils/permissions';
import { t } from '../utils/i18n';

export const Header: React.FC = () => {
  const {
    isDrawerOpen,
    setIsDrawerOpen,
    userRole,
    setUserRole,
    showToast,
    institution,
    openDispatchModal,
    setActiveTab,
    academicSessions,
    activeAcademicYear,
    setActiveAcademicYear,
    setIsAcademicSessionModalOpen,
    setIsLoginModalOpen,
    hasAdminAccess,
    isSuperAdminSession,
    isReadOnly,
    permissions,
    notices,
    setPortalSection,
    logout,
    language,
    toggleLanguage,
    authorizedPhoneDoc,
    reopenProfileSelector,
  } = useApp();

  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showYearDropdown, setShowYearDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const controlsRef = useRef<HTMLDivElement | null>(null);

  const strictViewOnly = isReadOnly || isViewOnlyRole(userRole);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(event.target as Node)) {
        setShowRoleDropdown(false);
        setShowYearDropdown(false);
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const rolesList: { role: UserRole; label: string; desc: string; icon: React.ReactNode }[] = [
    { role: 'Super Admin', label: 'Super Admin', desc: 'Full institutional control', icon: <SlidersHorizontal className="w-3.5 h-3.5 text-[#0b5fff] dark:text-[#38bdf8]" /> },
    { role: 'Principal', label: 'Principal', desc: 'Institutional oversight', icon: <Building2 className="w-3.5 h-3.5 text-[#0284c7] dark:text-[#7dd3fc]" /> },
    { role: 'Teacher / Faculty', label: 'Teacher / Faculty', desc: 'Attendance, marks & syllabus', icon: <UserCheck className="w-3.5 h-3.5 text-[#007d55] dark:text-emerald-400" /> },
    { role: 'Student', label: 'Student Portal', desc: 'Strict read-only view', icon: <GraduationCap className="w-3.5 h-3.5 text-[#b78103] dark:text-amber-400" /> },
    { role: 'Parent', label: 'Parent Portal', desc: 'Strict read-only view', icon: <Users className="w-3.5 h-3.5 text-[#ba1a1a] dark:text-rose-400" /> },
  ];

  const latestNotices = notices.slice(0, 3);
  const isLockedYear = userRole === 'Teacher / Faculty' || userRole === 'Principal' || strictViewOnly;

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 z-40 bg-white/95 dark:bg-[#070f20]/95 backdrop-blur-md border-b border-[#dbe8fb] dark:border-[#16274a] pt-safe transition-colors">
      <div className="h-14 sm:h-16 px-3 sm:px-5 flex items-center justify-between gap-2 max-w-[1600px] mx-auto">
        {/* Left: Mobile Drawer Trigger + Compact Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            aria-label="Open menu"
            onClick={() => setIsDrawerOpen(!isDrawerOpen)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl text-[#081226] dark:text-slate-100 hover:bg-[#edf4ff] dark:hover:bg-[#101e3b] transition-colors active:scale-95 shrink-0"
            type="button"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            className="flex items-center gap-2 min-w-0 text-left"
            onClick={() => {
              if (strictViewOnly) {
                setPortalSection('overview');
                setActiveTab('dashboard');
              } else {
                setActiveTab(hasAdminAccess ? 'branding' : 'dashboard');
              }
            }}
            title={hasAdminAccess ? 'Customize School Branding' : institution.name}
          >
            <img
              src={institution.logoUrl || APP_LOGO_URL}
              alt={institution.name}
              className="lg:hidden w-8 h-8 rounded-full object-contain bg-[#040812] ring-1 ring-[#38bdf8]/50 shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-xs sm:text-sm text-[#081226] dark:text-white leading-tight truncate max-w-[140px] sm:max-w-[260px]">
                {institution.shortName}
              </span>
              <span className="text-[10px] sm:text-[11px] leading-3.5 text-[#526380] dark:text-slate-400 font-medium truncate max-w-[150px] sm:max-w-[280px]">
                {strictViewOnly
                  ? `${userRole} Portal · Read-Only`
                  : `${institution.boardName.split(' ')[0]} · ${userRole}`}
              </span>
            </div>
          </button>
        </div>

        {/* Right Controls: Single-line responsive controls with zero wrapping */}
        <div ref={controlsRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-nowrap">
          {/* Bilingual EN / Hindi Toggle */}
          <button
            type="button"
            onClick={toggleLanguage}
            title="Switch Language (English / हिंदी)"
            className="flex items-center gap-1 h-9 px-2.5 bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#e1edff] dark:hover:bg-[#162a52] border border-[#cfe0f8] dark:border-[#1c3363] rounded-xl text-[#0b5fff] dark:text-[#38bdf8] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 shrink-0" />
            <span>{t(language, 'langToggle')}</span>
          </button>

          {/* Switch Profile when phone is linked to siblings or parent+student */}
          {authorizedPhoneDoc && (authorizedPhoneDoc.profiles?.length || 0) > 1 && (
            <button
              type="button"
              onClick={reopenProfileSelector}
              className="flex items-center gap-1 h-9 px-2.5 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 border border-amber-200 dark:border-amber-700/60 rounded-xl text-amber-800 dark:text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t(language, 'switchProfile')}</span>
            </button>
          )}
          {/* Academic Year Display / Switcher */}
          <div className="relative hidden sm:block">
            {isLockedYear ? (
              <div className="flex items-center gap-1.5 h-9 px-3 bg-[#eef5ff] dark:bg-[#101e3b] border border-[#cfe0f8] dark:border-[#1c3363] rounded-xl text-[#3d4d6b] dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#0b5fff] dark:text-[#38bdf8] shrink-0" />
                <span className="tabular-nums">{activeAcademicYear}</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowYearDropdown(prev => !prev);
                    setShowRoleDropdown(false);
                    setShowNotifications(false);
                  }}
                  className="flex items-center gap-1.5 h-9 px-3 bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#e1edff] dark:hover:bg-[#162a52] border border-[#cfe0f8] dark:border-[#1c3363] rounded-xl text-[#081226] dark:text-slate-100 transition-colors text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#0b5fff] dark:text-[#38bdf8] shrink-0" />
                  <span className="tabular-nums">{activeAcademicYear}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#526380] dark:text-slate-400 shrink-0" />
                </button>

                {showYearDropdown && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#0a1326] rounded-2xl shadow-xl border border-[#c8dcf8] dark:border-[#192f59] py-1.5 z-50 text-left">
                    <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-[#526380] dark:text-slate-400 tracking-wider border-b border-[#dbe8fb] dark:border-[#16274a]">
                      Academic Year Filter
                    </div>
                    {academicSessions.map(session => (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => {
                          setActiveAcademicYear(session.name);
                          setShowYearDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-[#edf4ff] dark:hover:bg-[#101e3b] transition-colors ${
                          activeAcademicYear === session.name
                            ? 'text-[#0b5fff] dark:text-[#38bdf8] font-bold bg-[#edf4ff] dark:bg-[#101e3b]'
                            : 'text-[#081226] dark:text-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block font-semibold truncate tabular-nums">{session.name}</span>
                          <span className="text-[10px] text-[#526380] dark:text-slate-400 block truncate">
                            {session.termName || session.status}
                          </span>
                        </div>
                        {activeAcademicYear === session.name && (
                          <Check className="w-4 h-4 text-[#0b5fff] dark:text-[#38bdf8] shrink-0" />
                        )}
                      </button>
                    ))}
                    {hasAdminAccess && (
                      <div className="pt-1 border-t border-[#dbe8fb] dark:border-[#16274a] px-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowYearDropdown(false);
                            setIsAcademicSessionModalOpen(true);
                          }}
                          className="w-full py-2 text-center text-xs font-semibold text-[#0b5fff] dark:text-[#38bdf8] hover:bg-[#edf4ff] dark:hover:bg-[#101e3b] rounded-lg transition-colors"
                        >
                          Manage Sessions
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Role Preview Switcher — ONLY visible to authenticated Super Admin sessions */}
          {isSuperAdminSession ? (
            <div className="relative">
              <button
                onClick={() => {
                  setShowRoleDropdown(prev => !prev);
                  setShowYearDropdown(false);
                  setShowNotifications(false);
                }}
                className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 bg-[#e4efff] dark:bg-[#102247] hover:bg-[#d6e6ff] dark:hover:bg-[#162d5e] border border-[#cfe0f8] dark:border-[#1f3b75] rounded-xl text-[#081226] dark:text-white transition-colors text-xs font-semibold whitespace-nowrap shrink-0"
                type="button"
              >
                <span className="truncate max-w-[78px] sm:max-w-[120px]">{userRole}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#526380] dark:text-[#7dd3fc] shrink-0" />
              </button>

              {showRoleDropdown && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#0a1326] rounded-2xl shadow-xl border border-[#c8dcf8] dark:border-[#192f59] py-1.5 z-50 text-left">
                  <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-[#526380] dark:text-slate-400 tracking-wider border-b border-[#dbe8fb] dark:border-[#16274a]">
                    Preview Role View (Admin)
                  </div>
                  {rolesList.map(item => (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => {
                        setUserRole(item.role);
                        setShowRoleDropdown(false);
                        showToast(`Previewing ${item.role} view`);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-[#edf4ff] dark:hover:bg-[#101e3b] transition-colors ${
                        userRole === item.role
                          ? 'text-[#0b5fff] dark:text-[#38bdf8] font-bold bg-[#edf4ff] dark:bg-[#101e3b]'
                          : 'text-[#081226] dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item.icon}
                        <div className="min-w-0">
                          <span className="block font-semibold truncate">{item.label}</span>
                          <span className="text-[10px] text-[#526380] dark:text-slate-400 block truncate">
                            {item.desc}
                          </span>
                        </div>
                      </div>
                      {userRole === item.role && (
                        <Check className="w-4 h-4 text-[#0b5fff] dark:text-[#38bdf8] shrink-0" />
                      )}
                    </button>
                  ))}
                  <div className="pt-1 mt-1 border-t border-[#dbe8fb] dark:border-[#16274a] px-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleDropdown(false);
                        setIsLoginModalOpen(true);
                      }}
                      className="w-full py-2 px-2 text-left text-xs font-semibold text-[#0b5fff] dark:text-[#38bdf8] hover:bg-[#edf4ff] dark:hover:bg-[#101e3b] rounded-lg flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Switch Portal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleDropdown(false);
                        logout();
                      }}
                      className="w-full py-2 px-2 text-left text-xs font-semibold text-[#ba1a1a] dark:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/50 rounded-lg flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="hidden md:inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#cfe0f8] dark:border-[#1c3363] text-xs font-semibold text-[#3d4d6b] dark:text-slate-200 whitespace-nowrap shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0284c7] dark:text-[#38bdf8] shrink-0" />
                {strictViewOnly ? `${userRole} · Read-Only` : userRole}
              </span>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-red-50 dark:hover:bg-rose-950/50 hover:text-[#ba1a1a] dark:hover:text-rose-300 border border-[#cfe0f8] dark:border-[#1c3363] text-[#3d4d6b] dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          )}

          {/* Push Report CTA — Staff with send permission only */}
          {!strictViewOnly && permissions.canSendMessages && (
            <button
              onClick={() =>
                openDispatchModal({
                  title: 'Instant Document & WhatsApp Dispatch',
                  reportCategory: 'master-audit',
                  defaultFormat: 'sheets',
                  defaultRecipientType: 'principal',
                })
              }
              className="hidden xl:flex items-center gap-1.5 h-9 px-3 bg-gradient-to-r from-[#0b5fff] to-[#0284c7] hover:opacity-95 text-white rounded-xl text-xs font-semibold shadow-xs transition-all whitespace-nowrap shrink-0"
              type="button"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>Push Report</span>
            </button>
          )}

          {/* Notices / Updates Bell */}
          <div className="relative">
            <button
              aria-label="School notices"
              onClick={() => {
                setShowNotifications(prev => !prev);
                setShowRoleDropdown(false);
                setShowYearDropdown(false);
              }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl text-[#3d4d6b] dark:text-slate-200 hover:bg-[#edf4ff] dark:hover:bg-[#101e3b] transition-colors shrink-0"
              type="button"
            >
              <Bell className="w-[18px] h-[18px]" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-[#0a1326] rounded-2xl shadow-xl border border-[#c8dcf8] dark:border-[#192f59] py-2 z-50 text-left">
                <div className="px-4 py-1.5 border-b border-[#dbe8fb] dark:border-[#16274a] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#081226] dark:text-white">Recent Notices</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifications(false);
                      if (strictViewOnly) {
                        setPortalSection('notices');
                        setActiveTab('dashboard');
                      } else {
                        setActiveTab('notices');
                      }
                    }}
                    className="text-[11px] font-semibold text-[#0b5fff] dark:text-[#38bdf8] hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="divide-y divide-[#dbe8fb] dark:divide-[#16274a] max-h-64 overflow-y-auto">
                  {latestNotices.length === 0 ? (
                    <div className="p-4 text-xs text-[#526380] dark:text-slate-400 text-center">No recent notices</div>
                  ) : (
                    latestNotices.map(n => (
                      <div key={n.id} className="p-3 hover:bg-[#eef5ff] dark:hover:bg-[#101e3b] transition-colors text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#081226] dark:text-white truncate">{n.title}</span>
                          <span className="text-[10px] text-[#526380] dark:text-slate-400 shrink-0 tabular-nums">{n.publishedAt}</span>
                        </div>
                        <p className="text-[11px] text-[#3d4d6b] dark:text-slate-300 mt-0.5 line-clamp-2 leading-snug">{n.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
