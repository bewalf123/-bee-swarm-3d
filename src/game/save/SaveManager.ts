import { GAME_CONFIG } from '../../data/gameConfig';
import {
  SaveData,
  createDefaultSave,
  deserializeSave,
  serializeSave,
} from './saveSchema';

export class SaveManager {
  private readonly storageKey: string;
  private current: SaveData;
  private hasExistingSaveFlag = false;

  constructor(storageKey: string = GAME_CONFIG.saveStorageKey) {
    this.storageKey = storageKey;
    this.current = this.loadFromStorage();
  }

  private loadFromStorage(): SaveData {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultSave();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (raw !== null) {
        this.hasExistingSaveFlag = true;
      }
      const { data } = deserializeSave(raw);
      return data;
    } catch {
      return createDefaultSave();
    }
  }

  public getState(): SaveData {
    return this.current;
  }

  public hasSavedProgress(): boolean {
    return this.hasExistingSaveFlag;
  }

  public update(mutator: (draft: SaveData) => void): SaveData {
    mutator(this.current);
    return this.current;
  }

  public save(): boolean {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    try {
      this.current.savedAt = Date.now();
      window.localStorage.setItem(this.storageKey, serializeSave(this.current));
      this.hasExistingSaveFlag = true;
      return true;
    } catch {
      return false;
    }
  }

  public reset(): SaveData {
    this.current = createDefaultSave();
    this.hasExistingSaveFlag = false;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(this.storageKey);
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
    return this.current;
  }
}
