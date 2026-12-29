import React, { useState, useEffect } from 'react';
import { Teacher } from '../types';
import { useApp } from '../context/AppContext';
import { CameraCaptureModal } from './CameraCaptureModal';
import { buildInitialsAvatar, processStudentPhotoFile } from '../utils/imageUtils';
import { UserCheck, X, Trash2, Save, Camera, Upload, RotateCcw, Loader2 } from 'lucide-react';

const FACULTY_AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
];

interface TeacherEditModalProps {
  teacher: Teacher | null;
  isOpen: boolean;
  onClose: () => void;
  isNew?: boolean;
}

export const TeacherEditModal: React.FC<TeacherEditModalProps> = ({ teacher, isOpen, onClose, isNew = false }) => {
  const { addTeacher, updateTeacher, deleteTeacher, showToast, institution } = useApp();

  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  const [formData, setFormData] = useState<Partial<Teacher>>({
    name: '',
    designation: 'Senior PGT Faculty',
    subject: 'Mathematics',
    department: 'Department of Mathematics',
    qualification: 'M.Sc., B.Ed.',
    phone: '+91 98765 11223',
    email: 'faculty@school.edu.in',
    status: 'In Campus',
    biometricCheckIn: '07:45 AM',
    scheduledOut: '02:30 PM',
    baseSalary: 60000,
    avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    leaveBalance: { cl: 8, sl: 10, el: 15 },
    classesAssigned: ['Class 10-A', 'Class 10-B'],
  });

  useEffect(() => {
    if (teacher && !isNew) {
      setFormData(teacher);
    } else if (isNew) {
      setFormData({
        name: '',
        designation: 'Senior Faculty',
        subject: 'Physics',
        department: 'Department of Natural Sciences',
        qualification: 'M.Sc., Ph.D.',
        phone: '+91 98765 99887',
        email: 'teacher@school.edu.in',
        status: 'In Campus',
        biometricCheckIn: '07:50 AM',
        scheduledOut: '02:30 PM',
        baseSalary: 65000,
        avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
        leaveBalance: { cl: 10, sl: 10, el: 15 },
        classesAssigned: ['Class 10-A'],
      });
    }
  }, [teacher, isNew, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.subject) {
      showToast('Please provide faculty name and subject', 'warning');
      return;
    }

    if (isNew) {
      addTeacher(formData as Teacher);
      showToast(`Faculty member ${formData.name} added to database`);
    } else if (teacher) {
      updateTeacher(teacher.id, formData);
      showToast(`Updated record for ${formData.name}`);
    }
    onClose();
  };

  const handleDelete = () => {
    if (teacher && confirm(`Delete faculty member ${teacher.name} from the school database?`)) {
      deleteTeacher(teacher.id);
      showToast(`Faculty ${teacher.name} removed`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#dbe8fb] flex flex-col max-h-[92vh] overflow-hidden text-left"
        onClick={e => e.stopPropagation()}
      >
        <div className="bg-[#007d55] text-white p-3.5 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-lg truncate">
                {isNew ? 'Add Faculty Member' : `Edit: ${teacher?.name}`}
              </h3>
              <p className="text-[10px] sm:text-xs text-white/80 truncate">Manage biometric status, salary & classes</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 ml-2 active:scale-95"
            type="button"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-5 overflow-y-auto space-y-3 sm:space-y-4 text-xs">
          {/* Faculty & Staff Photo Studio */}
          <div className="p-3 bg-[#edf4ff] rounded-2xl border border-[#c8dcf8] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-[#081226] flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#007d55]" />
                Faculty / Staff Photo
              </h4>
              <span className="text-[10px] text-[#737686]">Take, Upload or Presets</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative shrink-0">
                <img
                  src={formData.avatarUrl || buildInitialsAvatar(formData.name || 'Faculty')}
                  alt="Faculty Preview"
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#007d55] shadow-sm bg-white"
                />
                <button
                  type="button"
                  onClick={() => setIsCameraModalOpen(true)}
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#007d55] hover:bg-[#006644] text-white flex items-center justify-center shadow-md border-2 border-white active:scale-95 transition-all"
                  title="Take photo by camera"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>

              <div className="flex-1 w-full space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isProcessingPhoto}
                    onClick={() => setIsCameraModalOpen(true)}
                    className="h-9 px-2.5 bg-gradient-to-r from-[#007d55] to-[#0b5fff] hover:opacity-95 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Take Photo</span>
                  </button>

                  <label className="h-9 px-2.5 bg-white hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all">
                    {isProcessingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{isProcessingPhoto ? 'Saving...' : 'Add Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isProcessingPhoto}
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setIsProcessingPhoto(true);
                        try {
                          const processed = await processStudentPhotoFile(file, 480, 0.85);
                          setFormData(prev => ({ ...prev, avatarUrl: processed }));
                          showToast('Faculty photo added!');
                        } catch (err) {
                          const msg = err instanceof Error ? err.message : 'Unable to process image.';
                          showToast(msg, 'warning');
                        } finally {
                          setIsProcessingPhoto(false);
                        }
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({
                        ...prev,
                        avatarUrl: buildInitialsAvatar(prev.name || 'Faculty'),
                      }));
                      showToast('Reset photo to initials avatar');
                    }}
                    className="h-9 px-2.5 bg-white hover:bg-[#dbe8fb] text-[#434655] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1 col-span-2 sm:col-span-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={formData.avatarUrl ?? ''}
                  onChange={e => setFormData({ ...formData, avatarUrl: e.target.value })}
                  placeholder="Or paste photo URL..."
                  className="w-full h-8 px-2.5 bg-white rounded-lg text-[11px] text-[#434655] border border-[#c8dcf8] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {FACULTY_AVATAR_PRESETS.map((avatar, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFormData({ ...formData, avatarUrl: avatar })}
                  className={`w-8 h-8 rounded-xl overflow-hidden border-2 transition-transform hover:scale-105 shrink-0 ${
                    formData.avatarUrl === avatar ? 'border-[#007d55] ring-2 ring-[#007d55]/30' : 'border-white'
                  }`}
                >
                  <img src={avatar} alt="Preset" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Faculty Full Name</label>
              <input
                type="text"
                required
                value={formData.name ?? ''}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs font-semibold text-[#081226] border border-[#c8dcf8] focus:bg-white"
                placeholder="e.g. Dr. Rajesh Kumar"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Primary Subject</label>
              <input
                type="text"
                required
                value={formData.subject ?? ''}
                onChange={e => setFormData({ ...formData, subject: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs font-semibold text-[#081226] border border-[#c8dcf8] focus:bg-white"
                placeholder="e.g. Mathematics / Physics"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Designation</label>
              <input
                type="text"
                value={formData.designation ?? ''}
                onChange={e => setFormData({ ...formData, designation: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs text-[#081226] border border-[#c8dcf8] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Department / Wing</label>
              <input
                type="text"
                value={formData.department ?? ''}
                onChange={e => setFormData({ ...formData, department: e.target.value })}
                placeholder="e.g. Science Wing"
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs text-[#081226] border border-[#c8dcf8] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Qualification</label>
              <input
                type="text"
                value={formData.qualification ?? ''}
                onChange={e => setFormData({ ...formData, qualification: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs text-[#081226] border border-[#c8dcf8] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Monthly Base Salary ({institution.currencySymbol})</label>
              <input
                type="number"
                value={formData.baseSalary ?? 0}
                onChange={e => setFormData({ ...formData, baseSalary: parseInt(e.target.value) || 0 })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs font-mono font-bold text-[#007d55] border border-[#c8dcf8] focus:bg-white"
                placeholder="60000"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Phone / WhatsApp</label>
              <input
                type="text"
                value={formData.phone ?? ''}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs font-mono text-[#081226] border border-[#c8dcf8] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Email Address</label>
              <input
                type="email"
                value={formData.email ?? ''}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs text-[#081226] border border-[#c8dcf8] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Current Campus Status</label>
              <select
                value={formData.status ?? 'In Campus'}
                onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs font-semibold text-[#081226] border border-[#c8dcf8]"
              >
                <option value="In Campus">In Campus</option>
                <option value="On Duty (Exam)">On Duty (Exam)</option>
                <option value="On Leave">On Leave</option>
                <option value="Field Work">Field Work</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] sm:text-[11px] font-bold uppercase text-[#737686]">Biometric Check-In</label>
              <input
                type="text"
                value={formData.biometricCheckIn ?? ''}
                onChange={e => setFormData({ ...formData, biometricCheckIn: e.target.value })}
                className="w-full h-10 px-3 bg-[#edf4ff] rounded-xl text-xs font-mono text-[#081226] border border-[#c8dcf8] focus:bg-white"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#dbe8fb] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
            {!isNew && (
              <button
                type="button"
                onClick={handleDelete}
                className="h-10 px-3.5 bg-[#ffdad6] hover:bg-[#ffb4ab] text-[#ba1a1a] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Teacher</span>
              </button>
            )}
            <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-initial h-10 px-4 bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#434655] text-xs font-bold rounded-xl active:scale-95"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-initial h-10 px-5 bg-[#007d55] hover:bg-[#006644] text-white text-xs font-bold rounded-xl shadow-xs active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isNew ? 'Add Faculty' : 'Save'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={photoDataUrl => {
          setFormData(prev => ({ ...prev, avatarUrl: photoDataUrl }));
          showToast('Faculty photo captured via camera!');
        }}
        title={`Camera: ${formData.name || 'Faculty Photo'}`}
        subtitle={formData.designation || 'Faculty / Staff Portrait'}
      />
    </div>
  );
};
