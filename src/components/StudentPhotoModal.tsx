import React, { useState } from 'react';
import { Student } from '../types';
import { CameraCaptureModal } from './CameraCaptureModal';
import { buildInitialsAvatar, processStudentPhotoFile } from '../utils/imageUtils';
import { Camera, Upload, RotateCcw, X, Loader2 } from 'lucide-react';

interface StudentPhotoModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onSavePhoto: (studentId: string, photoDataUrl: string, source: 'camera' | 'upload' | 'reset') => void;
  onError?: (message: string) => void;
}

export const StudentPhotoModal: React.FC<StudentPhotoModalProps> = ({
  student,
  isOpen,
  onClose,
  onSavePhoto,
  onError,
}) => {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen || !student) return null;

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    try {
      const processed = await processStudentPhotoFile(file, 480, 0.85);
      onSavePhoto(student.id, processed, 'upload');
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to process selected photo.';
      onError?.(message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetPhoto = () => {
    onSavePhoto(student.id, buildInitialsAvatar(student.name), 'reset');
    onClose();
  };

  return (
    <>
      {!isCameraOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={onClose}
        >
          <div
            className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#dbe8fb] p-5 space-y-4 text-left"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#081226]">Student Photo</h3>
                <p className="text-xs text-[#737686] truncate">
                  {student.name} • Roll #{student.rollNo} • {student.classSec}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close photo options"
                className="w-8 h-8 rounded-full bg-[#edf4ff] hover:bg-[#c8dcf8] flex items-center justify-center text-[#737686] shrink-0 active:scale-95 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Photo Preview */}
            <div className="flex justify-center py-1">
              <div className="relative w-28 h-28 rounded-3xl overflow-hidden border-2 border-[#0b5fff] shadow-md bg-[#edf4ff]">
                <img
                  src={student.avatarUrl || buildInitialsAvatar(student.name)}
                  alt={student.name}
                  className="w-full h-full object-cover"
                />
                {isProcessing && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setIsCameraOpen(true)}
                className="w-full h-11 bg-gradient-to-r from-[#0b5fff] to-[#081b44] hover:opacity-95 text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                <span>Take Photo (Live Camera)</span>
              </button>

              <label className="w-full h-11 bg-[#edf4ff] hover:bg-[#dbe8fb] text-[#0b5fff] border border-[#c8dcf8] rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all">
                <Upload className="w-4 h-4" />
                <span>Add Photo from Gallery / Files</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={isProcessing}
                  onChange={handleUploadChange}
                />
              </label>

              <button
                type="button"
                disabled={isProcessing}
                onClick={handleResetPhoto}
                className="w-full h-10 bg-white hover:bg-[#ffdad6]/40 text-[#737686] hover:text-[#ba1a1a] border border-[#dbe8fb] rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Initials Avatar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={photoDataUrl => {
          onSavePhoto(student.id, photoDataUrl, 'camera');
          setIsCameraOpen(false);
          onClose();
        }}
        title={`Take Photo: ${student.name}`}
        subtitle={`${student.classSec} • Roll #${student.rollNo}`}
      />
    </>
  );
};
