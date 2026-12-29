import React from 'react';
import { BssDrawerTab, EngineHudSnapshot } from '../../game/core/GameEngine';
import { FOLLOW_CAMERA_CONFIG } from '../../game/player/FollowCamera';

interface BssSideDrawerProps {
  tab: BssDrawerTab;
  snapshot: EngineHudSnapshot;
  saveFeedback: string | null;
  onClose: () => void;
  onSave: () => void;
  onToggleMute: () => void;
  onRespawn: () => void;
  onCameraDistanceChange: (distance: number) => void;
}

const TAB_TITLES: Record<BssDrawerTab, string> = {
  inventory: 'Inventory & Gear',
  quests: 'Quests & Orientation',
  bees: 'Hive & Bees',
  badges: 'Badges',
  settings: 'System',
  shop: 'Noob Shop Catalog',
  help: 'Controls & Field Guide',
};

const NOOB_SHOP_PREVIEW = [
  { name: 'Scooper', type: 'Collector', cost: 'Equipped', stat: '2 Pollen / 0.8s' },
  { name: 'Pouch', type: 'Backpack', cost: 'Equipped', stat: '200 Capacity' },
  { name: 'Jar', type: 'Backpack', cost: '650 Honey', stat: '750 Capacity' },
  { name: 'Rake', type: 'Collector', cost: '800 Honey', stat: '6 Pollen / 0.7s' },
  { name: 'Clippers', type: 'Collector', cost: '2,200 Honey', stat: '9 Pollen / 0.6s' },
  { name: 'Backpack', type: 'Backpack', cost: '5,500 Honey', stat: '3,500 Capacity' },
];

