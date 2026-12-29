import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { loginWithServer } from '../utils/auth';
import {
  Lock,
  KeyRound,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

export const LoginPortalView: React.FC = () => {
  const { login, institution, showToast, isAuthenticated, setActiveTab } = useApp();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Dynamically detect if identifier looks like a phone number to provide the best mobile keypad
  const isNumericOnly = (val: string) => /^[+\d\s\-()]+$/.test(val.trim());
  const inputModeValue = identifier.trim() && isNumericOnly(identifier) ? 'tel' : 'email';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setErrorMessage('Please enter your authorized mobile number or email address.');
      return;
    }

    if (!password.trim()) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await loginWithServer(cleanIdentifier, password);
      if (result.ok && result.role && result.identifier) {
        login(result.role, result.identifier, result.token, result.permissions);
        setPassword('');
        showToast(`Welcome! Signed in to ${result.role} portal.`);
      } else {
        setErrorMessage(
          result.error ||
            'Invalid credentials or unauthorized account. Please contact your institution administrator.'
        );
        showToast('Authentication failed', 'error');
      }
    } catch {
      setErrorMessage('Unable to verify credentials right now. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6 bg-gradient-to-br from-[#e8eeff] via-[#faf8ff] to-[#dce7ff]">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-[#dae2fd] overflow-hidden grid grid-cols-1 md:grid-cols-12 relative isolate">
        {/* Left Branding Panel (Top on mobile, side on desktop) */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] p-6 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

          <div className="space-y-4 relative z-10 flex flex-col items-center md:items-start text-center md:text-left">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#050a14] p-0.5 shadow-[0_0_28px_rgba(56,189,248,0.45)] ring-2 ring-sky-400/70 overflow-hidden shrink-0">
              <img
                src={institution.logoUrl || APP_LOGO_URL}
                alt="Versions AI EduTrack Pro Logo"
                className="w-full h-full rounded-full object-cover"
              />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#bdffdb] bg-white/10 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3 h-3 pointer-events-none" />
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
                <Lock className="w-3.5 h-3.5 text-[#bdffdb] shrink-0 pointer-events-none" />
                <span>Private Access Control</span>
              </div>
              <p className="text-[11px] text-white/80 leading-relaxed">
                Invitation-only institution system. Login credentials are provided exclusively by the school administrator.
              </p>
            </div>
            <p className="text-[10px] text-white/60">
              Versions AI EduTrack Pro • Secure Role-Based Access
            </p>
          </div>
        </div>

        {/* Right Form Panel: Pure Clean Login Form */}
        <div className="md:col-span-7 p-5 sm:p-8 sm:py-10 flex flex-col justify-between relative z-10 bg-white">
          <div className="space-y-6">
            <div className="border-b border-[#eaedff] pb-4 text-left">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#004ac6] bg-[#eef2ff] px-2.5 py-1 rounded-full inline-block mb-2">
                Private Portal Access
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#131b2e] tracking-tight">
                Sign In to Your Portal
              </h2>
              <p className="text-xs text-[#737686] mt-1 leading-relaxed">
                Enter your authorized mobile number or email address and password provided by your institution.
              </p>
            </div>

            <form
              onSubmit={handleLoginSubmit}
              noValidate
              autoComplete="on"
              className="space-y-5 text-left"
            >
              {/* Field 1: Mobile Number or Email Address */}
              <div className="space-y-1.5">
                <label
                  htmlFor="login-identifier"
                  className="text-xs font-bold text-[#131b2e] uppercase tracking-wider block cursor-pointer select-none"
                >
                  Mobile Number / Email Address
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-3.5 pointer-events-none flex items-center justify-center text-[#737686]">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    inputMode={inputModeValue}
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={identifier}
                    onChange={e => {
                      setIdentifier(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter mobile number or email address"
                    className="w-full h-12 pl-11 pr-4 bg-[#f4f6ff] hover:bg-[#edf1ff] focus:bg-white rounded-xl border border-[#dae2fd] focus:border-[#004ac6] text-base sm:text-sm font-medium text-[#131b2e] placeholder:text-[#8a8fa3] focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all duration-150 cursor-text touch-manipulation"
                  />
                </div>
              </div>

              {/* Field 2: Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="text-xs font-bold text-[#131b2e] uppercase tracking-wider block cursor-pointer select-none"
                >
                  Password
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-3.5 pointer-events-none flex items-center justify-center text-[#737686]">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter your password"
                    className="w-full h-12 pl-11 pr-12 bg-[#f4f6ff] hover:bg-[#edf1ff] focus:bg-white rounded-xl border border-[#dae2fd] focus:border-[#004ac6] text-base sm:text-sm font-medium text-[#131b2e] placeholder:text-[#8a8fa3] focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all duration-150 cursor-text touch-manipulation"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => setShowPassword(prev => !prev)}
                    className="w-10 h-10 flex items-center justify-center rounded-lg text-[#737686] hover:bg-[#eaedff] hover:text-[#131b2e] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer touch-manipulation"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 pointer-events-none" />
                    ) : (
                      <Eye className="w-4 h-4 pointer-events-none" />
                    )}
                  </button>
                </div>
              </div>

              {/* Error Alert */}
              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-700 animate-in fade-in"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 pointer-events-none" />
                  <span className="text-xs font-medium leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {/* Field 3: Login Button (Sign In) */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] text-white rounded-xl sm:rounded-2xl text-sm font-bold shadow-md hover:shadow-lg hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer touch-manipulation"
              >
                <CheckCircle2 className="w-4 h-4 text-[#bdffdb] pointer-events-none" />
                <span>{isLoading ? 'Verifying Access...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4 pointer-events-none" />
              </button>
            </form>
          </div>

          {/* Privacy & Invitation-Only Notice Footer */}
          <div className="pt-6 mt-6 border-t border-[#eaedff] flex items-center justify-between gap-2 text-[11px] text-[#737686]">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#004ac6] pointer-events-none" />
              <span>Private Access • Invitation Only</span>
            </span>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="font-bold text-[#004ac6] hover:underline cursor-pointer"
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
