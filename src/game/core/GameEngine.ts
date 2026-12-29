import * as THREE from 'three';
import { GAME_CONFIG } from '../../data/gameConfig';
import { AudioManager } from './AudioManager';
import { clampDeltaTime, clampNumber, dampValue } from './loopMath';
import { createGameRenderer, RendererContext } from './rendererSetup';
import { InputManager } from './InputManager';
import { WorldEnvironment } from '../world/WorldEnvironment';
import {
  InteractiveLandmarkDef,
  InteractiveLandmarkKind,
  findNearestInteractiveLandmark,
  getZoneNameAt,
} from '../world/worldTerrain';
import { PlayerCharacter } from '../player/PlayerCharacter';
import {
  FOLLOW_CAMERA_CONFIG,
  FollowCameraState,
  clampCameraZoom,
  createFollowCameraState,
  stepFollowCamera,
} from '../player/FollowCamera';
import {
  PLAYER_PHYSICS_CONFIG,
  PlayerPhysicsState,
  PlayerStepEvents,
  createInitialPlayerState,
  launchPlayerFromCannon,
  respawnPlayer,
  stepPlayerPhysics,
  stepSubPlacePhysics,
  teleportPlayer,
} from '../player/playerPhysics';
import { SaveManager } from '../save/SaveManager';
import { SaveData } from '../save/saveSchema';
import { getLandmarkReference } from '../../data/worldReferenceLoader';
import { canAccessProgressionGate } from '../world/progressionGateAccess';
import {
  type CannonId,
  type TeleporterId,
  checkCannonAccess,
  checkTeleporterAccess,
} from '../world/worldTransport';
import {
  type SubPlaceId,
  checkSubPlaceAccess,
  getSubPlaceDef,
} from '../world/worldSubPlaces';

export type GameLifecycleState = 'title' | 'playing' | 'paused';

export type BssDrawerTab =
  | 'inventory'
  | 'quests'
  | 'bees'
  | 'badges'
  | 'settings'
  | 'shop'
  | 'help';

export interface NearbyInteractionPrompt {
  landmarkId: string;
  kind: InteractiveLandmarkKind;
  title: string;
  actionText: string;
}

export interface WorldNotice {
  title: string;
  body: string;
  openDrawerTab?: BssDrawerTab;
}

export interface StarterChecklistState {
  claimedHive: boolean;
  visitedNoobShop: boolean;
  inspectedFiveBeeGate: boolean;
  reachedFiveBeeZone: boolean;
}

export interface EngineHudSnapshot {
  gameState: GameLifecycleState;
  honey: number;
  pollen: number;
  backpackCapacity: number;
  unlockedHiveSlots: number;
  claimedHiveIndex: number | null;
  beeCount: number;
  zoneName: string;
  cameraDistance: number;
  muted: boolean;
  hasSavedProgress: boolean;
  contextLost: boolean;
  nearbyPrompt: NearbyInteractionPrompt | null;
  activeNotice: WorldNotice | null;
  checklist: StarterChecklistState;
}

export interface GameEngineCallbacks {
  onSnapshotChange: (snapshot: EngineHudSnapshot) => void;
}

const _titleLookTarget = new THREE.Vector3(3.5, 4.0, -7.5);
const _idleEvents: PlayerStepEvents = {
  justJumped: false,
  justLanded: false,
  landImpactSpeed: 0,
  justRespawned: false,
  bouncedFromZone: null,
  bouncedRequiredBees: null,
  horizontalSpeed: 0,
  distanceMoved: 0,
};