export const BssSideDrawer: React.FC<BssSideDrawerProps> = ({
  tab,
  snapshot,
  saveFeedback,
  onClose,
  onSave,
  onToggleMute,
  onRespawn,
  onCameraDistanceChange,
}) => {
  return (
    <aside
      role="region"
      aria-label={TAB_TITLES[tab]}
      data-testid="bss-side-drawer"
      className="pointer-events-auto w-[300px] sm:w-[330px] max-h-[66vh] flex flex-col rounded-xl bg-[#bfd4e8] border-[3px] border-[#1f3142] shadow-[0_6px_0_rgba(18,28,38,0.62)] overflow-hidden"
    >
      {/* Crisp BSS Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#4a749e] border-b-2 border-[#1f3142]">
        <h2 className="font-display text-lg font-bold text-white tracking-wide [text-shadow:0_1.5px_0_#1f3142]">
          {TAB_TITLES[tab]}
        </h2>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close panel"
          onClick={(e) => {
            e.currentTarget.blur();
            onClose();
          }}
          className="w-7 h-7 rounded-md bg-[#dc2626] hover:bg-[#ef4444] text-white font-bold text-sm border-2 border-[#1f3142] flex items-center justify-center"
        >
          X
        </button>
      </div>

      {/* Body Content */}
      <div className="p-3 overflow-y-auto space-y-2.5 text-[#14202b] text-xs">
        {tab === 'inventory' && (
          <>
            <div className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] p-2.5">
              <div className="font-bold text-sm text-[#172838]">Starter Equipment</div>
              <div className="mt-1.5 flex justify-between border-b border-[#c5d7e8] pb-1">
                <span className="font-semibold">Collector</span>
                <span className="font-mono-num font-bold">Scooper</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="font-semibold">Backpack</span>
                <span className="font-mono-num font-bold">
                  Pouch ({snapshot.backpackCapacity})
                </span>
              </div>
            </div>
            <div className="rounded-lg bg-[#d9e7f5] border border-[#8baac9] p-2.5 text-[#263d54]">
              Pollen harvesting and egg hatching open in upcoming Stages 2–6. Swing your Scooper anytime with Left-Click or [F].
            </div>
          </>
        )}

        {tab === 'quests' && (
          <>
            <div className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] p-2.5">
              <div className="font-bold text-sm text-[#172838]">
                Black Bear: Starter Tour
              </div>
              <p className="text-[11px] text-[#324d66] mt-0.5">
                Explore Honeycomb Valley and claim your personal Hive.
              </p>
              <ul className="mt-2 space-y-1.5">
                {[
                  { label: 'Claim a Hive in the Six-Hive Row', done: snapshot.checklist.claimedHive },
                  { label: 'Inspect the Noob Shop', done: snapshot.checklist.visitedNoobShop },
                  { label: 'Climb the yellow ramp to 5-Bee Zone', done: snapshot.checklist.reachedFiveBeeZone },
                  { label: 'Inspect the 5-Bee Basic Bee Gate', done: snapshot.checklist.inspectedFiveBeeGate },
                ].map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center gap-2 font-semibold"
                  >
                    <span
                      className={`w-4 h-4 rounded-sm flex items-center justify-center text-[10px] font-bold border border-[#1f3142] ${
                        item.done
                          ? 'bg-[#1c7c2c] text-white'
                          : 'bg-white text-[#64748b]'
                      }`}
                    >
                      {item.done ? '✓' : ''}
                    </span>
                    <span className={item.done ? 'line-through text-[#3c6e47]' : ''}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {tab === 'bees' && (
          <>
            <div className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] p-2.5">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm">Personal Hive</span>
                <span className="font-mono-num font-bold text-[#1c7c2c]">
                  {snapshot.claimedHiveIndex !== null
                    ? `Hive #${snapshot.claimedHiveIndex + 1}`
                    : 'Unclaimed'}
                </span>
              </div>
              <div className="mt-1 flex justify-between text-[#2a4258]">
                <span>Unlocked Slots</span>
                <span className="font-mono-num font-bold">
                  {snapshot.beeCount} / {snapshot.unlockedHiveSlots}
                </span>
              </div>
            </div>

            {snapshot.claimedHiveIndex === null ? (
              <div className="rounded-lg bg-[#fef3c7] border border-[#d97706] p-2.5 text-[#5c360b] font-semibold">
                Walk south to the Six-Hive Row, step on any circular yellow/white pad, and press [E] to claim your Hive!
              </div>
            ) : (
              <div className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] p-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-[#172838]">
                    Slot #1 · Basic Bee
                  </div>
                  <div className="text-[11px] text-[#3a526a]">
                    Common · Colorless · Lv. 1
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#b47435] text-white font-bold text-[11px]">
                  Active
                </span>
              </div>
            )}
          </>
        )}

        {tab === 'badges' && (
          <div className="space-y-1.5">
            {[
              { name: 'Honey Badge', target: '0 / 1,000 Honey' },
              { name: 'Dandelion Field', target: '0 / 1,000 Pollen' },
              { name: 'Sunflower Field', target: '0 / 1,000 Pollen' },
              { name: 'Quest Badge', target: '0 / 5 Quests' },
            ].map((badge) => (
              <div
                key={badge.name}
                className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] px-2.5 py-2 flex items-center justify-between"
              >
                <span className="font-bold text-[#172838]">{badge.name}</span>
                <span className="font-mono-num text-[11px] text-[#3b556e]">
                  {badge.target}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-2.5">
            <div className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">Game Audio [M]</span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  className={`px-3 py-1 rounded font-bold text-white border border-[#1f3142] ${
                    snapshot.muted ? 'bg-[#b91c1c]' : 'bg-[#1c7c2c]'
                  }`}
                >
                  {snapshot.muted ? 'OFF' : 'ON'}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="cam-zoom-range" className="font-bold">
                    Camera Distance
                  </label>
                  <span className="font-mono-num font-bold">
                    {snapshot.cameraDistance.toFixed(0)} studs
                  </span>
                </div>
                <input
                  id="cam-zoom-range"
                  type="range"
                  min={FOLLOW_CAMERA_CONFIG.minDistance}
                  max={FOLLOW_CAMERA_CONFIG.maxDistance}
                  step={1}
                  value={snapshot.cameraDistance}
                  onChange={(e) =>
                    onCameraDistanceChange(Number(e.target.value))
                  }
                  className="w-full accent-[#1c7c2c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSave();
                }}
                className="py-2 rounded-lg bg-[#1c7c2c] hover:bg-[#15803d] text-white font-bold border-2 border-[#1f3142]"
              >
                {saveFeedback ?? 'Save Now'}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRespawn();
                }}
                className="py-2 rounded-lg bg-[#d97706] hover:bg-[#f59e0b] text-white font-bold border-2 border-[#1f3142]"
              >
                Respawn [R]
              </button>
            </div>
          </div>
        )}

        {tab === 'shop' && (
          <div className="space-y-1.5">
            {NOOB_SHOP_PREVIEW.map((item) => (
              <div
                key={item.name}
                className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] px-2.5 py-2 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-[#172838]">{item.name}</div>
                  <div className="text-[11px] text-[#3b556e]">
                    {item.type} · {item.stat}
                  </div>
                </div>
                <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#2c4a69] text-[#fef08a] shrink-0">
                  {item.cost}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'help' && (
          <div className="rounded-lg bg-[#e6f0fa] border border-[#7ea1c4] p-2.5 space-y-1.5">
            {[
              ['WASD / Arrows', 'Move Beekeeper'],
              ['Space', 'Jump'],
              ['Drag / Q & C', 'Orbit Camera'],
              ['Mouse Wheel', 'Zoom In / Out'],
              ['E', 'Interact / Claim Hive'],
              ['Click / F', 'Swing Scooper'],
              ['R', 'Respawn at Spawn'],
              ['M / Esc', 'Mute / Pause'],
            ].map(([key, desc]) => (
              <div key={key} className="flex items-center justify-between gap-2">
                <span className="font-mono-num font-bold bg-white px-1.5 py-0.5 rounded border border-[#94b2cf]">
                  {key}
                </span>
                <span className="text-[#1f3347] font-semibold">{desc}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
