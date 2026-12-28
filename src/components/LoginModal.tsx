import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { AuthSetupStatus, fetchAuthSetupStatus, loginWithServer } from '../utils/auth';
import {
  KeyRound,
  UserCheck,
  GraduationCap,
  Users,
  SlidersHorizontal,
  Building2,
  CheckCircle2,
  X,
  AlertCircle,
  Smartphone,
  ShieldAlert,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';

export const LoginModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { userRole, login, institution, showToast } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>(userRole || 'Parent');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [setupStatus, setSetupStatus] = useState<AuthSetupStatus | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    void fetchAuthSetupStatus().then(status => {
      if (mounted && status) setSetupStatus(status);
    });
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePortalSelect = (role: UserRole) => {
    setSelectedPortal(role);
    setPassword('');
    setShowPassword(false);
    setErrorMessage(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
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
        showToast(`Signed in as ${result.role}.`);
        setPassword('');
        onClose();
      } else {
        const setupHint =
          setupStatus?.needsAdminSetup && selectedPortal === 'Super Admin'
            ? ' Sign out to the login screen to set your initial Admin password.'
            : '';
        setErrorMessage((result.error || 'Access denied. Invalid credentials for the selected portal.') + setupHint);
        showToast('Authentication failed', 'error');
      }
    } catch {
      setErrorMessage('Unable to verify credentials right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#eaedff] overflow-hidden text-left flex flex-col my-auto max-h-[96vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header with Uploaded App Logo */}
        <div className="bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] text-white p-5 sm:p-6 text-center relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Login Modal"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-20 h-20 mx-auto mb-2.5 rounded-full bg-[#050a14] p-0.5 shadow-[0_0_22px_rgba(56,189,248,0.45)] ring-2 ring-sky-400/70 overflow-hidden">
            <img
              src={APP_LOGO_URL}
              alt="Versions AI EduTrack Pro"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          <h3 className="font-bold text-lg sm:text-xl">Switch Portal Account</h3>
          <p className="text-xs text-white/80 mt-0.5">Versions AI EduTrack Pro • Secure Sign In</p>
        </div>

        {/* Portal Switcher & Form */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase text-[#737686] block">Select Portal Role</label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 bg-[#f2f3ff] p-1.5 rounded-2xl border border-[#dae2fd]">
              <button
                type="button"
                onClick={() => handlePortalSelect('Super Admin')}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Super Admin' ? 'bg-[#004ac6] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSelect('Principal')}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Principal' ? 'bg-[#1e3a8a] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Principal</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSelect('Teacher / Faculty')}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Teacher / Faculty' ? 'bg-[#007d55] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Teacher</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSelect('Parent')}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Parent' ? 'bg-[#ba1a1a] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Parent</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSelect('Student')}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Student' ? 'bg-[#b78103] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Student</span>
              </button>
            </div>
          </div>

          {selectedPortal === 'Super Admin' && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>Authorized administrators only.</span>
            </div>
          )}

          <form onSubmit={handleLogin} autoComplete="off" className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <label className="font-bold uppercase text-[10px] text-[#737686]">Mobile Number / Email ID</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={e => {
                    setIdentifier(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Email, mobile, or name (optional)"
                  className="w-full h-10 pl-9 pr-3 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold uppercase text-[10px] text-[#737686]">Access Password</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your access password"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="w-full h-10 pl-9 pr-10 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-semibold text-[#131b2e] placeholder:font-normal placeholder:text-[#8a8fa3] focus:bg-white outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(prev => !prev)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#737686] hover:bg-[#eaedff] absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-red-700 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span className="text-[11px] font-medium leading-snug">{errorMessage}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-10 bg-[#f2f3ff] hover:bg-[#eaedff] text-[#434655] font-bold rounded-xl active:scale-95 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 h-10 bg-gradient-to-r from-[#004ac6] to-[#1e3a8a] text-white font-bold rounded-xl shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isLoading ? 'Verifying...' : 'Sign In'}</span>
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-[#eaedff] flex items-center justify-center gap-1.5 text-[10px] text-[#737686]">
            <Lock className="w-3 h-3 text-[#004ac6]" />
            <span>Protected Institutional Access • Versions AI EduTrack Pro</span>
          </div>
        </div>
      </div>
    </div>
  );
};
