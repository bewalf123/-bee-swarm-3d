import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BssDrawerTab,
  EngineHudSnapshot,
  GameEngine,
  GameLifecycleState,
} from './game/core/GameEngine';
import { FOLLOW_CAMERA_CONFIG } from './game/player/FollowCamera';
import { GAME_CONFIG } from './data/gameConfig';
import { TitleOverlay } from './ui/hud/TitleOverlay';
import { GameHud } from './ui/hud/GameHud';
import { PauseModal } from './ui/hud/PauseModal';

function getInitialLifecycleState(): GameLifecycleState {
  if (typeof window === 'undefined') return 'title';
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1' ? 'playing' : 'title';
}

const DEFAULT_SNAPSHOT: EngineHudSnapshot = {
  gameState: 'title',
  honey: 0,
  pollen: 0,
  backpackCapacity: GAME_CONFIG.starterEquipment.backpackCapacity,
  unlockedHiveSlots: GAME_CONFIG.hive.defaultSlots,
  claimedHiveIndex: null,
  beeCount: 0,
  zoneName: 'Starter Zone',
  cameraDistance: FOLLOW_CAMERA_CONFIG.defaultDistance,
  muted: false,
  hasSavedProgress: false,
  contextLost: false,
  nearbyPrompt: null,
  activeNotice: null,
  checklist: {
    claimedHive: false,
    visitedNoobShop: false,
    inspectedFiveBeeGate: false,
    reachedFiveBeeZone: false,
  },
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const feedbackTimerRef = useRef<number>(0);

  const [snapshot, setSnapshot] = useState<EngineHudSnapshot>(() => ({
    ...DEFAULT_SNAPSHOT,
    gameState: getInitialLifecycleState(),
  }));
  const [activeDrawer, setActiveDrawer] = useState<BssDrawerTab | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const showSaveFeedback = useCallback((message: string) => {
    setSaveFeedback(message);
    window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
    }, 1800);
  }, []);

  // Mount Three.js GameEngine once inside isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialState = getInitialLifecycleState();
    const engine = new GameEngine(mountEl, initialState, {
      onSnapshotChange: (next) => {
        setSnapshot(next);
      },
    });
    engineRef.current = engine;

    return () => {
      window.clearTimeout(feedbackTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (Enter/Space on title, Escape/P pause, M mute)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const current = engine.getSnapshot().gameState;

      if (current === 'title' && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        engine.setGameState('playing');
        return;
      }

      if (
        (event.key === 'Escape' || event.key === 'p' || event.key === 'P') &&
        (current === 'playing' || current === 'paused')
      ) {
        event.preventDefault();
        setActiveDrawer(null);
        engine.setGameState(current === 'playing' ? 'paused' : 'playing');
        return;
      }

      if ((event.key === 'm' || event.key === 'M') && current !== 'title') {
        event.preventDefault();
        engine.toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleStart = useCallback(() => {
    setActiveDrawer(null);
    engineRef.current?.setGameState('playing');
  }, []);

  const handlePause = useCallback(() => {
    setActiveDrawer(null);
    engineRef.current?.setGameState('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setGameState('playing');
  }, []);

  const handleRespawn = useCallback(() => {
    engineRef.current?.respawnPlayerNow();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setActiveDrawer(null);
    engineRef.current?.setGameState('title');
  }, []);

  const handleSave = useCallback(() => {
    const ok = engineRef.current?.saveProgress();
    showSaveFeedback(ok ? 'Progress Saved' : 'Save Unavailable');
  }, [showSaveFeedback]);

  const handleResetSave = useCallback(() => {
    engineRef.current?.resetProgress();
    showSaveFeedback('Save Reset');
  }, [showSaveFeedback]);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleDrawer = useCallback((tab: BssDrawerTab) => {
    setActiveDrawer((prev) => (prev === tab ? null : tab));
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setActiveDrawer(null);
  }, []);

  const handleInteract = useCallback(() => {
    const notice = engineRef.current?.triggerNearbyInteraction();
    if (notice?.openDrawerTab) {
      setActiveDrawer(notice.openDrawerTab);
    }
  }, []);

  const handleSwingScooper = useCallback(() => {
    engineRef.current?.triggerScooperSwing();
  }, []);

  const handleDismissNotice = useCallback(() => {
    engineRef.current?.clearActiveNotice();
  }, []);

  const handleCameraDistanceChange = useCallback((distance: number) => {
    engineRef.current?.setCameraDistance(distance);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="Honeycomb Valley 3D World"
      />

      {snapshot.contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f172a]/85 p-6"
        >
          <div className="max-w-sm rounded-2xl bg-[#e6f0fa] border-[3px] border-[#1f3142] p-6 text-center">
            <h2 className="font-display text-2xl font-bold text-[#14202b]">
              Graphics Context Paused
            </h2>
            <p className="text-sm text-[#3b556e] mt-2">
              The 3D WebGL context was interrupted. Waiting for your browser to
              restore graphics automatically.
            </p>
          </div>
        </div>
      )}

      {snapshot.gameState === 'title' && (
        <TitleOverlay
          hasSavedProgress={snapshot.hasSavedProgress}
          onStart={handleStart}
          onResetSave={handleResetSave}
        />
      )}

      {snapshot.gameState === 'playing' && (
        <GameHud
          snapshot={snapshot}
          activeDrawer={activeDrawer}
          saveFeedback={saveFeedback}
          onToggleDrawer={handleToggleDrawer}
          onCloseDrawer={handleCloseDrawer}
          onInteract={handleInteract}
          onSwingScooper={handleSwingScooper}
          onDismissNotice={handleDismissNotice}
          onSave={handleSave}
          onRespawn={handleRespawn}
          onCameraDistanceChange={handleCameraDistanceChange}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
        />
      )}

      {snapshot.gameState === 'paused' && (
        <PauseModal
          snapshot={snapshot}
          saveFeedback={saveFeedback}
          onResume={handleResume}
          onRespawn={handleRespawn}
          onSave={handleSave}
          onReturnToTitle={handleReturnToTitle}
        />
      )}
    </main>
  );
}
