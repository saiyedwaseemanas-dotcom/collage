import React, { useEffect, useRef, useState } from 'react';
import { Upload, RotateCcw, X, ImageIcon, Link2, Check, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../data/brandingPresets';
import { processSchoolLogoFile } from '../utils/imageUtils';

interface SchoolLogoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SchoolLogoModal: React.FC<SchoolLogoModalProps> = ({ isOpen, onClose }) => {
  const { institution, updateInstitution, showToast } = useApp();
  const [previewUrl, setPreviewUrl] = useState<string>(institution.logoUrl || APP_LOGO_URL);
  const [urlInput, setUrlInput] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      const current = institution.logoUrl || APP_LOGO_URL;
      setPreviewUrl(current);
      setUrlInput(current.startsWith('data:') ? '' : current);
      setErrorMsg(null);
      setImageLoadFailed(false);
    }
  }, [isOpen, institution.logoUrl]);

  if (!isOpen) return null;

  const isCustomLogo = previewUrl !== APP_LOGO_URL;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    setErrorMsg(null);
    setImageLoadFailed(false);
    try {
      const processed = await processSchoolLogoFile(file);
      setPreviewUrl(processed);
      setUrlInput('');
      showToast('Logo ready — click "Save Logo" to apply everywhere.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load the selected logo image.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a valid image URL (https://...).');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/') && !trimmed.startsWith('data:image/')) {
      setErrorMsg('Logo URL must start with https://, http://, or /');
      return;
    }
    setErrorMsg(null);
    setImageLoadFailed(false);
    setPreviewUrl(trimmed);
  };

  const handleResetDefault = () => {
    setErrorMsg(null);
    setImageLoadFailed(false);
    setPreviewUrl(APP_LOGO_URL);
    setUrlInput('');
  };

  const handleSave = () => {
    if (imageLoadFailed) {
      setErrorMsg('The preview image could not be loaded. Please upload a valid file or URL.');
      return;
    }
    const finalUrl = previewUrl || APP_LOGO_URL;
    updateInstitution(institution.id, { logoUrl: finalUrl });
    showToast(
      finalUrl === APP_LOGO_URL
        ? 'School logo reset to default.'
        : `${institution.shortName} logo updated across header, reports & receipts!`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#dbe8fb] overflow-hidden text-left max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0b5fff] to-[#081b44] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base truncate">School Logo</h3>
              <p className="text-[11px] text-white/80 truncate">{institution.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close school logo modal"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Dual Light/Header Live Preview */}
          <div className="flex items-center justify-center gap-4 p-4 rounded-2xl bg-[#edf4ff] border border-[#c8dcf8]">
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-24 h-24 rounded-2xl bg-white border-2 border-[#0b5fff]/30 shadow-xs flex items-center justify-center overflow-hidden p-1.5">
                {imageLoadFailed ? (
                  <AlertCircle className="w-8 h-8 text-[#ba1a1a]" />
                ) : (
                  <img
                    src={previewUrl}
                    alt="School logo preview"
                    onError={() => setImageLoadFailed(true)}
                    className="w-full h-full object-contain rounded-xl"
                  />
                )}
              </div>
              <span className="text-[10px] font-semibold text-[#737686]">Report &amp; Receipt</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#c8dcf8] shadow-xs">
                <div className="w-9 h-9 rounded-full bg-[#050a14] p-0.5 ring-2 ring-sky-500/40 flex items-center justify-center overflow-hidden shrink-0">
                  {!imageLoadFailed && (
                    <img
                      src={previewUrl}
                      alt="Header logo preview"
                      className="w-full h-full object-contain rounded-full"
                    />
                  )}
                </div>
                <div className="flex flex-col min-w-0 max-w-[110px]">
                  <span className="text-[11px] font-bold text-[#081226] truncate">
                    {institution.shortName}
                  </span>
                  <span className="text-[9px] text-[#737686] truncate">Header Preview</span>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-[#737686]">Navigation Bar</span>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Upload / Change & Reset Buttons */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 h-11 px-4 bg-[#0b5fff] hover:bg-[#2563eb] disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs active:scale-95 transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>{isProcessing ? 'Processing...' : isCustomLogo ? 'Change Logo' : 'Upload School Logo'}</span>
            </button>
            <button
              type="button"
              disabled={!isCustomLogo && !errorMsg}
              onClick={handleResetDefault}
              className="h-11 px-4 bg-[#edf4ff] hover:bg-[#dbe8fb] disabled:opacity-45 text-[#434655] border border-[#c8dcf8] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
          <p className="text-[10px] text-[#737686] text-center -mt-2">
            Supports PNG, JPG, WebP, or SVG. Transparent backgrounds and aspect ratio are preserved.
          </p>

          {/* Optional Direct URL */}
          <div className="space-y-1.5 pt-2 border-t border-[#edf4ff]">
            <label className="text-[10px] font-bold uppercase text-[#737686] flex items-center gap-1">
              <Link2 className="w-3 h-3 text-[#0b5fff]" />
              <span>Or Paste Image URL</span>
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput ?? ''}
                onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="https://example.com/school-logo.png"
                className="flex-1 h-10 px-3 bg-[#edf4ff] rounded-xl text-xs text-[#081226] border border-[#c8dcf8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b5fff]/30"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="h-10 px-3.5 bg-[#dbe8fb] hover:bg-[#c8dcf8] text-[#0b5fff] rounded-xl text-xs font-bold active:scale-95 transition-all"
              >
                Load
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#f4f8ff] border-t border-[#dbe8fb] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 bg-white border border-[#c8dcf8] hover:bg-[#edf4ff] text-[#434655] rounded-xl text-xs font-bold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isProcessing || imageLoadFailed}
            className="h-10 px-5 bg-[#007d55] hover:bg-[#006644] disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
          >
            <Check className="w-4 h-4" />
            <span>Save Logo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
