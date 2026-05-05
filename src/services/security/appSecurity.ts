import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../../utils/env';
import {
  createPinHash,
  createRandomSecret,
  verifyPinHash,
} from './encryption';

const PIN_HASH_VERSION = 1;
const PIN_HASH_ITERATIONS = 20000;

interface StoredPinHash {
  version: number;
  salt: string;
  hash: string;
  iterations: number;
}

const readStoredPinHash = async (): Promise<StoredPinHash | null> => {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.PIN_HASH);
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      typeof parsed.iterations === 'number'
    ) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
};

const getOrCreateSecret = async (storageKey: string): Promise<string> => {
  const existing = await AsyncStorage.getItem(storageKey);
  if (existing) {
    return existing;
  }

  const secret = createRandomSecret();
  await AsyncStorage.setItem(storageKey, secret);
  return secret;
};

export class AppSecurityService {
  static async getOrCreateDatabaseSecret(): Promise<string> {
    return getOrCreateSecret(STORAGE_KEYS.APP_DB_ENCRYPTION_SECRET);
  }

  static async getOrCreateBackupSecret(): Promise<string> {
    return getOrCreateSecret(STORAGE_KEYS.BACKUP_ENCRYPTION_SECRET);
  }

  static async setPin(pin: string): Promise<void> {
    const salt = createRandomSecret(16);
    const pinHash: StoredPinHash = {
      version: PIN_HASH_VERSION,
      salt,
      iterations: PIN_HASH_ITERATIONS,
      hash: createPinHash(pin, salt, PIN_HASH_ITERATIONS),
    };

    await AsyncStorage.setItem(STORAGE_KEYS.PIN_HASH, JSON.stringify(pinHash));
  }

  static async hasPin(): Promise<boolean> {
    return Boolean(await readStoredPinHash());
  }

  static async verifyPin(pin: string): Promise<boolean> {
    const storedPinHash = await readStoredPinHash();
    if (!storedPinHash) {
      return false;
    }

    return verifyPinHash(
      pin,
      storedPinHash.salt,
      storedPinHash.hash,
      storedPinHash.iterations
    );
  }

  static async clearPin(): Promise<void> {
    await AsyncStorage.removeItem(STORAGE_KEYS.PIN_HASH);
  }

  static async clearGeneratedSecrets(): Promise<void> {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.APP_DB_ENCRYPTION_SECRET,
      STORAGE_KEYS.BACKUP_ENCRYPTION_SECRET,
    ]);
  }
}
