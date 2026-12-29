import React from 'react';
import { BssDrawerTab, EngineHudSnapshot } from '../../game/core/GameEngine';
import { BssSideDrawer } from './BssSideDrawer';
import {
  BadgeRibbonIcon,
  BeeFaceMenuIcon,
  EggMenuIcon,
  GearMenuIcon,
  PauseIcon,
  QuestMapIcon,
  ScooperToolIcon,
  ShopBagMenuIcon,
  SoundIcon,
} from './HudIcons';

interface GameHudProps {
  snapshot: EngineHudSnapshot;
  activeDrawer: BssDrawerTab | null;
  saveFeedback: string | null;
  onToggleDrawer: (tab: BssDrawerTab) => void;
  onCloseDrawer: () => void;
  onInteract: () => void;
  onSwingScooper: () => void;
  onDismissNotice: () => void;
  onSave: () => void;
  onRespawn: () => void;
  onCameraDistanceChange: (distance: number) => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const MENU_BUTTONS: {
  tab: BssDrawerTab;
  label: string;
  renderIcon: () => React.ReactNode;
}[] = [
  { tab: 'inventory', label: 'Inventory & Gear', renderIcon: () => <EggMenuIcon className="w-6 h-6" /> },
  { tab: 'quests', label: 'Quests & Orientation', renderIcon: () => <QuestMapIcon className="w-6 h-6" /> },
  { tab: 'bees', label: 'Hive & Bees', renderIcon: () => <BeeFaceMenuIcon className="w-6 h-6" /> },
  { tab: 'badges', label: 'Badges', renderIcon: () => <BadgeRibbonIcon className="w-6 h-6" /> },
  { tab: 'settings', label: 'System Settings', renderIcon: () => <GearMenuIcon className="w-6 h-6" /> },
  { tab: 'shop', label: 'Noob Shop Catalog', renderIcon: () => <ShopBagMenuIcon className="w-6 h-6" /> },
];

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  activeDrawer,
  saveFeedback,
  onToggleDrawer,
  onCloseDrawer,
  onInteract,
  onSwingScooper,
  onDismissNotice,
  onSave,
  onRespawn,
  onCameraDistanceChange,
  onToggleMute,
  onPause,
}) => {
  const fillPct =
    snapshot.backpackCapacity > 0
      ? Math.min(100, Math.round((snapshot.pollen / snapshot.backpackCapacity) * 100))
      : 0;
  const fillBarColor =
    fillPct < 65 ? '#facc15' : fillPct < 90 ? '#fb923c' : '#ef4444';

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4"
      data-testid="game-hud"
    >
      {/* Top Perimeter Cluster */}
      <div className="flex flex-col gap-2">
        {/* Top Row: Top-Center Honey & Pollen Bars + Top-Right Controls */}
        <div className="relative flex items-start justify-between gap-2">
          {/* Top-Left 6-Icon Menu Bar */}
          <div className="flex flex-col items-start gap-2 z-10">
            <nav
              aria-label="Game Menus"
              className="pointer-events-auto flex items-center gap-1 sm:gap-1.5"
            >
              {MENU_BUTTONS.map((btn) => {
                const isActive = activeDrawer === btn.tab;
                return (
                  <button
                    key={btn.tab}
                    type="button"
                    tabIndex={-1}
                    aria-label={btn.label}
                    aria-expanded={isActive}
                    title={btn.label}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleDrawer(btn.tab);
                    }}
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center border-2 transition-transform duration-150 active:translate-y-0.5 ${
                      isActive
                        ? 'bg-[#facc15] border-[#111827] ring-2 ring-white shadow-[0_3px_0_#111827]'
                        : 'bg-[#1e293b]/72 hover:bg-[#1e293b]/90 border-white ring-1 ring-[#111827]/75 shadow-[0_3px_0_rgba(15,23,42,0.65)]'
                    }`}
                  >
                    {btn.renderIcon()}
                  </button>
                );
              })}
            </nav>

            {/* Open Cool-Blue BSS Side Drawer docked cleanly beneath top-left strip */}
            {activeDrawer && (
              <BssSideDrawer
                tab={activeDrawer}
                snapshot={snapshot}
                saveFeedback={saveFeedback}
                onClose={onCloseDrawer}
                onSave={onSave}
                onToggleMute={onToggleMute}
                onRespawn={onRespawn}
                onCameraDistanceChange={onCameraDistanceChange}
              />
            )}
          </div>

          {/* Top-Center Side-by-Side White-Framed Dark-Outlined Honey & Pollen Bars (Authentic BSS) */}
          <div className="hidden md:flex items-center gap-2.5 absolute left-1/2 -translate-x-1/2 top-0">
            {/* Honey Bar */}
            <div className="flex items-stretch rounded-lg overflow-hidden border-[2.5px] border-white ring-2 ring-[#111827]/85 bg-[#444950]/95 shadow-[0_3px_0_rgba(15,23,42,0.65)]">
              <div className="px-3 py-1 bg-white text-[#111827] font-display font-extrabold text-sm flex items-center tracking-tight">
                Honey
              </div>
              <div
                className="px-3.5 py-1 min-w-[136px] font-mono-num font-extrabold text-base text-[#fde047] flex items-center justify-start [text-shadow:0_1.5px_0_rgba(0,0,0,0.8)]"
                data-testid="hud-honey"
              >
                {snapshot.honey.toLocaleString()}
              </div>
            </div>

            {/* Pollen Bar */}
            <div className="flex items-stretch rounded-lg overflow-hidden border-[2.5px] border-white ring-2 ring-[#111827]/85 bg-[#444950]/95 shadow-[0_3px_0_rgba(15,23,42,0.65)]">
              <div className="px-3 py-1 bg-white text-[#111827] font-display font-extrabold text-sm flex items-center tracking-tight">
                Pollen
              </div>
              <div className="relative px-3.5 py-1 min-w-[158px] flex items-center justify-start overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 transition-transform duration-150 origin-left"
                  style={{
                    width: '100%',
                    backgroundColor: fillBarColor,
                    transform: `scaleX(${fillPct / 100})`,
                  }}
                />
                <span
                  className="relative z-10 font-mono-num font-extrabold text-base text-white [text-shadow:0_1.5px_0_rgba(0,0,0,0.85)]"
                  data-testid="hud-pollen"
                >
                  {snapshot.pollen.toLocaleString()} /{' '}
                  {snapshot.backpackCapacity.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right Compact Utility Controls: Red '?' Help + Sound + Pause */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 z-10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Controls and Field Guide"
                title="Controls & Guide"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleDrawer('help');
                }}
                className="w-9 h-9 rounded-full bg-[#dc2626] hover:bg-[#ef4444] active:translate-y-0.5 text-white font-display font-bold text-lg border-2 border-white shadow-[0_2px_0_rgba(15,23,42,0.55)] flex items-center justify-center"
              >
                ?
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={snapshot.muted ? 'Unmute Audio' : 'Mute Audio'}
                title={snapshot.muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-9 h-9 rounded-lg bg-[#1e293b]/65 hover:bg-[#1e293b]/85 active:translate-y-0.5 border-2 border-white/85 shadow-[0_2px_0_rgba(15,23,42,0.55)] flex items-center justify-center"
              >
                <SoundIcon muted={snapshot.muted} className="w-5 h-5" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Game"
                title="Pause [Esc / P]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="w-9 h-9 rounded-lg bg-[#1e293b]/65 hover:bg-[#1e293b]/85 active:translate-y-0.5 border-2 border-white/85 shadow-[0_2px_0_rgba(15,23,42,0.55)] flex items-center justify-center"
              >
                <PauseIcon className="w-5 h-5" />
              </button>
            </div>

            {saveFeedback && (
              <div
                role="status"
                aria-live="polite"
                className="px-2.5 py-1 rounded-md bg-[#1c7c2c] border border-white text-[11px] font-bold text-white shadow"
              >
                {saveFeedback}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Compact Honey & Pollen Row (< md only so nothing overlaps top corners) */}
        <div className="flex md:hidden items-center justify-center gap-2">
          <div className="flex items-stretch rounded-md overflow-hidden border-2 border-white bg-[#4b5056]/92 shadow">
            <span className="px-2 py-0.5 bg-white text-[#1e293b] font-display font-bold text-xs flex items-center">
              Honey
            </span>
            <span className="px-2.5 py-0.5 font-mono-num font-bold text-xs text-[#fde047]">
              {snapshot.honey.toLocaleString()}
            </span>
          </div>
          <div className="flex items-stretch rounded-md overflow-hidden border-2 border-white bg-[#4b5056]/92 shadow">
            <span className="px-2 py-0.5 bg-white text-[#1e293b] font-display font-bold text-xs flex items-center">
              Pollen
            </span>
            <span className="px-2.5 py-0.5 font-mono-num font-bold text-xs text-white">
              {snapshot.pollen.toLocaleString()}/{snapshot.backpackCapacity}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Perimeter Cluster: Active Notice, Proximity Prompt, Compact Hotbar & Zone Name */}
      <div className="flex flex-col items-center gap-2">
        {/* Non-blocking World Interaction Notice */}
        {snapshot.activeNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="world-notice"
            className="pointer-events-auto max-w-md w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#1e293b]/92 border-2 border-[#facc15] text-white shadow-[0_4px_0_rgba(15,23,42,0.6)] flex items-start justify-between gap-3"
          >
            <div>
              <div className="font-display font-bold text-sm text-[#fde047]">
                {snapshot.activeNotice.title}
              </div>
              <p className="text-xs text-white/95 leading-snug mt-0.5">
                {snapshot.activeNotice.body}
              </p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Dismiss notice"
              onClick={(e) => {
                e.currentTarget.blur();
                onDismissNotice();
              }}
              className="text-xs font-bold text-white/80 hover:text-white px-1"
            >
              X
            </button>
          </div>
        )}

        {/* Interactive Proximity Prompt Button ([E] Claim Hive #3, Talk to Black Bear, etc.) */}
        {snapshot.nearbyPrompt && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="interact-prompt"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] active:translate-y-0.5 text-[#1e293b] border-[2.5px] border-[#1e293b] shadow-[0_4px_0_#1e293b] font-display font-bold text-sm transition-transform duration-150"
          >
            <span className="px-1.5 py-0.5 rounded bg-[#1e293b] text-[#fde047] font-mono-num text-xs">
              E
            </span>
            <span>{snapshot.nearbyPrompt.actionText}</span>
          </button>
        )}

        {/* Bottom-Center Compact BSS Item Hotbar + Bottom Corner Labels */}
        <div className="w-full flex items-end justify-between gap-2">
          <div className="hidden sm:block text-xs font-semibold text-white [text-shadow:0_1.5px_2px_rgba(15,23,42,0.95)]">
            WASD Move · Space Jump · Drag Orbit · E Interact
          </div>

          {/* 4-Slot Compact Translucent Hotbar (shops/coconut-cave.webp style) */}
          <div
            className="pointer-events-auto mx-auto sm:mx-0 flex items-center gap-1.5"
            aria-label="Tool Hotbar"
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label="Use Scooper Collector"
              title="Scooper Collector [Click / F]"
              onClick={(e) => {
                e.currentTarget.blur();
                onSwingScooper();
              }}
              className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-xl bg-white/80 hover:bg-white/95 border-[2.5px] border-[#facc15] shadow-[0_3px_0_rgba(15,23,42,0.55)] flex items-center justify-center active:translate-y-0.5"
            >
              <span className="absolute top-0.5 left-1 text-[10px] font-mono-num font-bold text-[#1e293b]">
                [1]
              </span>
              <ScooperToolIcon className="w-7 h-7 mt-1" />
            </button>
            {[2, 3, 4].map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-xl bg-white/30 border-2 border-white/75 flex items-center justify-center"
              >
                <span className="absolute top-0.5 left-1 text-[10px] font-mono-num font-bold text-white [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]">
                  [{slot}]
                </span>
              </div>
            ))}
          </div>

          <div
            data-testid="hud-zone"
            className="font-display text-xs sm:text-sm font-bold tracking-wide text-white [text-shadow:0_1.5px_2px_rgba(15,23,42,0.95)] text-right shrink-0"
          >
            {snapshot.zoneName}
          </div>
        </div>
      </div>
    </div>
  );
};
