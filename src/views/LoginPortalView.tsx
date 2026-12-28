import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import {
  ShieldCheck,
  SlidersHorizontal,
  Building2,
  UserCheck,
  Users,
  GraduationCap,
  Key,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export const LoginPortalView: React.FC = () => {
  const { userRole, setUserRole, institution, showToast, setActiveTab } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>('Super Admin');
  const [identifier, setIdentifier] = useState('+91 9429960782');
  const [password, setPassword] = useState('125116');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePortalSwitch = (role: UserRole) => {
    setSelectedPortal(role);
    setPassword('125116');
    setErrorMessage(null);
    if (role === 'Super Admin') setIdentifier('admin@edutrack.edu / +919429960782');
    else if (role === 'Principal') setIdentifier('principal@dpssec4.edu.in / +919876543200');
    else if (role === 'Teacher / Faculty') setIdentifier('teacher.ramesh@edutrack.edu / +919811223344');
    else if (role === 'Parent') setIdentifier('parent.ramesh@edutrack.edu / +919822334455');
    else setIdentifier('student.aarav@edutrack.edu / +919833445566');
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    // Accept password 125116 or any role-specific password universally
    setTimeout(() => {
      setIsLoading(false);
      if (password === '125116' || password.includes('125116')) {
        setUserRole(selectedPortal);
        showToast(`Successfully logged in as ${selectedPortal}! Welcome to ${institution.shortName}`);
        setActiveTab('dashboard');
      } else {
        setErrorMessage('Invalid password. Please enter password: 125116');
        showToast('Authentication failed: incorrect password', 'error');
      }
    }, 500);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-3 sm:p-6 bg-gradient-to-br from-[#f2f3ff] via-[#faf8ff] to-[#e8eeff]">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-[#dae2fd] overflow-hidden grid grid-cols-1 md:grid-cols-12">
        
        {/* Left Banner / Branding Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#004ac6] via-[#1e3a8a] to-[#002113] p-6 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>
          <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-emerald-500/10 blur-2xl pointer-events-none"></div>

          <div className="space-y-4 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-lg border border-white/20">
              <img
                src={institution.logoUrl}
                alt={institution.shortName}
                className="w-12 h-12 rounded-xl object-cover"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#bdffdb] bg-emerald-950/40 px-2 py-0.5 rounded-full inline-block mb-1.5">
                Mobile & Web Secure Portal
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{institution.name}</h1>
              <p className="text-xs text-white/80 mt-1 leading-relaxed">
                {institution.tagline}
              </p>
            </div>
          </div>

          <div className="pt-8 relative z-10 space-y-3">
            <div className="flex items-center gap-2 text-xs text-white/90">
              <Sparkles className="w-4 h-4 text-[#bdffdb] shrink-0" />
              <span>Universal Password Enabled</span>
            </div>
            <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 text-[11px] text-white/90">
              <span className="font-bold block text-white mb-0.5">Quick Login Password:</span>
              🔑 <code className="bg-black/40 px-1.5 py-0.5 rounded text-amber-300 font-mono font-bold text-xs">125116</code> (For Admin, Principal, Teacher & Parents)
            </div>
            <div className="text-[10px] text-white/60">
              Versions AI EduTrack Pro Mobile Security • Optimized for Smartphones & Tablets
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="border-b border-[#eaedff] pb-3">
              <h2 className="text-lg sm:text-xl font-bold text-[#131b2e]">Mobile & Portal Sign In</h2>
              <p className="text-xs text-[#737686]">Select your portal role and sign in with password <strong>125116</strong></p>
            </div>

            {/* Portal Switcher Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => handlePortalSwitch('Super Admin')}
                className={`p-2.5 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                  selectedPortal === 'Super Admin'
                    ? 'bg-[#004ac6] text-white shadow-md ring-2 ring-[#004ac6]/30'
                    : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#eaedff]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Admin</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSwitch('Principal')}
                className={`p-2.5 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                  selectedPortal === 'Principal'
                    ? 'bg-[#1e3a8a] text-white shadow-md ring-2 ring-[#1e3a8a]/30'
                    : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#eaedff]'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Principal</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSwitch('Teacher / Faculty')}
                className={`p-2.5 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                  selectedPortal === 'Teacher / Faculty'
                    ? 'bg-[#007d55] text-white shadow-md ring-2 ring-[#007d55]/30'
                    : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#eaedff]'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Teacher</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSwitch('Parent')}
                className={`p-2.5 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                  selectedPortal === 'Parent'
                    ? 'bg-[#ba1a1a] text-white shadow-md ring-2 ring-[#ba1a1a]/30'
                    : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#eaedff]'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Parent</span>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSwitch('Student')}
                className={`p-2.5 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                  selectedPortal === 'Student'
                    ? 'bg-[#b78103] text-white shadow-md ring-2 ring-[#b78103]/30'
                    : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#eaedff]'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Student</span>
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#131b2e] uppercase tracking-wider block">
                  Mobile Number / Email ID *
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    placeholder="+91 9429960782 or email..."
                    className="w-full h-11 pl-10 pr-4 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-bold text-[#131b2e] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#131b2e] uppercase tracking-wider block">
                    Security Password *
                  </label>
                  <span className="text-[11px] font-mono text-[#004ac6] bg-[#dbe1ff] px-2 py-0.5 rounded font-bold">
                    Password: 125116
                  </span>
                </div>
                <div className="relative">
                  <Key className="w-4 h-4 text-[#737686] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    placeholder="Enter password (125116)..."
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      setErrorMessage(null);
                    }}
                    className="w-full h-11 pl-10 pr-4 bg-[#f2f3ff] rounded-xl border border-[#dae2fd] text-xs font-bold text-[#131b2e] focus:bg-white focus:ring-2 focus:ring-[#004ac6]/20 outline-none transition-all"
                  />
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-700 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span className="text-xs font-medium leading-relaxed">{errorMessage}</span>
                </div>
              )}

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 bg-gradient-to-r from-[#004ac6] via-[#1e3a8a] to-[#002113] text-white rounded-2xl text-xs font-bold shadow-lg hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#bdffdb]" />
                  <span>{isLoading ? 'Verifying...' : `Sign In to ${selectedPortal} Portal`}</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </form>
          </div>

          <div className="pt-6 border-t border-[#eaedff] flex items-center justify-between text-xs text-[#737686]">
            <span>Active Portal: <strong className="text-[#004ac6]">{selectedPortal}</strong></span>
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="font-bold text-[#004ac6] hover:underline"
            >
              Skip to Dashboard &rarr;
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
