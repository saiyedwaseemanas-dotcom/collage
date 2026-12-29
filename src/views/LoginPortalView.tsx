import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { loginWithServer, requestPortalAccess } from '../utils/auth';
import { t } from '../utils/i18n';
import {
  Lock,
  Smartphone,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Languages,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
  Building2,
  UserCheck,
  Users,
  GraduationCap,
  Clock,
  CheckCircle2,
  UserPlus,
  Mail,
  BookOpen,
  Phone,
  MessageCircle,
  Code2,
} from 'lucide-react';

interface PortalDefinition {
  role: UserRole;
  shortLabelEn: string;
  shortLabelHi: string;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  requiresAdminApproval: boolean;
  icon: React.ReactNode;
}

const PORTALS: PortalDefinition[] = [
  {
    role: 'Super Admin',
    shortLabelEn: 'Admin',
    shortLabelHi: 'एडमिन',
    titleEn: 'Admin Portal',
    titleHi: 'एडमिन पोर्टल',
    subtitleEn: 'Authorized administrators only. Approve staff requests and manage institutional access.',
    subtitleHi: 'केवल अधिकृत एडमिन के लिए। शिक्षक और प्रधानाचार्य के एक्सेस अनुरोध स्वीकृत करें।',
    requiresAdminApproval: false,
    icon: <SlidersHorizontal className="w-4 h-4 pointer-events-none" />,
  },
  {
    role: 'Principal',
    shortLabelEn: 'Principal',
    shortLabelHi: 'प्रधानाचार्य',
    titleEn: 'Principal Portal',
    titleHi: 'प्रधानाचार्य पोर्टल',
    subtitleEn: 'Institutional oversight portal. Super Admin approval is required before sign-in.',
    subtitleHi: 'प्रधानाचार्य पोर्टल। लॉगिन के लिए एडमिन की स्वीकृति आवश्यक है।',
    requiresAdminApproval: true,
    icon: <Building2 className="w-4 h-4 pointer-events-none" />,
  },
  {
    role: 'Teacher / Faculty',
    shortLabelEn: 'Teachers',
    shortLabelHi: 'शिक्षक',
    titleEn: 'Teachers Portal',
    titleHi: 'शिक्षक पोर्टल',
    subtitleEn: 'Attendance, marks & syllabus management. Super Admin approval and class assignment required.',
    subtitleHi: 'उपस्थिति, अंक और पाठ्यक्रम पोर्टल। लॉगिन के लिए एडमिन की स्वीकृति आवश्यक है।',
    requiresAdminApproval: true,
    icon: <UserCheck className="w-4 h-4 pointer-events-none" />,
  },
  {
    role: 'Parent',
    shortLabelEn: 'Parents',
    shortLabelHi: 'अभिभावक',
    titleEn: 'Parents Portal',
    titleHi: 'अभिभावक पोर्टल',
    subtitleEn: 'Read-only student attendance, report card, fees & notice updates for authorized parents.',
    subtitleHi: 'छात्र उपस्थिति, रिपोर्ट कार्ड, फीस और सूचनाओं के लिए केवल देखने योग्य पोर्टल।',
    requiresAdminApproval: false,
    icon: <Users className="w-4 h-4 pointer-events-none" />,
  },
  {
    role: 'Student',
    shortLabelEn: 'Students',
    shortLabelHi: 'छात्र',
    titleEn: 'Students Portal',
    titleHi: 'छात्र पोर्टल',
    subtitleEn: 'Read-only personal attendance, exam marks, homework & timetable access.',
    subtitleHi: 'व्यक्तिगत उपस्थिति, परीक्षा परिणाम, होमवर्क और टाइमटेबल देखने के लिए पोर्टल।',
    requiresAdminApproval: false,
    icon: <GraduationCap className="w-4 h-4 pointer-events-none" />,
  },
];

