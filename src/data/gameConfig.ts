export const GAME_CONFIG = {
  title: 'Honeycomb Valley',
  saveStorageKey: 'honeycomb_valley_save_v1',
  maxDeltaSeconds: 0.05,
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
    fov: 54,
    near: 0.15,
    far: 480,
    minDistance: 7,
    maxDistance: 42,
    defaultDistance: 15.5,
    minPitch: 0.14,
    maxPitch: 1.15,
    defaultPitch: 0.32,
    defaultYaw: 0.45,
  },
} as const;
