import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import {
  Lock,
  Mail,
  Key,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Users,
  SlidersHorizontal,
  ArrowRight,
  Sparkles,
  Building2,
  CheckCircle2,
  X,
} from 'lucide-react';

export const LoginModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { userRole, setUserRole, institution, showToast } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>(userRole || 'Super Admin');
  const [email, setEmail] = useState('admin@edutrack.edu');
  const [password, setPassword] = useState('••••••••');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    setTimeout(() => {
      setUserRole(selectedPortal);
      setIsLoading(false);
      showToast(`Logged in successfully as ${selectedPortal}! Welcome to ${institution.shortName}`);
      onClose();
    }, 600);
  };

  const setDemoCredentials = (role: UserRole) => {
    setSelectedPortal(role);
    if (role === 'Super Admin') {
      setEmail('admin@edutrack.edu');
    } else if (role === 'Teacher / Faculty') {
      setEmail('teacher.ramesh@edutrack.edu');
    } else if (role === 'Parent') {
      setEmail('parent.ramesh@edutrack.edu');
    } else {
      setEmail('student.aarav@edutrack.edu');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#eaedff] overflow-hidden text-left flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#002113] text-white p-5 sm:p-6 text-center relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-14 h-14 mx-auto mb-2 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-inner">
            <ShieldCheck className="w-8 h-8 text-[#bdffdb]" />
          </div>
          <h3 className="font-bold text-lg sm:text-xl">{institution.shortName} Login Portal</h3>
          <p className="text-xs text-white/80 mt-1">Secure Role-Based Authentication for Admin, Principal, Teachers & Parents</p>
        </div>

        {/* Portal Switcher Tabs */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase text-[#737686] block">Select User Login Portal</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#f2f3ff] p-1 rounded-2xl border border-[#dae2fd]">
              <button
                type="button"
                onClick={() => setDemoCredentials('Super Admin')}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Super Admin' ? 'bg-[#004ac6] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoCredentials('Teacher / Faculty')}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Teacher / Faculty' ? 'bg-[#007d55] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Teacher</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoCredentials('Parent')}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                  selectedPortal === 'Parent' ? 'bg-[#ba1a1a] text-white shadow-xs' : 'text-[#434655] hover:bg-white/60'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Parent</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoCredentials('Student')}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all ${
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
              <label className="font-bold uppercase text-[10px] text-[#737686]">Institutional Email / ID *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-bold text-[#131b2e] focus:bg-white outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold uppercase text-[10px] text-[#737686]">Security Password *</label>
              <div className="relative">
                <Key className="w-4 h-4 text-[#737686] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-bold text-[#131b2e] focus:bg-white outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-10 bg-[#f2f3ff] hover:bg-[#eaedff] text-[#434655] font-bold rounded-xl active:scale-95"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 h-10 bg-gradient-to-r from-[#004ac6] to-[#1e3a8a] text-white font-bold rounded-xl shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isLoading ? 'Authenticating...' : `Login as ${selectedPortal}`}</span>
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-[#eaedff] text-center">
            <span className="text-[10px] text-[#737686] block">
              Protected by EduTrack Security Enterprise SSL • DPS Sector 4 Roster
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
