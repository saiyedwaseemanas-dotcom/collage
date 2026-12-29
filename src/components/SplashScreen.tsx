import React, { useEffect, useState } from 'react';
import { APP_LOGO_URL } from '../data/brandingPresets';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const fadeDelay = prefersReducedMotion ? 550 : 1850;
    const finishDelay = prefersReducedMotion ? 800 : 2300;

    const fadeTimer = window.setTimeout(() => setIsFadingOut(true), fadeDelay);
    const doneTimer = window.setTimeout(() => onComplete(), finishDelay);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-label="Launching Versions AI EduTrack Pro"
      onClick={() => onComplete()}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#02040a] px-6 transition-opacity duration-300 ease-out select-none overflow-hidden cursor-pointer ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle circular ambient backdrop glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[min(92vw,520px)] h-[min(92vw,520px)] rounded-full bg-[radial-gradient(circle,rgba(14,116,233,0.22)_0%,rgba(6,24,54,0.18)_42%,rgba(2,4,10,0)_72%)]"
      />

      {/* Centered Logo & Rings */}
      <div className="relative flex flex-col items-center">
        <div className="relative flex items-center justify-center w-32 h-32 sm:w-40 sm:h-40 md:w-44 md:h-44">
          {/* Pulsing outer aura */}
          <div
            aria-hidden="true"
            className="splash-ring-pulse absolute inset-[-18%] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.24)_0%,rgba(29,78,216,0.08)_50%,transparent_75%)]"
          />

          {/* Subtle rotating light arc */}
          <div
            aria-hidden="true"
            className="splash-ring-spin absolute inset-[-6px] rounded-full bg-[conic-gradient(from_0deg,rgba(56,189,248,0.75)_0deg,rgba(56,189,248,0.08)_90deg,transparent_180deg,rgba(59,130,246,0.45)_300deg,rgba(56,189,248,0.75)_360deg)] p-[1.5px] [mask-composite:exclude] [-webkit-mask:linear-gradient(#fff_0_0)_content-box,linear-gradient(#fff_0_0)] [-webkit-mask-composite:xor]"
          />

          {/* Unmodified official Versions AI logo */}
          <img
            src={APP_LOGO_URL}
            alt="Versions AI"
            className="splash-logo-in relative w-full h-full rounded-full object-contain bg-[#02040a] shadow-[0_0_40px_rgba(37,99,235,0.45)]"
            draggable={false}
          />
        </div>

        {/* Company Wordmark */}
        <div className="mt-7 flex flex-col items-center text-center">
          <h1 className="splash-text-reveal text-2xl sm:text-3xl font-extrabold tracking-[0.14em] text-white uppercase">
            Versions{' '}
            <span className="bg-gradient-to-r from-sky-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
              AI
            </span>
          </h1>
          <p className="splash-subtitle-reveal mt-1.5 text-[11px] sm:text-xs font-medium tracking-[0.26em] text-sky-200/70 uppercase">
            EduTrack Pro
          </p>
        </div>

        {/* Sleek minimal launch progress bar */}
        <div
          aria-hidden="true"
          className="mt-8 w-40 sm:w-48 h-[3px] rounded-full bg-white/10 overflow-hidden"
        >
          <div className="splash-progress-fill h-full w-full rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.75)]" />
        </div>
      </div>

      {/* Subtle bottom attribution */}
      <span className="splash-subtitle-reveal absolute bottom-8 pb-safe text-[10px] tracking-[0.2em] text-slate-400/70 uppercase">
        Powered by Versions AI
      </span>
    </div>
  );
};
