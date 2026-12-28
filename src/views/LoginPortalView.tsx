import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { loginWithServer } from '../utils/auth';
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

export const LoginPortalView: React.FC = () => {
  const { login, institution, showToast, isAuthenticated, setActiveTab } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>('Super Admin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeMeta = PORTAL_OPTIONS.find(p => p.role === selectedPortal) || PORTAL_OPTIONS[0];

  const handlePortalSwitch = (role: UserRole) => {
    setSelectedPortal(role);
    setPassword('');
    setShowPassword(false);
    setErrorMessage(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim()) {
      setErrorMessage('Please enter your registered mobile number or email ID.');
      return;
    }

    if (!password.trim()) {
      setErrorMessage('Please enter your access password.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await loginWithServer(selectedPortal, identifier.trim(), password);
      if (result.ok && result.role && result.identifier) {
        login(result.role, result.identifier, result.token, result.permissions);
        setPassword('');
        showToast(`Welcome! Signed in to ${result.role} portal.`);
      } else {
        setErrorMessage(
          result.error || 'Access denied. Invalid credentials for the selected portal. Contact the system administrator if you need access.'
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
            <div className="border-b border-[#eaedff] pb-3 text-left">
              <h2 className="text-lg sm:text-xl font-bold text-[#131b2e]">Sign In to Your Portal</h2>
              <p className="text-xs text-[#737686] mt-0.5">
                Select your role and enter the credentials provided by your institution.
              </p>
            </div>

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
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={e => {
                      setIdentifier(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder="Enter registered email or mobile number"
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
