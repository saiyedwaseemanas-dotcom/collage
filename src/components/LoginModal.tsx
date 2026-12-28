import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import {
  Key,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Users,
  SlidersHorizontal,
  Building2,
  CheckCircle2,
  X,
  AlertCircle,
  Smartphone,
} from 'lucide-react';

export const LoginModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { userRole, setUserRole, institution, showToast } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>(userRole || 'Super Admin');
  const [identifier, setIdentifier] = useState('+91 9429960782');
  const [password, setPassword] = useState('125116');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePortalSelect = (role: UserRole) => {
    setSelectedPortal(role);
    setPassword('125116');
    setErrorMessage(null);
    if (role === 'Super Admin') setIdentifier('+91 9429960782');
    else if (role === 'Principal') setIdentifier('+91 9876543200');
    else if (role === 'Teacher / Faculty') setIdentifier('+91 9811223344');
    else if (role === 'Parent') setIdentifier('+91 9822334455');
    else setIdentifier('+91 9833445566');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      if (password === '125116' || password.includes('125116')) {
        setUserRole(selectedPortal);
        showToast(`Successfully logged in as ${selectedPortal}!`);
        onClose();
      } else {
        setErrorMessage('Invalid password. Please enter 125116');
        showToast('Authentication failed: Incorrect password', 'error');
      }
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#eaedff] overflow-hidden text-left flex flex-col my-auto max-h-[96vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#002113] text-white p-5 sm:p-6 text-center relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Login Modal"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-14 h-14 mx-auto mb-2 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-inner">
            <ShieldCheck className="w-8 h-8 text-[#bdffdb]" />
          </div>
          <h3 className="font-bold text-lg sm:text-xl">{institution.shortName} Mobile Sign In</h3>
          <p className="text-xs text-white/80 mt-1">Universal Password: <strong>125116</strong></p>
        </div>

        {/* Portal Switcher & Form */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase text-[#737686] block">Select Portal Role</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-[#f2f3ff] p-1.5 rounded-2xl border border-[#dae2fd]">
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

          <form onSubmit={handleLogin} className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <label className="font-bold uppercase text-[10px] text-[#737686]">Mobile Number / ID *</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="Enter mobile number..."
                  className="w-full h-10 pl-9 pr-3 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-bold text-[#131b2e] focus:bg-white outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold uppercase text-[10px] text-[#737686]">Password *</label>
                <span className="text-[10px] font-mono text-[#004ac6] bg-[#dbe1ff] px-1.5 py-0.5 rounded">
                  Password: 125116
                </span>
              </div>
              <div className="relative">
                <Key className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  placeholder="Enter 125116..."
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="w-full h-10 pl-9 pr-3 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-bold text-[#131b2e] focus:bg-white outline-none"
                />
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
                <span>{isLoading ? 'Verifying...' : `Login as ${selectedPortal}`}</span>
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-[#eaedff] text-center">
            <span className="text-[10px] text-[#737686] block">
              Versions AI EduTrack Mobile Security • Password: 125116
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
