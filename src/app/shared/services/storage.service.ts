import { Injectable } from '@angular/core';
import { DBSchema, IDBPDatabase, deleteDB, openDB } from 'idb';
import { CharacterSave } from '../models/character-save.model';
import { Character } from '../models/character.model';
import { Settings } from '../models/settings.model';
import { Team } from '../models/team.model';

const DB_NAME = 'wuwa-calculator';
const SETTINGS_KEY = 'app';
const BACKUP_VERSION = 1;

/** Exported file: everything saved in the browser */
export interface Backup {
  app: string;
  version: number;
  settings?: Settings;
  characters: CharacterSave[];
  teams: Team[];
}

interface WuwaDB extends DBSchema {
  settings: { key: string; value: Settings };
  characters: { key: number; value: CharacterSave };
  teams: { key: number; value: Team };
}

@Injectable({ providedIn: 'root' })
export class StorageService {

  private db?: Promise<IDBPDatabase<WuwaDB>>;

  private open(): Promise<IDBPDatabase<WuwaDB>> {
    this.db ??= openDB<WuwaDB>(DB_NAME, 2, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('settings');
          db.createObjectStore('characters', { keyPath: 'index' });
        }
        if (oldVersion < 2) db.createObjectStore('teams', { keyPath: 'id' });
      }
    });
    return this.db;
  }

  async loadSettings(): Promise<Settings | undefined> {
    return (await this.open()).get('settings', SETTINGS_KEY);
  }

  async saveSettings(settings: Settings): Promise<void> {
    await (await this.open()).put('settings', { ...settings }, SETTINGS_KEY);
  }

  async loadCharacters(): Promise<CharacterSave[]> {
    return (await this.open()).getAll('characters');
  }

  async saveCharacters(characters: Character[]): Promise<void> {
    const tx = (await this.open()).transaction('characters', 'readwrite');
    await tx.store.clear();
    for (const c of characters) {
      await tx.store.put({ ...new CharacterSave(c) });
    }
    await tx.done;
  }

  async loadTeams(): Promise<Team[]> {
    return (await this.open()).getAll('teams');
  }

  async saveTeams(teams: Team[]): Promise<void> {
    const tx = (await this.open()).transaction('teams', 'readwrite');
    await tx.store.clear();
    for (const t of teams) {
      await tx.store.put({ ...t, members: [...t.members] });
    }
    await tx.done;
  }

  /** All saved data (settings, characters, teams) as one backup object */
  async exportAll(): Promise<Backup> {
    const db = await this.open();
    return {
      app: DB_NAME,
      version: BACKUP_VERSION,
      settings: await db.get('settings', SETTINGS_KEY),
      characters: await db.getAll('characters'),
      teams: await db.getAll('teams')
    };
  }

  /** Replaces all saved data with a backup and reloads the page; returns false (nothing changed) when it is not a valid backup */
  async importAll(backup: unknown): Promise<boolean> {
    const data = backup as Partial<Backup> | null;
    if (data?.app !== DB_NAME || !Array.isArray(data.characters) || !Array.isArray(data.teams)) return false;
    const db = await this.open();
    const tx = db.transaction(['settings', 'characters', 'teams'], 'readwrite');
    await Promise.all([tx.objectStore('characters').clear(), tx.objectStore('teams').clear()]);
    if (data.settings) await tx.objectStore('settings').put(data.settings, SETTINGS_KEY);
    for (const c of data.characters) await tx.objectStore('characters').put(c);
    for (const t of data.teams) await tx.objectStore('teams').put(t);
    await tx.done;
    window.location.reload();
    return true;
  }

  async clear(): Promise<void> {
    (await this.open()).close();
    this.db = undefined;
    await deleteDB(DB_NAME);
    window.location.reload();
  }
}
