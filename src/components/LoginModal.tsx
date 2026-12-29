import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { loginWithServer } from '../utils/auth';
import {
  KeyRound,
  CheckCircle2,
  X,
  AlertCircle,
  Smartphone,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';

export const LoginModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { login, showToast } = useApp();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const isNumericOnly = (val: string) => /^[+\d\s\-()]+$/.test(val.trim());
  const inputModeValue = identifier.trim() && isNumericOnly(identifier) ? 'tel' : 'email';

  const handleLogin = async (e: React.FormEvent) => {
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
        showToast(`Signed in to ${result.role} portal.`);
        setPassword('');
        onClose();
      } else {
        setErrorMessage(
          result.error ||
            'Invalid credentials or unauthorized account. Please contact your institution administrator.'
        );
        showToast('Authentication failed', 'error');
      }
    } catch {
      setErrorMessage('Unable to verify credentials right now. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200 touch-manipulation"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#eaedff] overflow-hidden text-left flex flex-col my-auto max-h-[96vh] relative isolate"
        onClick={e => e.stopPropagation()}
      >
        {/* Header with App Logo */}
        <div className="bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#0b1f3a] text-white p-5 sm:p-6 text-center relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Switch Account Modal"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4 pointer-events-none" />
          </button>
          <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-2.5 rounded-full bg-[#050a14] p-0.5 shadow-[0_0_22px_rgba(56,189,248,0.45)] ring-2 ring-sky-400/70 overflow-hidden shrink-0">
            <img
              src={APP_LOGO_URL}
              alt="Versions AI EduTrack Pro"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          <h3 className="font-bold text-lg sm:text-xl">Switch Account</h3>
          <p className="text-xs text-white/80 mt-0.5">Private Institutional Access</p>
        </div>

        {/* Clean Form without role buttons or demo chips */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <form onSubmit={handleLogin} noValidate autoComplete="on" className="space-y-4 text-xs">
            {/* Mobile / Email */}
            <div className="space-y-1.5">
              <label
                htmlFor="modal-login-identifier"
                className="font-bold uppercase text-[10px] text-[#737686] block cursor-pointer select-none"
              >
                Mobile Number / Email Address
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3.5 pointer-events-none flex items-center justify-center text-[#737686]">
                  <Smartphone className="w-4 h-4" />
                </div>
                <input
                  id="modal-login-identifier"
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
                  placeholder="Enter mobile number or email"
                  className="w-full h-11 pl-10 pr-3 bg-[#f4f6ff] hover:bg-[#edf1ff] focus:bg-white rounded-xl border border-[#dae2fd] focus:border-[#004ac6] text-base sm:text-sm font-medium text-[#131b2e] placeholder:text-[#8a8fa3] focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all cursor-text touch-manipulation"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="modal-login-password"
                className="font-bold uppercase text-[10px] text-[#737686] block cursor-pointer select-none"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3.5 pointer-events-none flex items-center justify-center text-[#737686]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="modal-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter password"
                  className="w-full h-11 pl-10 pr-11 bg-[#f4f6ff] hover:bg-[#edf1ff] focus:bg-white rounded-xl border border-[#dae2fd] focus:border-[#004ac6] text-base sm:text-sm font-medium text-[#131b2e] placeholder:text-[#8a8fa3] focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all cursor-text touch-manipulation"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => setShowPassword(prev => !prev)}
                  className="w-9 h-9 flex items-center justify-center rounded-lg text-[#737686] hover:bg-[#eaedff] absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer touch-manipulation"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 pointer-events-none" />
                  ) : (
                    <Eye className="w-4 h-4 pointer-events-none" />
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-red-700 animate-in fade-in"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 pointer-events-none" />
                <span className="text-xs font-medium leading-relaxed">{errorMessage}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 bg-[#f2f3ff] hover:bg-[#eaedff] text-[#434655] font-bold rounded-xl active:scale-95 transition-colors cursor-pointer touch-manipulation text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 h-11 bg-gradient-to-r from-[#004ac6] to-[#1e3a8a] text-white font-bold rounded-xl shadow-md hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer touch-manipulation text-xs"
              >
                <CheckCircle2 className="w-4 h-4 pointer-events-none text-[#bdffdb]" />
                <span>{isLoading ? 'Verifying...' : 'Sign In'}</span>
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-[#eaedff] flex items-center justify-center gap-1.5 text-[10px] text-[#737686]">
            <Lock className="w-3 h-3 text-[#004ac6] pointer-events-none" />
            <span>Invitation-Only Access • Versions AI EduTrack Pro</span>
          </div>
        </div>
      </div>
    </div>
  );
};
