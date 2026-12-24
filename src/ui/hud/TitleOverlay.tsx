import React from 'react';

interface TitleOverlayProps {
  hasSavedProgress: boolean;
  onStart: () => void;
  onResetSave: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSavedProgress,
  onStart,
  onResetSave,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10 md:p-14"
      data-testid="title-overlay"
    >
      {/* Upper-left azure-sky negative-space Title Emblem & Primary CTA */}
      <div className="max-w-md pt-2 sm:pt-5 pointer-events-auto">
        <div className="inline-flex items-center gap-4 mb-5">
          {/* Bespoke Blocky Cube Basic Bee & Honeycomb Crest SVG */}
          <svg
            viewBox="0 0 84 84"
            className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 drop-shadow-[0_6px_10px_rgba(15,23,42,0.38)]"
            aria-hidden="true"
          >
            {/* Outer golden hexagon hive plaque */}
            <polygon
              points="42,4 75,23 75,61 42,80 9,61 9,23"
              fill="#E5C228"
              stroke="#1E293B"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <polygon
              points="42,13 67,27.5 67,56.5 42,71 17,56.5 17,27.5"
              fill="#FDE047"
              stroke="#A16207"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Flat translucent rectangular BSS wings */}
            <rect
              x="12"
              y="26"
              width="20"
              height="8"
              rx="1.5"
              transform="rotate(-14 22 30)"
              fill="#BAE6FD"
              stroke="#1E293B"
              strokeWidth="2.4"
            />
            <rect
              x="52"
              y="26"
              width="20"
              height="8"
              rx="1.5"
              transform="rotate(14 62 30)"
              fill="#BAE6FD"
              stroke="#1E293B"
              strokeWidth="2.4"
            />
            {/* Crisp sharp-edged Cube Basic Bee front & golden stripe */}
            <rect
              x="25"
              y="30"
              width="34"
              height="30"
              rx="2"
              fill="#1B2631"
              stroke="#111827"
              strokeWidth="3"
            />
            <rect x="27" y="25" width="30" height="7" fill="#E7C626" stroke="#111827" strokeWidth="2.2" />
            {/* Basic Bee white pill eyes + 'v' smile */}
            <rect x="33" y="38" width="5" height="9.5" rx="2.2" fill="#FFFFFF" />
            <rect x="46" y="38" width="5" height="9.5" rx="2.2" fill="#FFFFFF" />
            <path
              d="M37 51L42 55.5L47 51"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>

          <div>
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.02] text-white [text-shadow:0_4px_0_#1E293B,0_8px_18px_rgba(15,23,42,0.4)]">
              Honeycomb
              <br />
              Valley
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="font-display text-xl sm:text-2xl font-bold tracking-wide px-9 py-3.5 rounded-2xl bg-[#FACC15] hover:bg-[#FDE047] active:translate-y-0.5 text-[#1E293B] border-[3px] border-[#1E293B] shadow-[0_5px_0_#1E293B,0_10px_20px_rgba(15,23,42,0.3)] transition-transform duration-150 whitespace-nowrap"
          >
            {hasSavedProgress ? 'Continue' : 'Play'}
          </button>

          {hasSavedProgress && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetSave();
              }}
              className="font-display text-base font-semibold px-5 py-3.5 rounded-2xl bg-white/95 hover:bg-[#F1F5F9] active:translate-y-0.5 text-[#1E293B] border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] transition-transform duration-150 whitespace-nowrap"
            >
              Reset Save
            </button>
          )}
        </div>
      </div>

      {/* Single flat borderless inline control hint in bottom safe margin */}
      <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-white [text-shadow:0_1.5px_2px_rgba(15,23,42,0.95),0_0_8px_rgba(15,23,42,0.55)]">
        <span>WASD Move · Space Jump · Drag Orbit · E Interact · Esc Pause</span>
      </div>
    </div>
  );
};
