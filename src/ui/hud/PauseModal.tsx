import React from 'react';
import { EngineHudSnapshot } from '../../game/core/GameEngine';

interface PauseModalProps {
  snapshot: EngineHudSnapshot;
  saveFeedback: string | null;
  onResume: () => void;
  onRespawn: () => void;
  onSave: () => void;
  onReturnToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  snapshot,
  saveFeedback,
  onResume,
  onRespawn,
  onSave,
  onReturnToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0f172a]/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      data-testid="pause-modal"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#c6d8ea] border-[3px] border-[#1f3142] shadow-[0_8px_0_#1f3142,0_20px_40px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="px-6 py-4 bg-[#4a749e] border-b-[3px] border-[#1f3142]">
          <h2
            id="pause-modal-title"
            className="font-display text-3xl font-bold text-white text-center [text-shadow:0_2px_0_#1f3142]"
          >
            Paused
          </h2>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="rounded-xl bg-[#e6f0fa] border-2 border-[#7ea1c4] px-3.5 py-2.5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#3b556e]">
                Honey
              </div>
              <div className="font-mono-num text-xl font-bold text-[#14202b] mt-0.5">
                {snapshot.honey.toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl bg-[#e6f0fa] border-2 border-[#7ea1c4] px-3.5 py-2.5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#3b556e]">
                Hive
              </div>
              <div className="font-mono-num text-xl font-bold text-[#14202b] mt-0.5">
                {snapshot.claimedHiveIndex !== null
                  ? `#${snapshot.claimedHiveIndex + 1} (${snapshot.beeCount}/${snapshot.unlockedHiveSlots})`
                  : 'Unclaimed'}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full font-display text-lg font-bold py-3 rounded-xl bg-[#1c7c2c] hover:bg-[#15803d] active:translate-y-0.5 text-white border-2 border-[#1f3142] shadow-[0_4px_0_#1f3142] transition-transform duration-150"
            >
              Resume
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRespawn();
              }}
              className="w-full font-display text-base font-bold py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] active:translate-y-0.5 text-[#1e293b] border-2 border-[#1f3142] shadow-[0_3px_0_#1f3142] transition-transform duration-150"
            >
              Respawn at Spawn
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onSave();
              }}
              className="w-full font-display text-base font-bold py-2.5 rounded-xl bg-[#e6f0fa] hover:bg-white active:translate-y-0.5 text-[#14202b] border-2 border-[#1f3142] shadow-[0_3px_0_#1f3142] transition-transform duration-150"
            >
              {saveFeedback ? saveFeedback : 'Save Progress'}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnToTitle();
              }}
              className="w-full font-display text-base font-semibold py-2.5 rounded-xl bg-[#a9bfd6] hover:bg-[#9bb5cf] active:translate-y-0.5 text-[#14202b] border-2 border-[#4a6a8a] transition-colors duration-150"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
