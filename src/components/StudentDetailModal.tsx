import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import { X, MessageSquare, Award, Camera, Upload, Loader2 } from 'lucide-react';
import { CameraCaptureModal } from './CameraCaptureModal';
import { processStudentPhotoFile } from '../utils/imageUtils';

export const StudentDetailModal: React.FC<{ student: Student | null; onClose: () => void }> = ({
  student,
  onClose,
}) => {
  const { showToast, setActiveStudentForReport, setActiveTab, updateStudent } = useApp();
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  if (!student) return null;

  const handleOpenReportCard = () => {
    setActiveStudentForReport(student);
    setActiveTab('exams');
    onClose();
    showToast(`Loaded Report Card for ${student.name}`);
  };

  const handleSendWhatsApp = () => {
    const text = encodeURIComponent(
      `Versions AI EduTrack Pro: Academic & Attendance progress summary for ${student.name} (Roll: ${student.rollNo}, ${student.classSec}). Overall Attendance: ${student.attendancePct}%. Please contact school administration for further queries.`
    );
    window.open(`https://wa.me/${student.parentWhatsApp}?text=${text}`, '_blank');
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessingPhoto(true);
    try {
      const processed = await processStudentPhotoFile(file, 480, 0.85);
      updateStudent(student.id, { avatarUrl: processed });
      showToast(`Updated photo for ${student.name}!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process selected image.';
      showToast(msg, 'warning');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#283044]/40 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in">
        <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 sm:p-5 max-h-[90vh] overflow-y-auto space-y-3 sm:space-y-4 border border-[#dbe8fb]">
          {/* Header */}
          <div className="flex items-start justify-between pb-3 border-b border-[#dbe8fb]">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <img
                  src={student.avatarUrl}
                  alt={student.name}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover ring-2 ring-[#0b5fff]/20 shadow-xs"
                />
                {isProcessingPhoto && (
                  <div className="absolute inset-0 bg-black/50 rounded-2xl flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  aria-label="Take student photo"
                  title="Take photo"
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#0b5fff] hover:bg-[#081b44] text-white flex items-center justify-center shadow-md border-2 border-white active:scale-95 transition-all"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm sm:text-base text-[#081226]">{student.name}</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#d6e6ff] text-[#0b5fff]">
                    Roll {student.rollNo}
                  </span>
                </div>
                <p className="text-xs text-[#737686]">{student.classSec} • {student.parentRelation}: {student.parentName}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#edf4ff] flex items-center justify-center text-[#737686] hover:bg-[#c8dcf8] active:scale-95 transition-all"
              type="button"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Photo Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isProcessingPhoto}
              onClick={() => setIsCameraOpen(true)}
              className="h-9 bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Take Photo</span>
            </button>
            <label className="h-9 bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all">
              <Upload className="w-3.5 h-3.5" />
              <span>Add Photo</span>
              <input
                type="file"
                accept="image/*"
                disabled={isProcessingPhoto}
                className="hidden"
                onChange={handleUploadPhoto}
              />
            </label>
          </div>

          {/* Attendance & Performance Grid */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 text-left">
            <div className="p-2.5 sm:p-3 rounded-xl bg-[#edf4ff] flex flex-col justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">Aggregate Attendance</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className={`text-lg sm:text-xl font-bold ${student.attendancePct < 75 ? 'text-[#ba1a1a]' : 'text-[#007d55]'}`}>
                  {student.attendancePct}%
                </span>
                <span className="text-[10px] text-[#737686]">({student.totalPresent}/{student.totalWorkingDays} days)</span>
              </div>
              {student.attendancePct < 75 ? (
                <span className="text-[9px] sm:text-[10px] font-bold text-[#ba1a1a] mt-1 bg-[#ffdad6] px-1.5 py-0.5 rounded">
                  Defaulter (&lt;75%)
                </span>
              ) : (
                <span className="text-[9px] sm:text-[10px] font-bold text-[#007d55] mt-1">Good Standing</span>
              )}
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-[#edf4ff] flex flex-col justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#737686]">UT-2 Score</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-lg sm:text-xl font-bold text-[#0b5fff]">
                  {(student.marks.ut2.math + student.marks.ut2.sci + student.marks.ut2.eng)}
                </span>
                <span className="text-[10px] text-[#737686]">/ 150</span>
              </div>
              <span className="text-[10px] text-[#737686] mt-1 truncate">
                M:{student.marks.ut2.math} • S:{student.marks.ut2.sci} • E:{student.marks.ut2.eng}
              </span>
            </div>
          </div>

          {/* Parent & Contact Info */}
          <div className="p-3 rounded-xl bg-[#f4f8ff] border border-[#dbe8fb] text-left space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#737686]">Guardian & Emergency Contact</span>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#081226]">
              <div>
                <span className="text-[#737686] block text-[10px]">Guardian Name</span>
                <span className="font-semibold truncate block">{student.parentName} ({student.parentRelation})</span>
              </div>
              <div>
                <span className="text-[#737686] block text-[10px]">Phone Number</span>
                <span className="font-semibold font-mono truncate block">{student.parentPhone}</span>
              </div>
            </div>
            {student.note && (
              <div className="pt-2 border-t border-[#dbe8fb] text-xs text-[#434655]">
                <span className="font-semibold text-[#0b5fff]">Official Notes:</span> {student.note}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-1">
            <button
              onClick={handleSendWhatsApp}
              className="h-10 sm:h-11 bg-[#007d55] hover:bg-[#006644] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
              type="button"
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp Parent</span>
            </button>
            <button
              onClick={handleOpenReportCard}
              className="h-10 sm:h-11 bg-[#0b5fff] hover:bg-[#2563eb] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
              type="button"
            >
              <Award className="w-4 h-4" />
              <span>View Report Card</span>
            </button>
          </div>
        </div>
      </div>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={photoDataUrl => {
          updateStudent(student.id, { avatarUrl: photoDataUrl });
          showToast(`Photo captured for ${student.name}!`);
        }}
        title={`Take Photo: ${student.name}`}
        subtitle={`${student.classSec} • Roll #${student.rollNo}`}
      />
    </>
  );
};
