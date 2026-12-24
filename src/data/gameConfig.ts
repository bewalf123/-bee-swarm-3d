export const GAME_CONFIG = {
  title: 'Honeycomb Valley',
  saveStorageKey: 'honeycomb_valley_save_v1',
  maxDeltaSeconds: 0.05,
  worldScale: {
    unitSystem: 'roblox_studs',
    studsPerUnit: 1,
    flowerTileSizeStuds: 4,
    defaultSpawn: { x: 0, y: 0, z: -20 },
  },
  hive: {
    defaultSlots: 25,
    maxSlots: 50,
  },
  starterEquipment: {
    collectorId: 'scooper',
    backpackId: 'pouch',
    backpackCapacity: 200,
  },
  camera: {
    fov: 56,
    near: 0.4,
    far: 2400,
    minDistance: 12,
    maxDistance: 120,
    defaultDistance: 32,
    minPitch: 0.14,
    maxPitch: 1.15,
    defaultPitch: 0.32,
    defaultYaw: 0.45,
  },
} as const;
