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
} from 'lucide-react';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { isViewOnlyRole } from '../utils/permissions';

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
    { role: 'Super Admin', label: 'Super Admin', desc: 'Full institutional control', icon: <SlidersHorizontal className="w-3.5 h-3.5 text-[#004ac6]" /> },
    { role: 'Principal', label: 'Principal', desc: 'Institutional oversight', icon: <Building2 className="w-3.5 h-3.5 text-[#1e3a8a]" /> },
    { role: 'Teacher / Faculty', label: 'Teacher / Faculty', desc: 'Attendance, marks & syllabus', icon: <UserCheck className="w-3.5 h-3.5 text-[#007d55]" /> },
    { role: 'Student', label: 'Student Portal', desc: 'Strict read-only view', icon: <GraduationCap className="w-3.5 h-3.5 text-[#b78103]" /> },
    { role: 'Parent', label: 'Parent Portal', desc: 'Strict read-only view', icon: <Users className="w-3.5 h-3.5 text-[#ba1a1a]" /> },
  ];

  const latestNotices = notices.slice(0, 3);
  const isLockedYear = userRole === 'Teacher / Faculty' || userRole === 'Principal' || strictViewOnly;

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#eaedff] pt-safe">
      <div className="h-14 sm:h-16 px-3 sm:px-5 flex items-center justify-between gap-2 max-w-[1600px] mx-auto">
        {/* Left: Mobile Drawer Trigger + Compact Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            aria-label="Open menu"
            onClick={() => setIsDrawerOpen(!isDrawerOpen)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl text-[#131b2e] hover:bg-[#f2f3ff] transition-colors active:scale-95 shrink-0"
            type="button"
          >
            <Menu className="w-5 h-5 text-[#131b2e]" />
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
              className="lg:hidden w-8 h-8 rounded-full object-contain bg-[#050a14] ring-1 ring-[#dae2fd] shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-xs sm:text-sm text-[#131b2e] leading-tight truncate max-w-[140px] sm:max-w-[260px]">
                {institution.shortName}
              </span>
              <span className="text-[10px] sm:text-[11px] leading-3.5 text-[#737686] font-medium truncate max-w-[150px] sm:max-w-[280px]">
                {strictViewOnly
                  ? `${userRole} Portal · Read-Only`
                  : `${institution.boardName.split(' ')[0]} · ${userRole}`}
              </span>
            </div>
          </button>
        </div>

        {/* Right Controls: Single-line responsive controls with zero wrapping */}
        <div ref={controlsRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-nowrap">
          {/* Academic Year Display / Switcher */}
          <div className="relative hidden sm:block">
            {isLockedYear ? (
              <div className="flex items-center gap-1.5 h-9 px-3 bg-[#f4f6ff] border border-[#e2e7ff] rounded-xl text-[#434655] text-xs font-semibold whitespace-nowrap shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#004ac6] shrink-0" />
                <span>{activeAcademicYear}</span>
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
                  className="flex items-center gap-1.5 h-9 px-3 bg-[#f4f6ff] hover:bg-[#eaedff] border border-[#e2e7ff] rounded-xl text-[#131b2e] transition-colors text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#004ac6] shrink-0" />
                  <span>{activeAcademicYear}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#737686] shrink-0" />
                </button>

                {showYearDropdown && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-[#dae2fd] py-1.5 z-50 text-left">
                    <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-[#737686] tracking-wider border-b border-[#eaedff]">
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
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-[#f2f3ff] transition-colors ${
                          activeAcademicYear === session.name ? 'text-[#004ac6] font-bold bg-[#f2f3ff]' : 'text-[#131b2e]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block font-semibold truncate">{session.name}</span>
                          <span className="text-[10px] text-[#737686] block truncate">{session.termName || session.status}</span>
                        </div>
                        {activeAcademicYear === session.name && <Check className="w-4 h-4 text-[#004ac6] shrink-0" />}
                      </button>
                    ))}
                    {hasAdminAccess && (
                      <div className="pt-1 border-t border-[#eaedff] px-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowYearDropdown(false);
                            setIsAcademicSessionModalOpen(true);
                          }}
                          className="w-full py-2 text-center text-xs font-semibold text-[#004ac6] hover:bg-[#f2f3ff] rounded-lg transition-colors"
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
                className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 bg-[#eaedff] hover:bg-[#dfe5ff] rounded-xl text-[#131b2e] transition-colors text-xs font-semibold whitespace-nowrap shrink-0"
                type="button"
              >
                <span className="truncate max-w-[78px] sm:max-w-[120px]">{userRole}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#5f6377] shrink-0" />
              </button>

              {showRoleDropdown && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-[#dae2fd] py-1.5 z-50 text-left">
                  <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-[#737686] tracking-wider border-b border-[#eaedff]">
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
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-[#f2f3ff] transition-colors ${
                        userRole === item.role ? 'text-[#004ac6] font-bold bg-[#f2f3ff]' : 'text-[#131b2e]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item.icon}
                        <div className="min-w-0">
                          <span className="block font-semibold truncate">{item.label}</span>
                          <span className="text-[10px] text-[#737686] block truncate">{item.desc}</span>
                        </div>
                      </div>
                      {userRole === item.role && <Check className="w-4 h-4 text-[#004ac6] shrink-0" />}
                    </button>
                  ))}
                  <div className="pt-1 mt-1 border-t border-[#eaedff] px-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleDropdown(false);
                        setIsLoginModalOpen(true);
                      }}
                      className="w-full py-2 px-2 text-left text-xs font-semibold text-[#004ac6] hover:bg-[#f2f3ff] rounded-lg flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Switch Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleDropdown(false);
                        logout();
                      }}
                      className="w-full py-2 px-2 text-left text-xs font-semibold text-[#ba1a1a] hover:bg-red-50 rounded-lg flex items-center gap-1.5"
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
              <span className="hidden md:inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-[#f4f6ff] border border-[#e2e7ff] text-xs font-semibold text-[#434655] whitespace-nowrap shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#007d55] shrink-0" />
                {strictViewOnly ? `${userRole} · Read-Only` : userRole}
              </span>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl bg-[#f4f6ff] hover:bg-red-50 hover:text-[#ba1a1a] border border-[#e2e7ff] text-[#434655] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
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
              className="hidden xl:flex items-center gap-1.5 h-9 px-3 bg-[#004ac6] hover:bg-[#1e3a8a] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
              type="button"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>Push Report</span>
            </button>
          )}

          {/* Notices / Updates Bell (read-only view of real notices) */}
          <div className="relative">
            <button
              aria-label="School notices"
              onClick={() => {
                setShowNotifications(prev => !prev);
                setShowRoleDropdown(false);
                setShowYearDropdown(false);
              }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl text-[#434655] hover:bg-[#f2f3ff] transition-colors shrink-0"
              type="button"
            >
              <Bell className="w-[18px] h-[18px] text-[#131b2e]" />
              {latestNotices.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#004ac6]" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-[#dae2fd] py-2 z-50 text-left">
                <div className="px-4 py-1.5 border-b border-[#eaedff] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#131b2e]">Recent Notices</span>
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
                    className="text-[11px] font-semibold text-[#004ac6] hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="divide-y divide-[#eaedff] max-h-64 overflow-y-auto">
                  {latestNotices.length === 0 ? (
                    <div className="p-4 text-xs text-[#737686] text-center">No recent notices</div>
                  ) : (
                    latestNotices.map(n => (
                      <div key={n.id} className="p-3 hover:bg-[#f4f6ff] transition-colors text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#131b2e] truncate">{n.title}</span>
                          <span className="text-[10px] text-[#737686] shrink-0">{n.publishedAt}</span>
                        </div>
                        <p className="text-[11px] text-[#434655] mt-0.5 line-clamp-2 leading-snug">{n.content}</p>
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
