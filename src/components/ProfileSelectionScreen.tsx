import React from 'react';
import { useApp } from '../context/AppContext';
import { SharedPhoneProfile } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { t } from '../utils/i18n';
import {
  UserCheck,
  Users,
  GraduationCap,
  ShieldCheck,
  ArrowRight,
  LogOut,
  Languages,
} from 'lucide-react';

export const ProfileSelectionScreen: React.FC = () => {
  const {
    authorizedPhoneDoc,
    selectSharedProfile,
    activeProfile,
    logout,
    language,
    toggleLanguage,
    institution,
  } = useApp();

  if (!authorizedPhoneDoc) return null;

  const profiles: SharedPhoneProfile[] = authorizedPhoneDoc.profiles || [];

  const getRoleIcon = (role: SharedPhoneProfile['role']) => {
    if (role === 'admin') return <ShieldCheck className="w-5 h-5 text-[#0b5fff] dark:text-[#38bdf8]" />;
    if (role === 'teacher') return <UserCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
    if (role === 'parent') return <Users className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
    return <GraduationCap className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
  };

  const getRoleLabel = (role: SharedPhoneProfile['role']) => {
    if (role === 'admin') return t(language, 'roleAdmin');
    if (role === 'teacher') return t(language, 'roleTeacher');
    if (role === 'parent') return t(language, 'roleParent');
    return t(language, 'roleStudent');
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-[#edf4ff] dark:bg-[#030712] bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(11,95,255,0.14),transparent_45%)]">
      <div className="w-full max-w-xl bg-white dark:bg-[#0a1326] rounded-3xl shadow-2xl border border-[#c8dcf8] dark:border-[#192f59] overflow-hidden">
        {/* Header */}
        <div className="vai-circuit-bg text-white p-6 flex items-center justify-between gap-4 border-b border-[#142547]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={institution.logoUrl || APP_LOGO_URL}
              alt={institution.name}
              className="w-12 h-12 rounded-full bg-[#030712] p-0.5 vai-logo-halo object-cover shrink-0"
            />
            <div className="min-w-0 text-left">
              <p className="text-[11px] font-semibold tracking-widest text-[#7dd3fc] uppercase">
                {authorizedPhoneDoc.phoneNumber}
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold truncate">
                {t(language, 'chooseProfileTitle')}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>{t(language, 'langToggle')}</span>
          </button>
        </div>

        {/* Profiles List */}
        <div className="p-5 sm:p-6 space-y-4 text-left">
          <p className="text-xs sm:text-sm text-[#526380] dark:text-slate-300 leading-relaxed">
            {t(language, 'chooseProfileSubtitle')}
          </p>

          <div className="space-y-2.5">
            {profiles.map(profile => {
              const isSelected = activeProfile?.id === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => void selectSharedProfile(profile)}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all text-left cursor-pointer touch-manipulation ${
                    isSelected
                      ? 'bg-[#e4efff] dark:bg-[#102247] border-[#0b5fff] dark:border-[#38bdf8] shadow-sm'
                      : 'bg-[#f4f8ff] dark:bg-[#0d1933] border-[#dbe8fb] dark:border-[#192f59] hover:border-[#0b5fff] dark:hover:border-[#38bdf8]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-[#061126] border border-[#c8dcf8] dark:border-[#1c3463] flex items-center justify-center shrink-0">
                      {getRoleIcon(profile.role)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-bold text-[#081226] dark:text-white truncate">
                        {profile.displayName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#526380] dark:text-slate-400">
                        <span className="font-semibold text-[#0b5fff] dark:text-[#38bdf8]">
                          {getRoleLabel(profile.role)}
                        </span>
                        {profile.className && (
                          <>
                            <span>·</span>
                            <span>{profile.className}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-[#0b5fff] text-white flex items-center justify-center shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#dbe8fb] dark:border-[#16274a] flex items-center justify-between">
            <span className="text-[11px] text-[#526380] dark:text-slate-400">
              {t(language, 'privateAccessBanner').split(':')[0]}
            </span>
            <button
              type="button"
              onClick={logout}
              className="h-9 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t(language, 'signOut')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