export const LoginPortalView: React.FC = () => {
  const {
    institution,
    login,
    showToast,
    isAuthenticated,
    setActiveTab,
    language,
    toggleLanguage,
    authGateError,
    setAuthGateErrorCode,
    clearAuthGateError,
  } = useApp();

  const [selectedPortal, setSelectedPortal] = useState<UserRole>('Super Admin');
  const [formMode, setFormMode] = useState<'login' | 'request'>('login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Request access state (Principal / Teachers only)
  const [reqName, setReqName] = useState('');
  const [reqMobile, setReqMobile] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqDetail, setReqDetail] = useState('');
  const [reqPassword, setReqPassword] = useState('');
  const [showReqPassword, setShowReqPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [suggestedPortal, setSuggestedPortal] = useState<UserRole | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [requestSuccessMsg, setRequestSuccessMsg] = useState<string | null>(null);

  const activePortalMeta = PORTALS.find(p => p.role === selectedPortal) || PORTALS[0];
  const canRequestAccess =
    selectedPortal === 'Principal' || selectedPortal === 'Teacher / Faculty';

  const handlePortalSelect = (role: UserRole) => {
    setSelectedPortal(role);
    setErrorMessage(null);
    setSuggestedPortal(null);
    setPendingNotice(null);
    setRequestSuccessMsg(null);
    clearAuthGateError();
    if (role !== 'Principal' && role !== 'Teacher / Faculty') {
      setFormMode('login');
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuggestedPortal(null);
    setPendingNotice(null);
    clearAuthGateError();

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया अपना पंजीकृत मोबाइल नंबर या ईमेल दर्ज करें।'
          : 'Please enter your registered mobile number or email address.'
      );
      return;
    }

    if (!password.trim()) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया अपना पासवर्ड दर्ज करें।'
          : 'Please enter your password.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const result = await loginWithServer(cleanId, password, selectedPortal);
      if (result.ok && result.token && result.role) {
        login(
          result.role,
          result.identifier || cleanId,
          result.token,
          result.permissions,
          result.user
        );
        showToast(language === 'hi' ? 'सफलतापूर्वक लॉगिन हुआ!' : 'Signed in successfully!');
      } else if (result.code === 'UNREGISTERED' || result.code === 'DEACTIVATED') {
        setAuthGateErrorCode(result.code === 'DEACTIVATED' ? 'deactivated' : 'unregistered');
        setErrorMessage(t(language, 'notRegisteredHi'));
      } else if (result.code === 'PORTAL_MISMATCH') {
        setSuggestedPortal(result.expectedRole || null);
        setErrorMessage(
          result.error ||
            `This account belongs to the ${result.expectedRole || 'assigned'} portal.`
        );
      } else if (result.code === 'PENDING_APPROVAL' || result.code === 'APPROVAL_REJECTED') {
        setPendingNotice(
          result.error ||
            (language === 'hi'
              ? t('hi', 'pendingApprovalBanner')
              : t('en', 'pendingApprovalBanner'))
        );
      } else {
        setErrorMessage(result.error || 'Incorrect Password. Access Denied.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRequestAccess) return;
    setErrorMessage(null);
    setRequestSuccessMsg(null);

    if (reqName.trim().length < 2) {
      setErrorMessage(
        language === 'hi' ? 'कृपया अपना पूरा नाम दर्ज करें।' : 'Please enter your full name.'
      );
      return;
    }
    if (!reqMobile.trim() && !reqEmail.trim()) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया मोबाइल नंबर या ईमेल पता दर्ज करें।'
          : 'Please enter a mobile number or email address.'
      );
      return;
    }
    if (reqPassword.trim().length < 6) {
      setErrorMessage(
        language === 'hi'
          ? 'कम से कम 6 अक्षरों का पासवर्ड चुनें।'
          : 'Please choose a password of at least 6 characters.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const res = await requestPortalAccess({
        name: reqName.trim(),
        mobile: reqMobile.trim() || undefined,
        email: reqEmail.trim() || undefined,
        role: selectedPortal as 'Principal' | 'Teacher / Faculty',
        password: reqPassword,
        subject: selectedPortal === 'Teacher / Faculty' ? reqDetail.trim() || undefined : undefined,
        designation: selectedPortal === 'Principal' ? reqDetail.trim() || 'Principal' : undefined,
      });
      if (res.ok) {
        setRequestSuccessMsg(t(language, 'pendingApprovalBanner'));
        setReqName('');
        setReqMobile('');
        setReqEmail('');
        setReqDetail('');
        setReqPassword('');
        showToast(
          language === 'hi'
            ? 'एक्सेस अनुरोध एडमिन को भेजा गया!'
            : 'Access request submitted for Admin approval!'
        );
      } else {
        setErrorMessage(res.error || 'Could not submit portal access request.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const showNotRegisteredBanner =
    authGateError === 'unregistered' || authGateError === 'deactivated';

  const trimmedId = identifier.trim();
  const looksLikePhone = /^\+?[0-9\s\-()]{4,}$/.test(trimmedId);

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6 bg-[#edf4ff] dark:bg-[#030712] bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(11,95,255,0.14),transparent_45%)]">
      <div className="w-full max-w-5xl bg-white dark:bg-[#0a1326] rounded-3xl shadow-2xl border border-[#c8dcf8] dark:border-[#192f59] overflow-hidden grid grid-cols-1 md:grid-cols-12 relative isolate">
        {/* Left Branding Panel — Versions AI Obsidian & Circuit Aesthetics */}
        <div className="md:col-span-5 vai-circuit-bg p-6 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
            viewBox="0 0 400 500"
            fill="none"
          >
            <path d="M0 90 H95 L135 130 H255" stroke="#38bdf8" strokeWidth="1.2" />
            <circle cx="255" cy="130" r="3" fill="#38bdf8" />
            <path d="M400 185 H295 L255 225 H185" stroke="#0b5fff" strokeWidth="1.2" />
            <circle cx="185" cy="225" r="3" fill="#38bdf8" />
            <path d="M0 370 H110 L150 330 H290" stroke="#38bdf8" strokeWidth="1.2" />
            <circle cx="290" cy="330" r="3" fill="#7dd3fc" />
            <path d="M35 450 H210 L250 410 H400" stroke="#0b5fff" strokeWidth="1.2" />
          </svg>

          <div className="space-y-4 relative z-10 flex flex-col items-center md:items-start text-center md:text-left">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#030712] p-0.5 vai-logo-halo overflow-hidden shrink-0">
              <img
                src={institution.logoUrl || APP_LOGO_URL}
                alt="Versions AI EduTrack Pro Logo"
                className="w-full h-full rounded-full object-cover"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-[#7dd3fc] uppercase">
                Versions AI EduTrack Pro
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight text-white">
                {institution.name}
              </h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                {institution.tagline}
              </p>
            </div>
          </div>

          <div className="pt-6 md:pt-8 relative z-10 space-y-3 hidden md:block">
            <div className="p-3.5 rounded-2xl bg-[#0b1833]/85 border border-[#1d3a70] space-y-1.5 text-left">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-[#38bdf8] shrink-0 pointer-events-none" />
                <span>Private Role-Based Access</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {t(language, 'privateAccessBanner')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#071226]/90 border border-[#1d3a70] space-y-2 text-left">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Code2 className="w-4 h-4 text-[#38bdf8] shrink-0 pointer-events-none" />
                <span>Versions AI (Saiyed Anas)</span>
              </div>
              <p className="text-[11px] text-[#7dd3fc] font-semibold leading-snug">
                Developer, App Designer &amp; Engineer
              </p>
              <p className="text-[11px] font-mono font-bold text-slate-200 tabular-nums">
                +91 94299 60782
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <a
                  href="tel:+919429960782"
                  className="flex-1 h-9 px-2.5 rounded-xl bg-[#0b5fff] hover:bg-[#0948c4] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
                >
                  <Phone className="w-3.5 h-3.5 pointer-events-none" />
                  <span>Call</span>
                </a>
                <a
                  href="https://wa.me/919429960782"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-9 px-2.5 rounded-xl bg-[#007d55] hover:bg-[#006644] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
                >
                  <MessageCircle className="w-3.5 h-3.5 pointer-events-none" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 font-medium">
              Admin · Principal · Teachers · Parents · Students
            </p>
          </div>
        </div>

        {/* Right Form Panel — 5 Role Login Portals & Principal/Teacher Access Request */}
        <div className="md:col-span-7 p-5 sm:p-8 flex flex-col justify-between relative z-10 bg-white dark:bg-[#0a1326]">
          <div className="space-y-4">
            {/* Header + Bilingual Toggle */}
            <div className="border-b border-[#dbe8fb] dark:border-[#16274a] pb-4 flex items-start justify-between gap-3 text-left">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#081226] dark:text-white tracking-tight">
                  {t(language, 'signInTitle')}
                </h2>
                <p className="text-xs text-[#526380] dark:text-slate-400 mt-1 leading-relaxed">
                  {t(language, 'signInSubtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleLanguage}
                className="h-9 px-3 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#dbe8fb] dark:hover:bg-[#15284f] border border-[#c8dcf8] dark:border-[#192f59] text-xs font-bold text-[#0b5fff] dark:text-[#38bdf8] flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
              >
                <Languages className="w-3.5 h-3.5 pointer-events-none" />
                <span>{t(language, 'langToggle')}</span>
              </button>
            </div>

            {/* 5 Distinct Role Portals Selector */}
            <div className="space-y-2 text-left">
              <div
                role="tablist"
                aria-label="Select login portal"
                className="grid grid-cols-3 sm:grid-cols-5 gap-2"
              >
                {PORTALS.map(portal => {
                  const isActive = selectedPortal === portal.role;
                  return (
                    <button
                      key={portal.role}
                      role="tab"
                      aria-selected={isActive}
                      type="button"
                      onClick={() => handlePortalSelect(portal.role)}
                      className={`min-h-[56px] px-2 py-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer touch-manipulation ${
                        isActive
                          ? 'bg-gradient-to-b from-[#0b5fff] to-[#0844ba] text-white border-[#0b5fff] shadow-[0_6px_18px_rgba(11,95,255,0.28)]'
                          : 'bg-[#f4f8ff] dark:bg-[#101e3b] hover:bg-[#e6f0ff] dark:hover:bg-[#162950] text-[#3d4d6b] dark:text-slate-200 border-[#dbe8fb] dark:border-[#1c3463]'
                      }`}
                    >
                      <span className={isActive ? 'text-white' : 'text-[#0b5fff] dark:text-[#38bdf8]'}>
                        {portal.icon}
                      </span>
                      <span className="truncate max-w-full">
                        {language === 'hi' ? portal.shortLabelHi : portal.shortLabelEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Portal Context Notice */}
              <div className="p-3 rounded-xl bg-[#f4f8ff] dark:bg-[#0d1933] border border-[#dbe8fb] dark:border-[#192f59] flex items-start gap-2.5">
                <div className="mt-0.5 text-[#0b5fff] dark:text-[#38bdf8] shrink-0">
                  {activePortalMeta.icon}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-[#081226] dark:text-white">
                      {language === 'hi' ? activePortalMeta.titleHi : activePortalMeta.titleEn}
                    </span>
                    {activePortalMeta.requiresAdminApproval && (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/50 px-1.5 py-0.5 rounded">
                        Admin Approval Required
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#526380] dark:text-slate-400 leading-relaxed">
                    {language === 'hi' ? activePortalMeta.subtitleHi : activePortalMeta.subtitleEn}
                  </p>
                </div>
              </div>
            </div>

            {/* Sign In vs Request Access Toggle for Principal & Teachers Portals */}
            {canRequestAccess && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#eef5ff] dark:bg-[#101e3b] border border-[#dbe8fb] dark:border-[#1c3463]">
                <button
                  type="button"
                  onClick={() => {
                    setFormMode('login');
                    setErrorMessage(null);
                    setRequestSuccessMsg(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation transition-colors ${
                    formMode === 'login'
                      ? 'bg-white dark:bg-[#0a1326] text-[#081226] dark:text-white shadow-xs'
                      : 'text-[#526380] dark:text-slate-300'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 pointer-events-none" />
                  <span>{t(language, 'signInTab')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormMode('request');
                    setErrorMessage(null);
                    setPendingNotice(null);
                    clearAuthGateError();
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation transition-colors ${
                    formMode === 'request'
                      ? 'bg-white dark:bg-[#0a1326] text-[#0b5fff] dark:text-[#38bdf8] shadow-xs'
                      : 'text-[#526380] dark:text-slate-300'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 pointer-events-none" />
                  <span>{t(language, 'requestAccessTab')}</span>
                </button>
              </div>
            )}

            {/* Status / Error Alerts */}
            {showNotRegisteredBanner && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/45 border border-red-300 dark:border-red-700/70 space-y-2 text-left"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-red-800 dark:text-red-200 leading-snug">
                      {t(language, 'notRegisteredHi')}
                    </p>
                    <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">
                      {t(language, 'notRegisteredEn')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearAuthGateError();
                    setErrorMessage(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300 hover:underline cursor-pointer touch-manipulation"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t(language, 'changeNumber')}</span>
                </button>
              </div>
            )}

            {pendingNotice && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 flex items-start gap-2.5 text-left"
              >
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                    Admin Approval Required
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                    {pendingNotice}
                  </p>
                </div>
              </div>
            )}

            {requestSuccessMsg && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 flex items-start gap-2.5 text-left"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                    Request Sent to Super Admin
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {requestSuccessMsg}
                  </p>
                </div>
              </div>
            )}

            {/* SIGN IN FORM */}
            {formMode === 'login' && (
              <form onSubmit={handleSignInSubmit} noValidate className="space-y-3.5 text-left relative z-10">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-identifier"
                    className="text-xs font-bold text-[#081226] dark:text-slate-200 tracking-wide block cursor-pointer"
                  >
                    {t(language, 'identifierLabel')}
                  </label>
                  <div className="relative flex items-center">
                    <div className="absolute left-3.5 pointer-events-none text-[#526380] dark:text-slate-400 z-20">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <input
                      id="login-identifier"
                      name="identifier"
                      type="text"
                      inputMode={looksLikePhone ? 'tel' : 'email'}
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={identifier}
                      onChange={e => {
                        setIdentifier(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                        if (suggestedPortal) setSuggestedPortal(null);
                        if (pendingNotice) setPendingNotice(null);
                        if (authGateError) clearAuthGateError();
                      }}
                      placeholder={t(language, 'identifierPlaceholder')}
                      className="w-full h-12 pl-10 pr-4 bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#e4efff] dark:hover:bg-[#15284f] focus:bg-white dark:focus:bg-[#0d1933] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] dark:focus:border-[#38bdf8] text-base sm:text-sm font-semibold text-[#081226] dark:text-white placeholder:text-[#6f82a3] focus:ring-2 focus:ring-[#0b5fff]/25 outline-none transition-all touch-manipulation relative z-10"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-bold text-[#081226] dark:text-slate-200 tracking-wide block cursor-pointer"
                  >
                    {t(language, 'passwordLabel')}
                  </label>
                  <div className="relative flex items-center">
                    <div className="absolute left-3.5 pointer-events-none text-[#526380] dark:text-slate-400 z-20">
                      <Lock className="w-4 h-4" />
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
                        if (pendingNotice) setPendingNotice(null);
                      }}
                      placeholder={t(language, 'passwordPlaceholder')}
                      className="w-full h-12 pl-10 pr-12 bg-[#eef5ff] dark:bg-[#101e3b] hover:bg-[#e4efff] dark:hover:bg-[#15284f] focus:bg-white dark:focus:bg-[#0d1933] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] dark:focus:border-[#38bdf8] text-base sm:text-sm font-semibold text-[#081226] dark:text-white placeholder:text-[#6f82a3] focus:ring-2 focus:ring-[#0b5fff]/25 outline-none transition-all touch-manipulation relative z-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 w-10 h-10 rounded-lg flex items-center justify-center text-[#526380] dark:text-slate-300 hover:bg-[#dbe8fb]/70 dark:hover:bg-[#192f59] cursor-pointer touch-manipulation z-20"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {errorMessage && !showNotRegisteredBanner && (
                  <div
                    role="alert"
                    className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl space-y-2 text-red-700 dark:text-red-300"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                      <span className="text-xs font-semibold leading-relaxed">{errorMessage}</span>
                    </div>
                    {suggestedPortal && (
                      <button
                        type="button"
                        onClick={() => handlePortalSelect(suggestedPortal)}
                        className="text-xs font-extrabold text-[#0b5fff] dark:text-[#38bdf8] hover:underline cursor-pointer touch-manipulation"
                      >
                        Switch to {suggestedPortal} Portal →
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 bg-gradient-to-r from-[#0b5fff] via-[#0948c4] to-[#06183b] text-white rounded-xl sm:rounded-2xl text-sm font-bold shadow-[0_8px_22px_rgba(11,95,255,0.28)] hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer touch-manipulation relative z-10"
                >
                  <span>
                    {isLoading
                      ? t(language, 'signingIn')
                      : `${t(language, 'signInButton')} · ${
                          language === 'hi' ? activePortalMeta.titleHi : activePortalMeta.titleEn
                        }`}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#7dd3fc] pointer-events-none" />
                </button>
              </form>
            )}

            {/* REQUEST PORTAL ACCESS FORM (Principal / Teacher only -> pending Super Admin approval) */}
            {canRequestAccess && formMode === 'request' && (
              <form onSubmit={handleRequestSubmit} noValidate className="space-y-3 text-left relative z-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="req-name"
                      className="text-xs font-bold text-[#081226] dark:text-slate-200 block cursor-pointer"
                    >
                      Full Name
                    </label>
                    <input
                      id="req-name"
                      type="text"
                      required
                      value={reqName}
                      onChange={e => {
                        setReqName(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder={
                        selectedPortal === 'Principal' ? 'e.g. Dr. Anita Roy' : 'e.g. Rajesh Kumar'
                      }
                      className="w-full h-11 px-3.5 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] text-base sm:text-sm font-semibold text-[#081226] dark:text-white outline-none touch-manipulation"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="req-mobile"
                      className="text-xs font-bold text-[#081226] dark:text-slate-200 block cursor-pointer"
                    >
                      Mobile Number
                    </label>
                    <div className="relative flex items-center">
                      <Smartphone className="w-4 h-4 text-[#526380] absolute left-3 pointer-events-none" />
                      <input
                        id="req-mobile"
                        type="tel"
                        inputMode="tel"
                        value={reqMobile}
                        onChange={e => {
                          setReqMobile(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="10-digit mobile"
                        className="w-full h-11 pl-9 pr-3 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] text-base sm:text-sm font-mono font-semibold text-[#081226] dark:text-white outline-none touch-manipulation"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="req-email"
                      className="text-xs font-bold text-[#081226] dark:text-slate-200 block cursor-pointer"
                    >
                      Email Address
                    </label>
                    <div className="relative flex items-center">
                      <Mail className="w-4 h-4 text-[#526380] absolute left-3 pointer-events-none" />
                      <input
                        id="req-email"
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        value={reqEmail}
                        onChange={e => {
                          setReqEmail(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="name@school.edu"
                        className="w-full h-11 pl-9 pr-3 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] text-base sm:text-sm font-semibold text-[#081226] dark:text-white outline-none touch-manipulation"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="req-detail"
                      className="text-xs font-bold text-[#081226] dark:text-slate-200 block cursor-pointer"
                    >
                      {selectedPortal === 'Principal' ? 'Designation' : 'Subject'}
                    </label>
                    <div className="relative flex items-center">
                      <BookOpen className="w-4 h-4 text-[#526380] absolute left-3 pointer-events-none" />
                      <input
                        id="req-detail"
                        type="text"
                        value={reqDetail}
                        onChange={e => setReqDetail(e.target.value)}
                        placeholder={
                          selectedPortal === 'Principal' ? 'Principal / Vice Principal' : 'Mathematics / Science'
                        }
                        className="w-full h-11 pl-9 pr-3 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] text-base sm:text-sm font-semibold text-[#081226] dark:text-white outline-none touch-manipulation"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="req-password"
                    className="text-xs font-bold text-[#081226] dark:text-slate-200 block cursor-pointer"
                  >
                    Create Access Password (min 6 characters)
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-[#526380] absolute left-3.5 pointer-events-none z-20" />
                    <input
                      id="req-password"
                      type={showReqPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={reqPassword}
                      onChange={e => {
                        setReqPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Set a secure password for your account"
                      className="w-full h-11 pl-10 pr-12 bg-[#eef5ff] dark:bg-[#101e3b] rounded-xl border border-[#c8dcf8] dark:border-[#1c3463] focus:border-[#0b5fff] text-base sm:text-sm font-semibold text-[#081226] dark:text-white outline-none touch-manipulation"
                    />
                    <button
                      type="button"
                      onClick={() => setShowReqPassword(prev => !prev)}
                      aria-label={showReqPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 w-9 h-9 rounded-lg flex items-center justify-center text-[#526380] dark:text-slate-300 cursor-pointer touch-manipulation z-20"
                    >
                      {showReqPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl flex items-start gap-2 text-red-700 dark:text-red-300"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="text-xs font-semibold leading-relaxed">{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 bg-gradient-to-r from-[#0b5fff] via-[#0948c4] to-[#06183b] text-white rounded-xl sm:rounded-2xl text-sm font-bold shadow-[0_8px_22px_rgba(11,95,255,0.28)] hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer touch-manipulation"
                >
                  <UserPlus className="w-4 h-4 text-[#7dd3fc] pointer-events-none" />
                  <span>{isLoading ? 'Submitting Request...' : t(language, 'submitAccessRequest')}</span>
                </button>
              </form>
            )}
          </div>

          <div className="pt-5 mt-5 border-t border-[#dbe8fb] dark:border-[#16274a] space-y-3">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#526380] dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#0b5fff] dark:text-[#38bdf8] pointer-events-none" />
                <span>Authorized Portals · Principal &amp; Teachers require Admin approval</span>
              </span>
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="font-bold text-[#0b5fff] dark:text-[#38bdf8] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Back to Dashboard
                </button>
              )}
            </div>

            {/* Mobile Developer Credit & Call / WhatsApp Contact Bar */}
            <div className="md:hidden p-3 rounded-2xl bg-[#f4f8ff] dark:bg-[#0d1933] border border-[#dbe8fb] dark:border-[#192f59] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#081226] dark:text-white">
                  <Code2 className="w-3.5 h-3.5 text-[#0b5fff] dark:text-[#38bdf8] shrink-0 pointer-events-none" />
                  <span>Versions AI (Saiyed Anas)</span>
                </div>
                <p className="text-[11px] font-semibold text-[#526380] dark:text-slate-300">
                  Developer, App Designer &amp; Engineer ·{' '}
                  <span className="font-mono text-[#081226] dark:text-white tabular-nums">9429960782</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="tel:+919429960782"
                  className="h-9 px-3 rounded-xl bg-[#0b5fff] hover:bg-[#0948c4] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 touch-manipulation"
                >
                  <Phone className="w-3.5 h-3.5 pointer-events-none" />
                  <span>Call</span>
                </a>
                <a
                  href="https://wa.me/919429960782"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3 rounded-xl bg-[#007d55] hover:bg-[#006644] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 touch-manipulation"
                >
                  <MessageCircle className="w-3.5 h-3.5 pointer-events-none" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
