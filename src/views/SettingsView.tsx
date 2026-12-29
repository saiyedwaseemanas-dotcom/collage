import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { SchoolLogoModal } from '../components/SchoolLogoModal';
import {
  AuthSetupStatus,
  fetchAuthSetupStatus,
  updateRolePasswordOnServer,
  fetchAdminAccounts,
  createAdminAccount,
  updateAdminAccount,
  deleteAdminAccount,
  ServerAccountInfo,
} from '../utils/auth';
import {
  SlidersHorizontal,
  Building2,
  MessageSquare,
  CloudCog,
  Download,
  Send,
  Smartphone,
  Wrench,
  Save,
  Palette,
  Upload,
  RotateCcw,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  Users,
  UserPlus,
  Power,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  X,
} from 'lucide-react';

export const SettingsView: React.FC = () => {
  const {
    academicSession,
    showToast,
    isTwoWaySyncActive,
    setIsTwoWaySyncActive,
    setIsApkModalOpen,
    institution,
    updateInstitution,
    setActiveTab,
    openDispatchModal,
    students,
    teachers,
    syllabus,
    themeMode,
    setThemeMode,
    authToken,
    hasAdminAccess,
  } = useApp();

  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthSetupStatus | null>(null);
  const [rolePasswords, setRolePasswords] = useState<Record<UserRole, string>>({
    'Super Admin': '',
    Principal: '',
    'Teacher / Faculty': '',
    Parent: '',
    Student: '',
  });
  const [showRolePasswords, setShowRolePasswords] = useState(false);
  const [savingRole, setSavingRole] = useState<UserRole | null>(null);

  // Authorized Accounts state
  const [accounts, setAccounts] = useState<ServerAccountInfo[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccMobile, setNewAccMobile] = useState('');
  const [newAccRole, setNewAccRole] = useState<UserRole>('Teacher / Faculty');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccLinkedId, setNewAccLinkedId] = useState('');
  const [resettingAccId, setResettingAccId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (!hasAdminAccess) return;
    let mounted = true;
    void fetchAuthSetupStatus().then(status => {
      if (mounted && status) setAuthStatus(status);
    });
    return () => {
      mounted = false;
    };
  }, [hasAdminAccess]);

  const handleUpdateRolePassword = async (role: UserRole) => {
    if (!authToken) {
      showToast('Please sign in again to update portal passwords.', 'error');
      return;
    }
    const val = (rolePasswords[role] || '').trim();
    const minLen = role === 'Super Admin' ? 6 : 4;
    if (val.length < minLen) {
      showToast(`${role} password must be at least ${minLen} characters.`, 'error');
      return;
    }
    setSavingRole(role);
    try {
      const res = await updateRolePasswordOnServer(authToken, role, val);
      if (res.ok) {
        if (res.setupStatus) setAuthStatus(res.setupStatus);
        setRolePasswords(prev => ({ ...prev, [role]: '' }));
        showToast(`${role} login password updated safely!`);
      } else {
        showToast(res.error || 'Could not update password.', 'error');
      }
    } finally {
      setSavingRole(null);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    showToast('School configuration & grading policies saved to database!');
  };

  const handleExportJson = () => {
    const fullBackup = {
      institution,
      academicSession,
      students,
      teachers,
      syllabus,
      backupTimestamp: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${institution.shortName.toLowerCase().replace(/\s+/g, '_')}_master_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Complete school database backup downloaded (JSON)');
  };

  return (
    <div className="flex flex-col w-full px-2.5 sm:px-4 py-2 sm:py-3 space-y-3 sm:space-y-4 max-w-4xl mx-auto text-left pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg sm:text-2xl font-bold text-[#131b2e]">System Settings & Governance</h2>
          <p className="text-[11px] sm:text-xs text-[#737686]">Academic governance, CBSE statutory limits, and WhatsApp notification gateways.</p>
        </div>
        <button
          onClick={() => setActiveTab('branding')}
          className="h-10 px-3.5 bg-[#004ac6] text-white rounded-xl sm:rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>School Branding</span>
        </button>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-3 sm:space-y-4">
        {/* Theme Changes Feature */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#eaedff] space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#f2f3ff]">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#004ac6]" />
              <h3 className="font-bold text-xs sm:text-sm text-[#131b2e]">Visual Theme & Appearance</h3>
            </div>
            <span className="px-2 py-0.5 bg-[#dbe1ff] text-[#004ac6] rounded-full text-[10px] font-bold uppercase">
              {themeMode} mode
            </span>
          </div>

          <p className="text-[11px] sm:text-xs text-[#737686]">
            Choose your preferred interface theme color and appearance mode for the application.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            {[
              { id: 'light', label: 'Light Clean', bg: 'bg-[#faf8ff] text-[#131b2e]', border: 'border-[#dae2fd]' },
              { id: 'dark', label: 'Dark Executive', bg: 'bg-[#0f172a] text-white', border: 'border-slate-700' },
              { id: 'emerald', label: 'Emerald Mint', bg: 'bg-[#ecfdf5] text-emerald-900', border: 'border-emerald-300' },
              { id: 'indigo', label: 'Indigo Royal', bg: 'bg-[#eef2ff] text-indigo-900', border: 'border-indigo-300' },
              { id: 'crimson', label: 'Crimson Rose', bg: 'bg-[#fff1f2] text-rose-900', border: 'border-rose-300' },
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeMode(t.id)}
                className={`p-3 rounded-2xl text-xs font-bold border flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 ${t.bg} ${t.border} ${
                  themeMode === t.id ? 'ring-2 ring-[#004ac6] shadow-md scale-102' : 'hover:opacity-90'
                }`}
              >
                <span>{t.label}</span>
                {themeMode === t.id && <span className="text-[9px] bg-[#004ac6] text-white px-1.5 rounded">Active</span>}
              </button>
            ))}
          </div>
        </div>

        {/* Institution Info */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#eaedff] space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#f2f3ff]">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#004ac6]" />
              <h3 className="font-bold text-xs sm:text-sm text-[#131b2e]">Active Institution Profile</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('branding')}
              className="text-[#004ac6] text-xs font-bold hover:underline active:scale-95"
            >
              Switch Preset / Rebrand
            </button>
          </div>

          {/* School Logo Upload / Change Control */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[#f2f3ff] border border-[#dae2fd]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-white border border-[#dae2fd] p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                <img
                  src={institution.logoUrl || APP_LOGO_URL}
                  alt={institution.name}
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#131b2e] block">School Logo</span>
                <span className="text-[10px] sm:text-[11px] text-[#737686] block truncate">
                  Shown in navigation header, reports, fee receipts &amp; PDF exports
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsLogoModalOpen(true)}
                className="h-9 px-3.5 bg-[#004ac6] hover:bg-[#2563eb] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{institution.logoUrl && institution.logoUrl !== APP_LOGO_URL ? 'Change Logo' : 'Upload Logo'}</span>
              </button>
              {institution.logoUrl && institution.logoUrl !== APP_LOGO_URL && (
                <button
                  type="button"
                  onClick={() => {
                    updateInstitution(institution.id, { logoUrl: APP_LOGO_URL });
                    showToast('School logo reset to default.');
                  }}
                  className="h-9 px-3 bg-white hover:bg-[#eaedff] text-[#434655] border border-[#dae2fd] rounded-xl text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                  title="Reset to default logo"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Institution Name</label>
              <input
                type="text"
                value={institution.name ?? ''}
                onChange={e => updateInstitution(institution.id, { name: e.target.value })}
                className="w-full h-10 px-3 bg-[#f2f3ff] rounded-xl text-xs text-[#131b2e] border border-[#dae2fd] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Affiliation / Accreditation</label>
              <input
                type="text"
                value={institution.affiliationCode ?? ''}
                onChange={e => updateInstitution(institution.id, { affiliationCode: e.target.value })}
                className="w-full h-10 px-3 bg-[#f2f3ff] rounded-xl text-xs text-[#131b2e] font-mono border border-[#dae2fd] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Principal Name</label>
              <input
                type="text"
                value={institution.principalName ?? ''}
                onChange={e => updateInstitution(institution.id, { principalName: e.target.value })}
                className="w-full h-10 px-3 bg-[#f2f3ff] rounded-xl text-xs text-[#131b2e] border border-[#dae2fd] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Defaulter Limit (%)</label>
              <input
                type="number"
                value={institution.defaulterThreshold ?? 75}
                onChange={e => updateInstitution(institution.id, { defaulterThreshold: parseInt(e.target.value) || 75 })}
                className="w-full h-10 px-3 bg-[#f2f3ff] rounded-xl text-xs text-[#131b2e] font-mono border border-[#dae2fd] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* WhatsApp Notification Gateway */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#eaedff] space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#f2f3ff]">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#007d55]" />
              <h3 className="font-bold text-xs sm:text-sm text-[#131b2e]">Parent WhatsApp Broadcast Gateway</h3>
            </div>
            <span className="px-2 py-0.5 bg-[#bdffdb] text-[#002113] rounded-full text-[10px] font-bold">Connected</span>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Default WhatsApp & SMS Template</label>
            <textarea
              rows={3}
              value={institution.whatsappTemplate ?? ''}
              onChange={e => updateInstitution(institution.id, { whatsappTemplate: e.target.value })}
              className="w-full p-2.5 sm:p-3 bg-[#f2f3ff] rounded-xl sm:rounded-2xl text-xs text-[#131b2e] border border-[#dae2fd] focus:bg-white"
            />
            <span className="text-[10px] text-[#737686] block">Placeholders: &#123;student_name&#125;, &#123;school_name&#125;, &#123;status&#125;, &#123;attendance_pct&#125;</span>
          </div>
        </div>

        {/* Database & Google Drive Cloud Backup */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#eaedff] space-y-2.5 sm:space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-[#f2f3ff]">
            <CloudCog className="w-4 h-4 text-[#004ac6]" />
            <h3 className="font-bold text-xs sm:text-sm text-[#131b2e]">Cloud Database & Instant Exports</h3>
          </div>

          <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-[#f2f3ff] border border-[#dae2fd]/50">
            <div>
              <span className="text-xs font-bold text-[#131b2e] block">Live Google Sheets Webhook Listener</span>
              <span className="text-[10px] sm:text-[11px] text-[#737686]">Synchronize marks and daily registers in real-time</span>
            </div>
            <input
              type="checkbox"
              checked={isTwoWaySyncActive}
              onChange={e => setIsTwoWaySyncActive(e.target.checked)}
              className="w-5 h-5 rounded text-[#004ac6] accent-[#004ac6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="h-10 px-3.5 bg-[#eaedff] hover:bg-[#dae2fd] text-[#004ac6] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON Database</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openDispatchModal({
                  title: 'Complete System Data Push',
                  reportCategory: 'master-audit',
                  defaultFormat: 'excel',
                  defaultRecipientType: 'principal',
                })
              }
              className="h-10 px-3.5 bg-[#007d55] hover:bg-[#006644] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Push PDF/Excel/WA to Principal</span>
            </button>
          </div>
        </div>

        {/* Portal Access Passwords (Super Admin Only) */}
        {hasAdminAccess && (
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xs border border-[#eaedff] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#f2f3ff]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#004ac6]" />
                <div>
                  <h3 className="font-bold text-xs sm:text-sm text-[#131b2e]">Portal Access Passwords</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#737686]">
                    Set or change login passwords for each portal role (stored securely hashed on the server).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRolePasswords(prev => !prev)}
                className="h-8 px-2.5 rounded-lg bg-[#f2f3ff] hover:bg-[#eaedff] text-[#434655] text-[11px] font-bold flex items-center gap-1"
              >
                {showRolePasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showRolePasswords ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {(['Super Admin', 'Principal', 'Teacher / Faculty', 'Parent', 'Student'] as UserRole[]).map(role => {
                const envManaged = Boolean(authStatus?.envRoles?.[role]);
                const isCustom = Boolean(authStatus?.customRoles?.[role]);
                return (
                  <div
                    key={role}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f8f9ff] border border-[#eaedff]"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-[#131b2e] block">{role}</span>
                      <span className="text-[10px] font-semibold text-[#737686] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-[#007d55]" />
                        {envManaged
                          ? 'Managed via Environment Secret'
                          : isCustom
                          ? 'Custom Login Password Active'
                          : 'Set a custom login password'}
                      </span>
                    </div>
                    {!envManaged && (
                      <div className="flex items-center gap-2 sm:w-72">
                        <input
                          type={showRolePasswords ? 'text' : 'password'}
                          value={rolePasswords[role] ?? ''}
                          onChange={e =>
                            setRolePasswords(prev => ({
                              ...prev,
                              [role]: e.target.value,
                            }))
                          }
                          placeholder={role === 'Super Admin' ? 'New password (min 6)' : 'New password (min 4)'}
                          className="flex-1 h-9 px-3 bg-white rounded-xl border border-[#dae2fd] text-xs font-medium text-[#131b2e] outline-none focus:ring-2 focus:ring-[#004ac6]/20"
                        />
                        <button
                          type="button"
                          disabled={savingRole === role}
                          onClick={() => void handleUpdateRolePassword(role)}
                          className="h-9 px-3 rounded-xl bg-[#004ac6] hover:bg-[#1e3a8a] disabled:opacity-50 text-white text-xs font-bold shrink-0"
                        >
                          {savingRole === role ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Save button */}
        <div className="pt-1">
          <button
            type="submit"
            className="w-full h-11 bg-[#004ac6] hover:bg-[#2563eb] text-white rounded-xl sm:rounded-2xl text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save All Configurations</span>
          </button>
        </div>
      </form>

      <SchoolLogoModal isOpen={isLogoModalOpen} onClose={() => setIsLogoModalOpen(false)} />
    </div>
  );
};
