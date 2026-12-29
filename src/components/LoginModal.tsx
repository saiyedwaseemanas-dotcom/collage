import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { loginWithServer } from '../utils/auth';
import { t } from '../utils/i18n';
import {
  Smartphone,
  CheckCircle2,
  X,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Building2,
  UserCheck,
  Users,
  GraduationCap,
} from 'lucide-react';

const MODAL_PORTALS: { role: UserRole; label: string; icon: React.ReactNode }[] = [
  { role: 'Super Admin', label: 'Admin', icon: <SlidersHorizontal className="w-3.5 h-3.5 pointer-events-none" /> },
  { role: 'Principal', label: 'Principal', icon: <Building2 className="w-3.5 h-3.5 pointer-events-none" /> },
  { role: 'Teacher / Faculty', label: 'Teachers', icon: <UserCheck className="w-3.5 h-3.5 pointer-events-none" /> },
  { role: 'Parent', label: 'Parents', icon: <Users className="w-3.5 h-3.5 pointer-events-none" /> },
  { role: 'Student', label: 'Students', icon: <GraduationCap className="w-3.5 h-3.5 pointer-events-none" /> },
];

export const LoginModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { login, showToast, language } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>('Super Admin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [suggestedPortal, setSuggestedPortal] = useState<UserRole | null>(null);

  if (!isOpen) return null;

  const trimmedId = identifier.trim();
  const looksLikePhone = /^\+?[0-9\s\-()]{4,}$/.test(trimmedId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuggestedPortal(null);

    if (!trimmedId) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया मोबाइल नंबर या ईमेल दर्ज करें।'
          : 'Please enter a registered mobile number or email address.'
      );
      return;
    }
    if (!password.trim()) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया पासवर्ड दर्ज करें।'
          : 'Please enter your password.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const result = await loginWithServer(trimmedId, password, selectedPortal);
      if (result.ok && result.token && result.role) {
        login(
          result.role,
          result.identifier || trimmedId,
          result.token,
          result.permissions,
          result.user
        );
        showToast(language === 'hi' ? 'खाता बदल दिया गया!' : 'Account switched successfully!');
        setIdentifier('');
        setPassword('');
        onClose();
      } else if (result.code === 'UNREGISTERED' || result.code === 'DEACTIVATED') {
        setErrorMessage(t(language, 'notRegisteredHi'));
      } else if (result.code === 'PORTAL_MISMATCH') {
        setSuggestedPortal(result.expectedRole || null);
        setErrorMessage(result.error || 'Selected portal does not match this account role.');
      } else {
        setErrorMessage(result.error || 'Incorrect Password. Access Denied.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030712]/75 backdrop-blur-sm animate-in fade-in duration-200 touch-manipulation"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#0a1326] w-full max-w-md rounded-3xl shadow-2xl border border-[#c8dcf8] dark:border-[#192f59] overflow-hidden text-left flex flex-col my-auto max-h-[96vh] relative isolate"
        onClick={e => e.stopPropagation()}
      >
        <div className="vai-circuit-bg text-white p-5 sm:p-6 text-center relative shrink-0 border-b border-[#142547]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Switch Account Modal"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4 pointer-events-none" />
          </button>
          <div className="w-16 h-16 mx-auto mb-2.5 rounded-full bg-[#030712] p-0.5 vai-logo-halo overflow-hidden shrink-0">
            <img
              src={APP_LOGO_URL}
              alt="Versions AI EduTrack Pro"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          <h3 className="font-bold text-lg">{t(language, 'signInTitle')}</h3>
          <p className="text-xs text-[#7dd3fc] mt-0.5">{t(language, 'signInSubtitle')}</p>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-5 gap-1.5">
            {MODAL_PORTALS.map(portal => {
              const active = selectedPortal === portal.role;
              return (
                <button
                  key={portal.role}
                  type="button"
                  onClick={() => {
                    setSelectedPortal(portal.role);
                    setErrorMessage(null);
                    setSuggestedPortal(null);
                  }}
                  className={`min-h-[46px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-[10px] font-bold cursor-pointer touch-manipulation transition-colors ${
                    active
                      ? 'bg-[#0b5fff] text-white border-[#0b5fff]'
                      : 'bg-[#f4f8ff] dark:bg-[#101e3b] text-[#3d4d6b] dark:text-slate-300 border-[#dbe8fb] dark:border-[#1c3463]'
                  }`}
                >
                  {portal.icon}
                  <span className="truncate max-w-full">{portal.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label
                htmlFor="modal-login-identifier"
                className="font-bold text-[11px] text-[#3d4d6b] dark:text-slate-300 block cursor-pointer"
              >
                {t(language, 'identifierLabel')}
              </label>
              <div className="relative flex items-center">
                <Smartphone className="w-4 h-4 text-[#526380] absolute left-3.5 pointer-events-none" />
                <input
                  id="modal-login-identifier"
                  type="text"
                  inputMode={looksLikePhone ? 'tel' : 'email'}
                  autoComplete="username"
                  autoCapitalize="none"
                  value={identifier}
                  onChange={e => {
                    setIdentifier(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                    if (suggestedPortal) setSuggestedPortal(null);
                  }}
                  placeholder={t(language, 'identifierPlaceholder')}
                  className="w-full h-11 pl-10 pr-4 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] text-sm font-medium text-[#081226] dark:text-white outline-none focus:border-[#0b5fff] touch-manipulation"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-login-password"
                className="font-bold text-[11px] text-[#3d4d6b] dark:text-slate-300 block cursor-pointer"
              >
                {t(language, 'passwordLabel')}
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-[#526380] absolute left-3.5 pointer-events-none z-20" />
                <input
                  id="modal-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={t(language, 'passwordPlaceholder')}
                  className="w-full h-11 pl-10 pr-11 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] text-sm font-medium text-[#081226] dark:text-white outline-none focus:border-[#0b5fff] touch-manipulation"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 w-8 h-8 rounded-lg flex items-center justify-center text-[#526380] dark:text-slate-300 cursor-pointer touch-manipulation z-20"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl space-y-1.5 text-red-700 dark:text-red-300"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-xs font-semibold leading-relaxed">{errorMessage}</span>
                </div>
                {suggestedPortal && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPortal(suggestedPortal);
                      setErrorMessage(null);
                      setSuggestedPortal(null);
                    }}
                    className="text-xs font-extrabold text-[#0b5fff] dark:text-[#38bdf8] hover:underline cursor-pointer"
                  >
                    Switch to {suggestedPortal} Portal →
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 bg-[#edf4ff] dark:bg-[#101e3b] text-[#3d4d6b] dark:text-slate-200 font-bold rounded-xl text-xs cursor-pointer touch-manipulation"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 h-11 bg-gradient-to-r from-[#0b5fff] to-[#06183b] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 touch-manipulation"
              >
                <CheckCircle2 className="w-4 h-4 text-[#7dd3fc] pointer-events-none" />
                <span>{isLoading ? t(language, 'signingIn') : t(language, 'signInButton')}</span>
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-[#dbe8fb] dark:border-[#16274a] flex items-center justify-center gap-1.5 text-[10px] text-[#526380] dark:text-slate-400">
            <Lock className="w-3 h-3 text-[#0b5fff] dark:text-[#38bdf8] pointer-events-none" />
            <span>Authorized School Portals · Principal &amp; Teachers require Admin approval</span>
          </div>
        </div>
      </div>
    </div>
  );
};
