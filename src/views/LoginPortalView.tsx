import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import {
  AuthSetupStatus,
  fetchAuthSetupStatus,
  loginWithServer,
  setupFirstAdminWithServer,
} from '../utils/auth';
import {
  Lock,
  SlidersHorizontal,
  Building2,
  UserCheck,
  Users,
  GraduationCap,
  KeyRound,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldAlert,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const PORTAL_OPTIONS: {
  role: UserRole;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  activeClass: string;
  accentText: string;
}[] = [
  {
    role: 'Super Admin',
    label: 'Admin',
    subtitle: 'Authorized administrators only',
    icon: <SlidersHorizontal className="w-4 h-4" />,
    activeClass: 'bg-[#004ac6] text-white shadow-md ring-2 ring-[#004ac6]/30',
    accentText: 'text-[#004ac6]',
  },
  {
    role: 'Principal',
    label: 'Principal',
    subtitle: 'Executive school oversight',
    icon: <Building2 className="w-4 h-4" />,
    activeClass: 'bg-[#1e3a8a] text-white shadow-md ring-2 ring-[#1e3a8a]/30',
    accentText: 'text-[#1e3a8a]',
  },
  {
    role: 'Teacher / Faculty',
    label: 'Teacher',
    subtitle: 'Attendance, marks & syllabus',
    icon: <UserCheck className="w-4 h-4" />,
    activeClass: 'bg-[#007d55] text-white shadow-md ring-2 ring-[#007d55]/30',
    accentText: 'text-[#007d55]',
  },
  {
    role: 'Parent',
    label: 'Parent',
    subtitle: 'Student progress & fees',
    icon: <Users className="w-4 h-4" />,
    activeClass: 'bg-[#ba1a1a] text-white shadow-md ring-2 ring-[#ba1a1a]/30',
    accentText: 'text-[#ba1a1a]',
  },
  {
    role: 'Student',
    label: 'Student',
    subtitle: 'Grades, notices & calendar',
    icon: <GraduationCap className="w-4 h-4" />,
    activeClass: 'bg-[#b78103] text-white shadow-md ring-2 ring-[#b78103]/30',
    accentText: 'text-[#b78103]',
  },
];

const OPTIONAL_PORTAL_ROLES: { role: UserRole; label: string }[] = [
  { role: 'Principal', label: 'Principal Password' },
  { role: 'Teacher / Faculty', label: 'Teacher Password' },
  { role: 'Parent', label: 'Parent Password' },
  { role: 'Student', label: 'Student Password' },
];

export const LoginPortalView: React.FC = () => {
  const { login, institution, showToast, isAuthenticated, setActiveTab } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>('Super Admin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [setupStatus, setSetupStatus] = useState<AuthSetupStatus | null>(null);
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [showOptionalPortals, setShowOptionalPortals] = useState(false);
  const [portalPasswords, setPortalPasswords] = useState<Record<string, string>>({
    Principal: '',
    'Teacher / Faculty': '',
    Parent: '',
    Student: '',
  });

  useEffect(() => {
    let mounted = true;
    void fetchAuthSetupStatus().then(status => {
      if (!mounted || !status) return;
      setSetupStatus(status);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeMeta = PORTAL_OPTIONS.find(p => p.role === selectedPortal) || PORTAL_OPTIONS[0];

  const handlePortalSwitch = (role: UserRole) => {
    setSelectedPortal(role);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setErrorMessage(null);
    if (role !== 'Super Admin') {
      setIsSetupMode(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const effectiveIdentifier = identifier.trim() || 'Super Admin';
    if (password.trim().length < 6) {
      setErrorMessage('Please choose an admin password of at least 6 characters.');
      return;
    }
    if (password.trim() !== confirmPassword.trim()) {
      setErrorMessage('Passwords do not match. Please re-enter carefully.');
      return;
    }

    const filteredOptional: Partial<Record<UserRole, string>> = {};
    OPTIONAL_PORTAL_ROLES.forEach(({ role }) => {
      const val = (portalPasswords[role] || '').trim();
      if (val.length >= 4) {
        filteredOptional[role] = val;
      }
    });

    setIsLoading(true);
    try {
      const result = await setupFirstAdminWithServer({
        identifier: effectiveIdentifier,
        password,
        confirmPassword,
        portalPasswords: filteredOptional,
      });
      if (result.ok && result.role && result.identifier) {
        if (result.setupStatus) setSetupStatus(result.setupStatus);
        login(result.role, result.identifier, result.token, result.permissions);
        setPassword('');
        setConfirmPassword('');
        showToast('Admin password saved! Signed in to Super Admin portal.');
      } else {
        setErrorMessage(result.error || 'Unable to save admin password.');
        showToast('Setup failed', 'error');
      }
    } catch {
      setErrorMessage('Unable to complete password setup right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!password.trim()) {
      setErrorMessage('Please enter your access password.');
      return;
    }

    const effectiveIdentifier = identifier.trim() || selectedPortal;
    setIsLoading(true);
    try {
      const result = await loginWithServer(selectedPortal, effectiveIdentifier, password);
      if (result.ok && result.role && result.identifier) {
        login(result.role, result.identifier, result.token, result.permissions);
        setPassword('');
        showToast(`Welcome! Signed in to ${result.role} portal.`);
      } else {
        const setupHint =
          setupStatus?.needsAdminSetup && selectedPortal === 'Super Admin'
            ? ' Click "First-Time Admin Setup" above to create your login password.'
            : '';
        setErrorMessage(
          (result.error ||
            'Access denied. Invalid credentials for the selected portal. Contact the system administrator if you need access.') +
            setupHint
        );
        showToast('Authentication failed', 'error');
      }
    } catch {
      setErrorMessage('Unable to verify credentials right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6 bg-gradient-to-br from-[#e8eeff] via-[#faf8ff] to-[#dce7ff]">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-[#dae2fd] overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Banner / Frontend App Branding with Uploaded Logo */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] p-6 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

          <div className="space-y-4 relative z-10 flex flex-col items-center md:items-start text-center md:text-left">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#050a14] p-0.5 shadow-[0_0_28px_rgba(56,189,248,0.45)] ring-2 ring-sky-400/70 overflow-hidden">
              <img
                src={APP_LOGO_URL}
                alt="Versions AI EduTrack Pro Logo"
                className="w-full h-full rounded-full object-cover"
              />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#bdffdb] bg-white/10 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                Versions AI EduTrack Pro
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
                {institution.name}
              </h1>
              <p className="text-xs text-white/80 leading-relaxed">
                {institution.tagline}
              </p>
            </div>
          </div>

          <div className="pt-6 md:pt-8 relative z-10 space-y-2.5 hidden sm:block">
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Lock className="w-3.5 h-3.5 text-[#bdffdb] shrink-0" />
                <span>Private Access Control</span>
              </div>
              <p className="text-[11px] text-white/80 leading-relaxed">
                This portal is protected. Administrative controls are restricted exclusively to authorized personnel.
              </p>
            </div>
            <p className="text-[10px] text-white/60">
              Versions AI EduTrack Pro • Role-Based Secure Access
            </p>
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div className="md:col-span-7 p-5 sm:p-8 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="border-b border-[#eaedff] pb-3 text-left flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#131b2e]">
                  {isSetupMode ? 'Create Your Login Password' : 'Sign In to Your Portal'}
                </h2>
                <p className="text-xs text-[#737686] mt-0.5">
                  {isSetupMode
                    ? 'First-time setup: choose your Admin login password to unlock and manage all portals.'
                    : 'Select your role and enter the credentials provided by your institution.'}
                </p>
              </div>
              {setupStatus?.needsAdminSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSetupMode(prev => !prev);
                    setErrorMessage(null);
                    setPassword('');
                    setConfirmPassword('');
                  }}
                  className="shrink-0 text-[11px] font-bold text-[#004ac6] hover:underline bg-[#eef2ff] px-2.5 py-1.5 rounded-lg"
                >
                  {isSetupMode ? 'Existing Password?' : 'First-Time Setup'}
                </button>
              )}
            </div>

            {isSetupMode && setupStatus?.needsAdminSetup ? (
              <form onSubmit={handleSetupSubmit} autoComplete="off" className="space-y-3.5">
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#eef2ff] border border-[#c4d1ff] text-[#131b2e] text-xs">
                  <Sparkles className="w-4 h-4 text-[#004ac6] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Set your personal <strong>Super Admin</strong> password below to sign in right away. You can also set or change passwords for Principal, Teacher, Parent, and Student in Settings anytime.
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-[#131b2e] uppercase tracking-wider block">
                    Admin Mobile Number / Email ID
                  </label>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={e => {
                        setIdentifier(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="e.g. admin@school.edu or 9876543210 (optional)"
                      className="w-full h-11 pl-10 pr-4 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#131b2e] uppercase tracking-wider block">
                      Create Password (Min 6)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={e => {
                          setPassword(e.target.value);
                          setErrorMessage(null);
                        }}
                        placeholder="Choose password"
                        className="w-full h-11 pl-10 pr-10 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(prev => !prev)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#737686] hover:bg-[#eaedff] absolute right-1.5 top-1/2 -translate-y-1/2"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#131b2e] uppercase tracking-wider block">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={e => {
                          setConfirmPassword(e.target.value);
                          setErrorMessage(null);
                        }}
                        placeholder="Repeat password"
                        className="w-full h-11 pl-10 pr-4 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowOptionalPortals(prev => !prev)}
                    className="text-[11px] font-bold text-[#004ac6] hover:underline"
                  >
                    {showOptionalPortals
                      ? 'Hide optional Principal / Teacher / Parent / Student passwords'
                      : '+ Also set Principal / Teacher / Parent / Student passwords (optional)'}
                  </button>

                  {showOptionalPortals && (
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-2xl bg-[#f8f9ff] border border-[#eaedff]">
                      {OPTIONAL_PORTAL_ROLES.map(item => (
                        <div key={item.role} className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-[#737686] block">
                            {item.label}
                          </label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={portalPasswords[item.role] ?? ''}
                            onChange={e =>
                              setPortalPasswords(prev => ({
                                ...prev,
                                [item.role]: e.target.value,
                              }))
                            }
                            placeholder="Optional (min 4 chars)"
                            className="w-full h-9 px-3 bg-white rounded-xl border border-[#dae2fd] text-xs font-medium text-[#131b2e] outline-none focus:ring-2 focus:ring-[#004ac6]/20"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {errorMessage && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-700 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span className="text-xs font-medium leading-relaxed">{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] text-white rounded-2xl text-xs font-bold shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#bdffdb]" />
                  <span>{isLoading ? 'Saving Password...' : 'Save Password & Sign In as Admin'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <>
                {/* Portal Role Tabs */}
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2">
                  {PORTAL_OPTIONS.map(option => {
                    const isSelected = selectedPortal === option.role;
                    return (
                      <button
                        key={option.role}
                        type="button"
                        onClick={() => handlePortalSwitch(option.role)}
                        className={`p-2.5 rounded-2xl text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                          isSelected
                            ? option.activeClass
                            : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#eaedff]'
                        }`}
                      >
                        {option.icon}
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Admin Restricted Notice */}
                {selectedPortal === 'Super Admin' ? (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span className="leading-snug">
                      <strong>Admin Access Restricted:</strong> Only selected authorized administrators may sign in to this portal.
                    </span>
                  </div>
                ) : (
                  <div className="text-[11px] text-[#5f6377] font-medium px-1">
                    {activeMeta.label} Portal — {activeMeta.subtitle}
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} autoComplete="off" className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#131b2e] uppercase tracking-wider block">
                      Mobile Number / Email ID
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={e => {
                          setIdentifier(e.target.value);
                          setErrorMessage(null);
                        }}
                        placeholder="Email, mobile number, or name (optional)"
                        className="w-full h-11 pl-10 pr-4 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#131b2e] uppercase tracking-wider block">
                      Access Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={e => {
                          setPassword(e.target.value);
                          setErrorMessage(null);
                        }}
                        placeholder="Enter your access password"
                        className="w-full h-11 pl-10 pr-11 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(prev => !prev)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#737686] hover:bg-[#eaedff] hover:text-[#131b2e] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-700 animate-in fade-in">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <span className="text-xs font-medium leading-relaxed">{errorMessage}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] text-white rounded-2xl text-xs font-bold shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#bdffdb]" />
                    <span>{isLoading ? 'Verifying Access...' : `Sign In as ${activeMeta.label}`}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </div>

          <div className="pt-5 mt-5 border-t border-[#eaedff] flex items-center justify-between gap-2 text-[11px] text-[#737686]">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#004ac6]" />
              <span>Protected Institutional Access</span>
            </span>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="font-bold text-[#004ac6] hover:underline"
              >
                Back to Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