function isFiveBeeZoneName(zoneName: string): boolean {
  return (
    zoneName === '5-Bee Zone' ||
    zoneName === 'Spider Field' ||
    zoneName === 'Strawberry Field' ||
    zoneName === 'Bamboo Field'
  );
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly rendererCtx: RendererContext;
  private readonly worldEnvironment: WorldEnvironment;
  private readonly playerCharacter: PlayerCharacter;
  private readonly playerState: PlayerPhysicsState;
  private readonly followCam: FollowCameraState;
  private readonly input: InputManager;
  private readonly saveManager: SaveManager;
  private readonly audio: AudioManager;

  private gameState: GameLifecycleState = 'title';
  private currentZoneName = 'Starter Zone';
  private activeSubPlace: SubPlaceId | null = null;
  private subPlaceReturnAnchor: { x: number; y: number; z: number; facingYaw: number } | null = null;
  private contextLost = false;
  private disposed = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private simElapsed = 0;

  private nearbyLandmark: InteractiveLandmarkDef | null = null;
  private activeNotice: WorldNotice | null = null;
  private noticeClearTimer = 0;
  private readonly cannonCooldownUntil = new Map<CannonId, number>();
  private checklist: StarterChecklistState = {
    claimedHive: false,
    visitedNoobShop: false,
    inspectedFiveBeeGate: false,
    reachedFiveBeeZone: false,
  };

  // Pointer drag vs click detection for smooth orbit + Scooper swing
  private isDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragMoved = false;

  private resizeObserver: ResizeObserver | null = null;
  private readonly verificationCamMode: 'hive' | 'hivefront' | 'field' | 'topdown' | null = null;

  constructor(
    container: HTMLElement,
    initialState: GameLifecycleState,
    callbacks: GameEngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.gameState = initialState;

    if (typeof window !== 'undefined') {
      const camParam = new URLSearchParams(window.location.search).get('cam');
      if (
        camParam === 'hive' ||
        camParam === 'hivefront' ||
        camParam === 'field' ||
        camParam === 'topdown'
      ) {
        this.verificationCamMode = camParam;
      }
    }

    this.saveManager = new SaveManager();
    const saveState = this.saveManager.getState();
    this.audio = new AudioManager(saveState.settings.muted);
    this.input = new InputManager();

    this.checklist.claimedHive = saveState.hive.claimedHiveIndex !== null;

    this.playerState = createInitialPlayerState(
      saveState.player.position.x,
      saveState.player.position.z,
      saveState.player.position.y,
    );
    this.currentZoneName = getZoneNameAt(this.playerState.x, this.playerState.z, this.playerState.y);
    if (isFiveBeeZoneName(this.currentZoneName)) {
      this.checklist.reachedFiveBeeZone = true;
    }

    const initialZoom = clampCameraZoom(
      saveState.settings.cameraDistance || FOLLOW_CAMERA_CONFIG.defaultDistance,
    );
    this.followCam = createFollowCameraState(
      this.playerState.x,
      this.playerState.y,
      this.playerState.z,
      initialZoom,
    );

    this.scene = new THREE.Scene();

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.camera.fov,
      width / height,
      GAME_CONFIG.camera.near,
      GAME_CONFIG.camera.far,
    );

    this.rendererCtx = createGameRenderer(
      container,
      this.scene,
      () => {
        this.contextLost = true;
        this.emitSnapshot();
      },
      () => {
        this.contextLost = false;
        this.emitSnapshot();
        this.renderSingleFrame();
      },
    );

    const maxAnisotropy =
      this.rendererCtx.renderer.capabilities.getMaxAnisotropy();
    this.worldEnvironment = new WorldEnvironment(
      this.scene,
      maxAnisotropy,
      this.rendererCtx.isSoftwareGl,
      saveState.hive.claimedHiveIndex,
    );
    this.playerCharacter = new PlayerCharacter(
      this.scene,
      this.rendererCtx.isSoftwareGl,
    );
    const fillRatio =
      saveState.equipment.backpackCapacity > 0
        ? saveState.economy.pollen / saveState.equipment.backpackCapacity
        : 0;
    this.playerCharacter.setPollenFillRatio(fillRatio);
    this.playerCharacter.sync(this.playerState, _idleEvents, 0.016, 0);

    if (!this.rendererCtx.isSoftwareGl) {
      this.rendererCtx.renderer.compile(this.scene, this.camera);
    }

    this.nearbyLandmark = findNearestInteractiveLandmark(
      this.playerState.x,
      this.playerState.y,
      this.playerState.z,
    );
    this.applyCameraPosition(1);
    this.attachEvents();
    this.syncBodyState();
    this.emitSnapshot();

    this.renderSingleFrame();
    this.lastTimestamp = performance.now();
    this.scheduleNextTick();
  }

  private attachEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.rendererCtx.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private detachEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChange,
    );

    const dom = this.rendererCtx.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private handleContextMenu = (event: MouseEvent): void => {
    if (this.gameState === 'playing') {
      event.preventDefault();
    }
  };

  private handleWindowBlur = (): void => {
    this.isDragging = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.isDragging = false;
    } else {
      this.lastTimestamp = performance.now();
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(
      1,
      this.container.clientHeight || window.innerHeight,
    );
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.rendererCtx.renderer.setSize(width, height);
    if (this.gameState === 'paused') {
      this.renderSingleFrame();
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    if (this.gameState !== 'playing') return;
    if (event.button !== 0 && event.button !== 2) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.pointerDownX = event.clientX;
    this.pointerDownY = event.clientY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.isDragging || this.gameState !== 'playing') return;
    const dx = event.clientX - this.lastPointerX;
    const dy = event.clientY - this.lastPointerY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;

    if (
      Math.hypot(
        event.clientX - this.pointerDownX,
        event.clientY - this.pointerDownY,
      ) > 5
    ) {
      this.dragMoved = true;
    }

    this.followCam.targetYaw -= dx * 0.0068;
    this.followCam.targetPitch = clampNumber(
      this.followCam.targetPitch + dy * 0.0046,
      FOLLOW_CAMERA_CONFIG.minPitch,
      FOLLOW_CAMERA_CONFIG.maxPitch,
    );
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (
      this.isDragging &&
      !this.dragMoved &&
      event.button === 0 &&
      this.gameState === 'playing'
    ) {
      this.triggerScooperSwing();
    }
    this.isDragging = false;
  };

  private handleWheel = (event: WheelEvent): void => {
    if (this.gameState !== 'playing') return;
    event.preventDefault();
    this.setCameraDistance(
      this.followCam.desiredDistance + event.deltaY * 0.03,
    );
  };

  public setCameraDistance(distance: number): void {
    const clamped = clampCameraZoom(distance);
    this.followCam.desiredDistance = clamped;
    this.saveManager.update((draft) => {
      draft.settings.cameraDistance = Number(clamped.toFixed(2));
    });
    this.emitSnapshot();
  }

  public triggerScooperSwing(): void {
    if (this.gameState !== 'playing') return;
    this.playerCharacter.triggerScooperSwing();
    this.audio.playUiClick(1.22);
    if (this.activeSubPlace !== null) {
      return;
    }
    // Stage 3 calibrated reach/radius for canonical 4x4 stud flower tiles (harvests a ~3-9 tile patch ahead)
    const harvestX =
      this.playerState.x + Math.sin(this.playerState.facingYaw) * 6.0;
    const harvestZ =
      this.playerState.z + Math.cos(this.playerState.facingYaw) * 6.0;
    this.worldEnvironment.harvestFlowersAt(
      harvestX,
      harvestZ,
      7.0,
      45,
      this.playerState.y,
    );
    this.syncBodyState();
  }

  private enterSubPlace(subPlaceId: SubPlaceId): WorldNotice {
    const def = getSubPlaceDef(subPlaceId);
    this.subPlaceReturnAnchor = {
      x: def.returnAnchor.x,
      y: def.returnAnchor.y,
      z: def.returnAnchor.z,
      facingYaw: def.returnFacingYaw,
    };
    this.activeSubPlace = subPlaceId;
    this.worldEnvironment.setActiveSubPlace(subPlaceId, this.scene);

    this.playerState.x = def.roomSpawn.x;
    this.playerState.y = def.roomSpawn.y;
    this.playerState.z = def.roomSpawn.z;
    this.playerState.vx = 0;
    this.playerState.vy = 0;
    this.playerState.vz = 0;
    this.playerState.grounded = true;
    this.playerState.cannonBallistic = false;
    this.playerState.facingYaw = Math.PI;
    this.followCam.targetYaw = 0;
    this.currentZoneName = def.name;
    this.nearbyLandmark = null;
    this.audio.playStartChime();

    return {
      title: `Entered ${def.name}`,
      body: `${def.notes} Walk to the Return to Mountain portal (or press R) to return cleanly.`,
    };
  }

  private exitSubPlace(returnToDefaultSpawn = false): WorldNotice | null {
    if (this.activeSubPlace === null) return null;
    const prevDef = getSubPlaceDef(this.activeSubPlace);
    const anchor = this.subPlaceReturnAnchor;
    this.activeSubPlace = null;
    this.subPlaceReturnAnchor = null;
    this.worldEnvironment.setActiveSubPlace(null, this.scene);

    if (returnToDefaultSpawn || !anchor) {
      const spawn = this.saveManager.getState().player.spawnPosition;
      respawnPlayer(this.playerState, spawn.x, spawn.z);
    } else {
      teleportPlayer(
        this.playerState,
        anchor.x,
        anchor.y,
        anchor.z,
        anchor.facingYaw,
      );
    }

    this.currentZoneName = getZoneNameAt(
      this.playerState.x,
      this.playerState.z,
      this.playerState.y,
    );
    this.nearbyLandmark = findNearestInteractiveLandmark(
      this.playerState.x,
      this.playerState.y,
      this.playerState.z,
    );
    this.audio.playRespawn();
    return {
      title: `Returned from ${prevDef.name}`,
      body: `Back on the main mountain (${this.currentZoneName}).`,
    };
  }

  private buildPrompt(
    landmark: InteractiveLandmarkDef | null,
    save: SaveData,
  ): NearbyInteractionPrompt | null {
    if (!landmark) return null;
    if (landmark.kind === 'sub_place_return') {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: landmark.title,
        actionText: 'Return to Main Mountain',
      };
    }
    if (landmark.kind === 'hive_pad') {
      const idx = landmark.hiveIndex ?? 0;
      if (save.hive.claimedHiveIndex === null) {
        return {
          landmarkId: landmark.id,
          kind: landmark.kind,
          title: `Hive #${idx + 1}`,
          actionText: `Claim Hive #${idx + 1}`,
        };
      }
      if (save.hive.claimedHiveIndex === idx) {
        return {
          landmarkId: landmark.id,
          kind: landmark.kind,
          title: `Your Hive #${idx + 1}`,
          actionText: 'Inspect Your Hive',
        };
      }
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: `Hive #${idx + 1}`,
        actionText: 'Already Claimed Another Hive',
      };
    }

    if (landmark.kind === 'black_bear') {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: 'Black Bear',
        actionText: 'Talk to Black Bear',
      };
    }
    if (
      landmark.kind === 'mother_bear' ||
      landmark.kind === 'brown_bear' ||
      landmark.kind === 'panda_bear' ||
      landmark.kind === 'science_bear' ||
      landmark.kind === 'polar_bear' ||
      landmark.kind === 'dapper_bear' ||
      landmark.kind === 'spirit_bear' ||
      landmark.kind === 'onett'
    ) {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: landmark.title,
        actionText: `Talk to ${landmark.title}`,
      };
    }
    if (
      landmark.kind === 'noob_shop' ||
      landmark.kind === 'pro_shop' ||
      landmark.kind === 'mountain_top_shop'
    ) {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: landmark.title,
        actionText: `Inspect ${landmark.title}`,
      };
    }
    if (landmark.kind === 'honey_dispenser') {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: 'Honey Dispenser',
        actionText: 'Check Honey Dispenser',
      };
    }
    if (
      landmark.kind === 'red_cannon' ||
      landmark.kind === 'blue_cannon' ||
      landmark.kind === 'yellow_cannon' ||
      landmark.kind === 'slingshot'
    ) {
      const access = checkCannonAccess(landmark.kind, save.progression.discoveredBeeTypes);
      const cdRemaining = Math.max(
        0,
        (this.cannonCooldownUntil.get(landmark.kind) ?? 0) - this.simElapsed,
      );
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: access.cannon.title,
        actionText: !access.allowed
          ? `Locked (${access.discoveredCount}/${access.requiredCount} Bee Types)`
          : cdRemaining > 0.05
            ? `Cooling Down (${cdRemaining.toFixed(1)}s)`
            : `Launch to ${access.cannon.targetName}`,
      };
    }
    if (landmark.kind === 'teleporter') {
      const access = checkTeleporterAccess(
        landmark.id as TeleporterId,
        save.hive.bees.length,
        save.progression.discoveredBeeTypes,
      );
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: access.teleporter.title,
        actionText: access.allowed
          ? `Teleport to ${access.teleporter.destinationName}`
          : `${access.teleporter.title} Locked`,
      };
    }
    if (landmark.kind === 'ticket_tent') {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: 'Ticket Shop',
        actionText: 'Inspect Ticket Shop',
      };
    }
    if (landmark.kind === 'leaderboard') {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: 'Global Top Honeymakers',
        actionText: 'View Leaderboard',
      };
    }
    if (landmark.kind === 'portal') {
      if (landmark.subPlaceId) {
        const access = checkSubPlaceAccess(
          landmark.subPlaceId,
          save.hive.bees.length,
          save.progression.badges,
          save.inventory.items,
        );
        return {
          landmarkId: landmark.id,
          kind: landmark.kind,
          title: landmark.title,
          actionText: access.allowed
            ? `Enter ${access.subPlace.name}`
            : `Locked (${access.subPlace.name})`,
        };
      }
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: landmark.title,
        actionText: 'Inspect Portal',
      };
    }
    if (landmark.kind === 'bee_gate') {
      const req = landmark.requiredBees ?? 5;
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: landmark.title,
        actionText: `Inspect ${req}-Bee Gate`,
      };
    }
    if (landmark.kind === 'landmark') {
      return {
        landmarkId: landmark.id,
        kind: landmark.kind,
        title: landmark.title,
        actionText: `Inspect ${landmark.title}`,
      };
    }
    return null;
  }

  public triggerNearbyInteraction(): WorldNotice | null {
    if (this.gameState !== 'playing' || !this.nearbyLandmark) return null;
    const landmark = this.nearbyLandmark;
    const save = this.saveManager.getState();
    let notice: WorldNotice | null = null;

    if (landmark.kind === 'hive_pad') {
      const idx = landmark.hiveIndex ?? 0;
      if (save.hive.claimedHiveIndex === null) {
        this.saveManager.update((draft) => {
          draft.hive.claimedHiveIndex = idx;
          if (draft.hive.bees.length === 0) {
            draft.hive.bees.push({
              instanceId: 'starter_basic_bee_1',
              beeTypeId: 'basic',
              slotIndex: 0,
              level: 1,
              bond: 0,
              energy: 20,
              gifted: false,
              mutationId: null,
            });
          }
          if (!draft.progression.discoveredBeeTypes.includes('basic')) {
            draft.progression.discoveredBeeTypes.push('basic');
          }
        });
        this.saveManager.save();
        this.worldEnvironment.setClaimedHive(idx);
        this.checklist.claimedHive = true;
        this.audio.playStartChime();
        notice = {
          title: `Claimed Hive #${idx + 1}!`,
          body: 'Your 25-slot hive is now active with your starter Basic Bee in Slot #1.',
          openDrawerTab: 'bees',
        };
      } else if (save.hive.claimedHiveIndex === idx) {
        this.audio.playUiClick(1.1);
        notice = {
          title: `Your Hive #${idx + 1}`,
          body: `${save.hive.bees.length} / ${save.hive.unlockedSlots} honeycomb slots occupied.`,
          openDrawerTab: 'bees',
        };
      } else {
        this.audio.playUiClick(0.8);
        notice = {
          title: `Hive #${idx + 1}`,
          body: `You already claimed Hive #${save.hive.claimedHiveIndex + 1} in the Six-Hive Row.`,
        };
      }
    } else if (landmark.kind === 'black_bear') {
      this.audio.playUiClick(1.05);
      notice = {
        title: 'Black Bear',
        body:
          save.hive.claimedHiveIndex === null
            ? 'Welcome to Honeycomb Valley! Head to the golden Six-Hive Row behind you to claim your first Hive, then inspect the Noob Shop and 5-Bee Gate.'
            : 'Great work claiming your Hive! Explore the 5 Starter Fields, check out the Noob Shop, and climb the bright yellow ramp to see the 5-Bee Gate.',
        openDrawerTab: 'quests',
      };
    } else if (landmark.kind === 'noob_shop') {
      this.checklist.visitedNoobShop = true;
      this.audio.playUiClick(1.12);
      notice = {
        title: 'Noob Shop',
        body: 'Noob Bear stocks starter Collectors and Backpacks. Equipment purchasing unlocks once pollen harvesting opens in Stage 3.',
        openDrawerTab: 'shop',
      };
    } else if (landmark.kind === 'honey_dispenser') {
      this.audio.playSaveChime();
      notice = {
        title: 'Honey Dispenser',
        body: 'Dispenses free bonus Honey once per hour after your hive economy goes live in Stage 4.',
      };
    } else if (
      landmark.kind === 'red_cannon' ||
      landmark.kind === 'blue_cannon' ||
      landmark.kind === 'yellow_cannon' ||
      landmark.kind === 'slingshot'
    ) {
      const cannonId: CannonId = landmark.kind;
      const access = checkCannonAccess(cannonId, save.progression.discoveredBeeTypes);
      if (!access.allowed) {
        this.audio.playUiClick(0.75);
        notice = {
          title: `${access.cannon.title} — Locked`,
          body: `Requires ${access.requiredCount} discovered bee types (current: ${access.discoveredCount}/${access.requiredCount}). Discover ${access.missingCount} more unique bee type(s) to unlock.`,
        };
      } else {
        const cdEnd = this.cannonCooldownUntil.get(cannonId) ?? 0;
        if (this.simElapsed < cdEnd) {
          const remaining = cdEnd - this.simElapsed;
          this.audio.playUiClick(0.8);
          notice = {
            title: `${access.cannon.title} — Cooling Down`,
            body: `Ready to launch again in ${remaining.toFixed(1)}s.`,
          };
        } else {
          const { origin, launchVelocity, cooldownSeconds } = access.cannon;
          this.playerState.x = origin.x;
          this.playerState.y = origin.y;
          this.playerState.z = origin.z;
          launchPlayerFromCannon(
            this.playerState,
            launchVelocity.vx,
            launchVelocity.vy,
            launchVelocity.vz,
          );
          this.cannonCooldownUntil.set(cannonId, this.simElapsed + cooldownSeconds);
          this.audio.playJump();
          notice = {
            title: `${access.cannon.title} Fired!`,
            body: `Launching along calibrated ballistic arc toward ${access.cannon.targetName}!`,
          };
        }
      }
    } else if (landmark.kind === 'teleporter') {
      const tpId = landmark.id as TeleporterId;
      const access = checkTeleporterAccess(
        tpId,
        save.hive.bees.length,
        save.progression.discoveredBeeTypes,
      );
      if (!access.allowed) {
        this.audio.playUiClick(0.75);
        notice = {
          title: `${access.teleporter.title} — Locked`,
          body: access.reason ?? 'Teleporter requirements not met.',
        };
      } else {
        const { destination, destinationFacingYaw, destinationName } = access.teleporter;
        teleportPlayer(
          this.playerState,
          destination.x,
          destination.y,
          destination.z,
          destinationFacingYaw,
        );
        this.currentZoneName = getZoneNameAt(
          this.playerState.x,
          this.playerState.z,
          this.playerState.y,
        );
        this.audio.playStartChime();
        notice = {
          title: `${access.teleporter.title} Activated!`,
          body: `Warped cleanly to ${destinationName}.`,
        };
      }
    } else if (landmark.kind === 'pro_shop' || landmark.kind === 'mountain_top_shop') {
      this.audio.playUiClick(1.1);
      notice = {
        title: landmark.title,
        body: `Mid-game & endgame collectors, backpacks, and gear unlock here as your hive grows.`,
        openDrawerTab: 'shop',
      };
    } else if (
      landmark.kind === 'mother_bear' ||
      landmark.kind === 'brown_bear' ||
      landmark.kind === 'panda_bear' ||
      landmark.kind === 'science_bear' ||
      landmark.kind === 'polar_bear' ||
      landmark.kind === 'dapper_bear' ||
      landmark.kind === 'spirit_bear' ||
      landmark.kind === 'onett'
    ) {
      this.audio.playUiClick(1.06);
      notice = {
        title: landmark.title,
        body: `${landmark.title} oversees quests and upgrades in this wing of the mountain.`,
        openDrawerTab: 'quests',
      };
    } else if (landmark.kind === 'sub_place_return') {
      notice = this.exitSubPlace(false);
    } else if (landmark.kind === 'portal') {
      if (landmark.subPlaceId) {
        const access = checkSubPlaceAccess(
          landmark.subPlaceId,
          save.hive.bees.length,
          save.progression.badges,
          save.inventory.items,
        );
        if (!access.allowed) {
          this.audio.playUiClick(0.75);
          notice = {
            title: `${landmark.title} — Locked`,
            body: access.reason ?? `Cannot enter ${access.subPlace.name} yet.`,
          };
        } else {
          notice = this.enterSubPlace(landmark.subPlaceId);
        }
      } else {
        this.audio.playUiClick(1.15);
        notice = {
          title: landmark.title,
          body: 'Leads to separate instanced fields off the main overworld.',
        };
      }
    } else if (landmark.kind === 'ticket_tent') {
      this.audio.playUiClick(1.08);
      notice = {
        title: 'Ticket Tent',
        body: 'Spend Tickets here for special Event Bees and boosts once the full economy launches.',
      };
    } else if (landmark.kind === 'leaderboard') {
      this.audio.playUiClick(1.0);
      notice = {
        title: 'Global Top Honeymakers',
        body: `Your current Honey: ${Math.round(save.economy.honey).toLocaleString()}. Claim a hive and gather pollen in upcoming fields to climb the board!`,
      };
    } else if (landmark.kind === 'bee_gate') {
      const req = landmark.requiredBees ?? 5;
      if (req === 5) {
        this.checklist.inspectedFiveBeeGate = true;
      }
      this.audio.playUiClick(0.95);
      const currentBeeCount = save.hive.bees.length;
      const unlocked = canAccessProgressionGate(req, currentBeeCount);
      notice = {
        title: unlocked ? `${landmark.title} — Unlocked` : `${landmark.title} — Locked`,
        body: unlocked
          ? `You have ${currentBeeCount} Bees. This gate is unlocked; you may pass.`
          : `Requires ${req} Bees in your Hive. Current: ${currentBeeCount}/${req}. Add ${req - currentBeeCount} more Bee(s) to unlock this passage.`,
      };
    } else if (landmark.kind === 'landmark') {
      this.audio.playUiClick(1.04);
      const ref = getLandmarkReference(landmark.referenceId ?? landmark.id);
      const notes = ref
        ? `${ref.name} — ${ref.category}, facing ${ref.orientation}. Requires ${ref.required_bees} Bees.`
        : `Canonical ${landmark.title} landmark.`;
      const provenance =
        landmark.isPlaceholderVolume || landmark.coordinateStatus === 'estimated'
          ? ` [Estimated placement — ${landmark.confidenceLevel ?? 'medium'} confidence placeholder]`
          : '';
      notice = {
        title: landmark.title,
        body: `${notes}${provenance}`,
      };
    }

    if (notice) {
      this.activeNotice = notice;
      this.noticeClearTimer = 5.5;
      this.syncBodyState();
      this.emitSnapshot();
    }
    return notice;
  }

  public clearActiveNotice(): void {
    if (!this.activeNotice) return;
    this.activeNotice = null;
    this.noticeClearTimer = 0;
    this.emitSnapshot();
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      const claimedHiveIndex = this.saveManager.getState().hive.claimedHiveIndex;
      const flowerStats = this.worldEnvironment.getFlowerSystemStats();
      const flowerMetrics = this.worldEnvironment.getFlowerRendererMetrics();
      document.body.dataset.state = this.gameState;
      document.body.dataset.zone = this.currentZoneName;
      document.body.dataset.subPlace = this.activeSubPlace ?? 'overworld';
      document.body.dataset.hive =
        claimedHiveIndex === null ? 'unclaimed' : String(claimedHiveIndex + 1);
      document.body.dataset.player = `${this.playerState.x.toFixed(2)},${this.playerState.y.toFixed(2)},${this.playerState.z.toFixed(2)}`;
      document.body.dataset.flowerInstances = String(flowerMetrics.totalInstances);
      document.body.dataset.flowerDrawCalls = String(flowerMetrics.activeDrawCalls);
      document.body.dataset.depletedFlowers = String(
        flowerStats.totalDepletedOrRegenerating,
      );
      document.body.dataset.fullyDepletedFlowers = String(
        flowerStats.totalFullyDepleted,
      );
    }
  }

  public getSnapshot(): EngineHudSnapshot {
    const save: SaveData = this.saveManager.getState();
    return {
      gameState: this.gameState,
      honey: Math.round(save.economy.honey),
      pollen: Math.round(save.economy.pollen),
      backpackCapacity: Math.round(save.equipment.backpackCapacity),
      unlockedHiveSlots: save.hive.unlockedSlots,
      claimedHiveIndex: save.hive.claimedHiveIndex,
      beeCount: save.hive.bees.length,
      zoneName: this.currentZoneName,
      cameraDistance: Number(this.followCam.desiredDistance.toFixed(1)),
      muted: this.audio.isMuted(),
      hasSavedProgress: this.saveManager.hasSavedProgress(),
      contextLost: this.contextLost,
      nearbyPrompt: this.buildPrompt(this.nearbyLandmark, save),
      activeNotice: this.activeNotice,
      checklist: { ...this.checklist },
    };
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshotChange(this.getSnapshot());
  }

  public setGameState(nextState: GameLifecycleState): void {
    if (this.disposed || this.gameState === nextState) return;
    const prevState = this.gameState;
    this.gameState = nextState;
    this.isDragging = false;
    this.input.clearAll();
    this.syncBodyState();

    if (nextState === 'playing') {
      if (prevState === 'title') {
        this.audio.playStartChime();
        this.followCam.targetYaw = 0;
        this.followCam.currentYaw = 0;
        this.followCam.targetPitch = FOLLOW_CAMERA_CONFIG.defaultPitch;
        this.followCam.currentPitch = FOLLOW_CAMERA_CONFIG.defaultPitch;
        stepFollowCamera(
          this.followCam,
          this.playerState.x,
          this.playerState.y,
          this.playerState.z,
          1,
        );
      } else {
        this.audio.playUiClick(1.1);
      }
      this.lastTimestamp = performance.now();
    } else if (nextState === 'paused') {
      this.audio.playUiClick(0.85);
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } else if (nextState === 'title') {
      this.audio.playUiClick(0.9);
      this.activeNotice = null;
    }

    this.emitSnapshot();
  }

  public respawnPlayerNow(): void {
    if (this.activeSubPlace !== null) {
      this.exitSubPlace(true);
    } else {
      const spawn = this.saveManager.getState().player.spawnPosition;
      respawnPlayer(this.playerState, spawn.x, spawn.z);
      this.currentZoneName = getZoneNameAt(this.playerState.x, this.playerState.z, this.playerState.y);
      this.nearbyLandmark = findNearestInteractiveLandmark(
        this.playerState.x,
        this.playerState.y,
        this.playerState.z,
      );
      this.audio.playRespawn();
    }
    this.playerCharacter.sync(
      this.playerState,
      { ..._idleEvents, justRespawned: true },
      0.016,
      this.simElapsed,
    );
    this.followCam.targetYaw = 0;
    this.syncBodyState();
    this.emitSnapshot();
    if (this.gameState === 'paused') {
      this.setGameState('playing');
    }
  }

  public saveProgress(): boolean {
    // Protect save integrity: when inside an isolated sub-place stub room, persist the main-mountain return anchor
    const savePos =
      this.activeSubPlace !== null && this.subPlaceReturnAnchor
        ? this.subPlaceReturnAnchor
        : this.playerState;
    this.saveManager.update((draft) => {
      draft.player.position = {
        x: Number(savePos.x.toFixed(2)),
        y: Number(savePos.y.toFixed(2)),
        z: Number(savePos.z.toFixed(2)),
      };
    });
    const ok = this.saveManager.save();
    if (ok) {
      this.audio.playSaveChime();
    }
    this.emitSnapshot();
    return ok;
  }

  public resetProgress(): void {
    if (this.activeSubPlace !== null) {
      this.activeSubPlace = null;
      this.subPlaceReturnAnchor = null;
      this.worldEnvironment.setActiveSubPlace(null, this.scene);
    }
    const fresh = this.saveManager.reset();
    respawnPlayer(
      this.playerState,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
    );
    this.currentZoneName = getZoneNameAt(this.playerState.x, this.playerState.z, this.playerState.y);
    this.nearbyLandmark = findNearestInteractiveLandmark(
      this.playerState.x,
      this.playerState.y,
      this.playerState.z,
    );
    this.worldEnvironment.setClaimedHive(null);
    this.checklist = {
      claimedHive: false,
      visitedNoobShop: false,
      inspectedFiveBeeGate: false,
      reachedFiveBeeZone: false,
    };
    this.activeNotice = null;
    this.cannonCooldownUntil.clear();
    this.playerCharacter.setPollenFillRatio(0);
    this.playerCharacter.sync(
      this.playerState,
      _idleEvents,
      0.016,
      this.simElapsed,
    );
    this.followCam.desiredDistance = clampCameraZoom(
      fresh.settings.cameraDistance || FOLLOW_CAMERA_CONFIG.defaultDistance,
    );
    this.audio.setMuted(fresh.settings.muted);
    this.audio.playUiClick(0.75);
    this.syncBodyState();
    this.emitSnapshot();
  }

  public toggleMute(): void {
    const nextMuted = !this.audio.isMuted();
    this.audio.setMuted(nextMuted);
    this.saveManager.update((draft) => {
      draft.settings.muted = nextMuted;
    });
    this.saveManager.save();
    if (!nextMuted) {
      this.audio.playUiClick(1.0);
    }
    this.emitSnapshot();
  }

  private applyCameraPosition(dt: number): void {
    if (this.verificationCamMode === 'hive' && this.gameState === 'playing') {
      // Sweeping North-facing 3/4 panorama well above the 52-stud Six-Hive Row roof,
      // framing the Six-Hive Row, West (-X) Red Cannon/Black Bear, East (+X) Noob Shop/Ant Gate, and northern climb
      this.camera.position.set(0.0, 145.0, 110.0);
      _titleLookTarget.set(0.0, 8.0, -65.0);
      this.camera.lookAt(_titleLookTarget);
      return;
    }
    if (this.verificationCamMode === 'hivefront' && this.gameState === 'playing') {
      // Front-facing view of the Six-Hive Row golden panels, honeycomb grids, roof overhangs, and claim pads
      this.camera.position.set(0.0, 26.0, -86.0);
      _titleLookTarget.set(0.0, 20.0, 12.0);
      this.camera.lookAt(_titleLookTarget);
      return;
    }
    if (this.verificationCamMode === 'field' && this.gameState === 'playing') {
      // Close-up of Dandelion & Sunflower flower tiles, giant flora, Basic Egg Shop, and player/bee scale
      this.camera.position.set(42.0, 16.0, -68.0);
      _titleLookTarget.set(66.0, 2.0, -112.0);
      this.camera.lookAt(_titleLookTarget);
      return;
    }
    if (this.verificationCamMode === 'topdown' && this.gameState === 'playing') {
      // High overhead orthographic-like view spanning the full 1:1 stud 0–35 Bee silhouette with top HUD clearance
      if (this.scene.fog !== null) {
        this.scene.fog = null;
      }
      this.worldEnvironment.setSkyDomeVisible(false);
      this.camera.position.set(50.0, 1520.0, -345.0);
      _titleLookTarget.set(50.0, 0.0, -345.5);
      this.camera.lookAt(_titleLookTarget);
      return;
    }

    if (this.gameState === 'title') {
      // Frame the 1:1 stud Starter Plaza cleanly in front of the Six-Hive Row looking uphill
      // across Basic Egg Shop, Dandelion, Mushroom, 5-Bee Gate, and the Mountain Top summit
      const isPortrait = this.camera.aspect < 1;
      const sway = Math.sin(this.simElapsed * 0.22);
      const camX = (isPortrait ? 16.0 : 30.0) + sway * 6.0;
      const camY = isPortrait ? 28.0 : 25.0;
      const camZ = (isPortrait ? -4.0 : -6.0) + Math.cos(this.simElapsed * 0.18) * 3.0;

      this.camera.position.set(
        dampValue(this.camera.position.x, camX, dt >= 1 ? 100 : 3.2, dt),
        dampValue(this.camera.position.y, camY, dt >= 1 ? 100 : 3.2, dt),
        dampValue(this.camera.position.z, camZ, dt >= 1 ? 100 : 3.2, dt),
      );
      _titleLookTarget.set(
        isPortrait ? 6.0 : 6.0,
        isPortrait ? 14.0 : 12.0,
        isPortrait ? -115.0 : -125.0,
      );
      this.camera.lookAt(_titleLookTarget);
      return;
    }

    stepFollowCamera(
      this.followCam,
      this.playerState.x,
      this.playerState.y,
      this.playerState.z,
      dt,
    );
    this.camera.position.set(
      this.followCam.positionX,
      this.followCam.positionY,
      this.followCam.positionZ,
    );
    this.camera.lookAt(
      this.followCam.targetX,
      this.followCam.targetY,
      this.followCam.targetZ,
    );
  }

  private renderSingleFrame(): void {
    if (this.disposed || this.contextLost) return;
    this.rendererCtx.renderer.render(this.scene, this.camera);
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.rendererCtx.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.rendererCtx.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = clampDeltaTime(rawDt);

    if (this.gameState !== 'paused' && !this.contextLost) {
      this.simElapsed += dt;

      if (this.noticeClearTimer > 0) {
        this.noticeClearTimer -= dt;
        if (this.noticeClearTimer <= 0 && this.activeNotice) {
          this.activeNotice = null;
          this.emitSnapshot();
        }
      }

      if (this.gameState === 'title') {
        this.playerCharacter.sync(
          this.playerState,
          _idleEvents,
          dt,
          this.simElapsed,
        );
      } else {
        // Optional keyboard camera orbit (Q/C)
        const camTurn = this.input.getCameraTurnAxis();
        if (camTurn !== 0) {
          this.followCam.targetYaw += camTurn * 2.1 * dt;
        }

        if (this.input.consumeSwingPressed()) {
          this.triggerScooperSwing();
        }

        const axes = this.input.getMoveAxes();
        const respawnPressed = this.input.consumeRespawnPressed();
        const moveInput = {
          forward: axes.forward,
          right: axes.right,
          cameraYaw: this.followCam.currentYaw,
          jumpPressed: this.input.consumeJumpPressed(),
          jumpHeld: this.input.isJumpHeld(),
          respawnPressed,
        };

        let events: PlayerStepEvents;
        let snapshotDirty = false;

        if (this.activeSubPlace !== null) {
          const subDef = getSubPlaceDef(this.activeSubPlace);
          if (respawnPressed) {
            const exitNotice = this.exitSubPlace(false);
            if (exitNotice) {
              this.activeNotice = exitNotice;
              this.noticeClearTimer = 4.5;
            }
            events = { ..._idleEvents, justRespawned: true };
            snapshotDirty = true;
          } else {
            events = stepSubPlacePhysics(
              this.playerState,
              moveInput,
              dt,
              subDef.roomHalfExtent,
            );
            const ret = subDef.roomReturnPortal;
            const distToExit = Math.hypot(
              this.playerState.x - ret.x,
              this.playerState.z - ret.z,
            );
            const nextNearby: InteractiveLandmarkDef | null =
              distToExit <= subDef.roomReturnRadius
                ? {
                    id: 'sub_place_return',
                    kind: 'sub_place_return',
                    title: 'Return to Main Mountain',
                    x: ret.x,
                    y: ret.y,
                    z: ret.z,
                    radius: subDef.roomReturnRadius,
                  }
                : null;
            if (nextNearby?.id !== this.nearbyLandmark?.id) {
              this.nearbyLandmark = nextNearby;
              snapshotDirty = true;
            }
          }
        } else {
          const spawn = this.saveManager.getState().player.spawnPosition;
          events = stepPlayerPhysics(
            this.playerState,
            moveInput,
            dt,
            spawn.x,
            spawn.z,
            this.saveManager.getState().hive.bees.length,
          );

          if (events.bouncedFromZone) {
            this.activeNotice = {
              title: `${events.bouncedFromZone} — Locked`,
              body: `Requires ${events.bouncedRequiredBees ?? 5} Bees in your Hive. Returned to Starter Spawn.`,
            };
            this.noticeClearTimer = 4.5;
            snapshotDirty = true;
          }

          const nextZone = getZoneNameAt(this.playerState.x, this.playerState.z, this.playerState.y);
          if (nextZone !== this.currentZoneName) {
            this.currentZoneName = nextZone;
            if (isFiveBeeZoneName(nextZone) && !this.checklist.reachedFiveBeeZone) {
              this.checklist.reachedFiveBeeZone = true;
            }
            snapshotDirty = true;
          }

          const nextNearby = findNearestInteractiveLandmark(
            this.playerState.x,
            this.playerState.y,
            this.playerState.z,
          );
          if (nextNearby?.id !== this.nearbyLandmark?.id) {
            this.nearbyLandmark = nextNearby;
            snapshotDirty = true;
          }
        }

        const stepSound = this.playerCharacter.sync(
          this.playerState,
          events,
          dt,
          this.simElapsed,
        );

        if (events.justJumped) this.audio.playJump();
        if (events.justLanded) this.audio.playLand(events.landImpactSpeed);
        if (events.justRespawned) this.audio.playRespawn();
        if (stepSound) this.audio.playFootstep();

        if (this.input.consumeInteractPressed() && this.nearbyLandmark) {
          this.triggerNearbyInteraction();
          snapshotDirty = false; // already emitted
        }

        if (snapshotDirty) {
          this.emitSnapshot();
        }
        this.syncBodyState();
      }

      this.worldEnvironment.update(
        dt,
        this.simElapsed,
        this.playerState.x,
        this.playerState.y,
        this.playerState.z,
        this.playerState.facingYaw,
      );

      this.applyCameraPosition(dt);
      this.renderSingleFrame();
    }

    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.detachEvents();
    this.input.dispose();
    this.playerCharacter.dispose(this.scene);
    this.worldEnvironment.dispose(this.scene);
    this.rendererCtx.dispose();
    this.audio.dispose();
  }
}
