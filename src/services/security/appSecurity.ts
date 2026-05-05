import { logger } from '../../utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { STORAGE_KEYS } from '../../utils/env';
import {
  createPinHash,
  createRandomSecret,
  verifyPinHash,
} from './encryption';

const PIN_HASH_VERSION = 1;
const PIN_HASH_ITERATIONS = 20000;
const KEYCHAIN_USERNAME = 'inout-local-secret';
const DATABASE_SECRET_SERVICE = 'inout.app-db-encryption';
const BACKUP_SECRET_SERVICE = 'inout.backup-encryption';
const BACKUP_PASSPHRASE_SERVICE = 'inout.backup-passphrase';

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

const readKeychainSecret = async (service: string): Promise<string | null> => {
  const credentials = await Keychain.getGenericPassword({ service });
  return credentials ? credentials.password : null;
};

const writeKeychainSecret = async (service: string, secret: string): Promise<void> => {
  await Keychain.setGenericPassword(KEYCHAIN_USERNAME, secret, {
    service,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
};

const getOrCreateSecret = async (
  legacyStorageKey: string,
  keychainService: string
): Promise<string> => {
  try {
    const nativeSecret = await readKeychainSecret(keychainService);
    if (nativeSecret) {
      return nativeSecret;
    }

    const legacySecret = await AsyncStorage.getItem(legacyStorageKey);
    if (legacySecret) {
      await writeKeychainSecret(keychainService, legacySecret);
      await AsyncStorage.removeItem(legacyStorageKey);
      return legacySecret;
    }

    const secret = createRandomSecret();
    await writeKeychainSecret(keychainService, secret);
    return secret;
  } catch (error) {
    logger.warn('Falling back to AsyncStorage for generated secret:', error);
    const fallbackSecret = await AsyncStorage.getItem(legacyStorageKey);
    if (fallbackSecret) {
      return fallbackSecret;
    }

    const secret = createRandomSecret();
    await AsyncStorage.setItem(legacyStorageKey, secret);
    return secret;
  }
};

export class AppSecurityService {
  static async getOrCreateDatabaseSecret(): Promise<string> {
    return getOrCreateSecret(
      STORAGE_KEYS.APP_DB_ENCRYPTION_SECRET,
      DATABASE_SECRET_SERVICE
    );
  }

  static async getOrCreateBackupSecret(): Promise<string> {
    return getOrCreateSecret(
      STORAGE_KEYS.BACKUP_ENCRYPTION_SECRET,
      BACKUP_SECRET_SERVICE
    );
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

  static async setBackupPassphrase(passphrase: string): Promise<void> {
    await writeKeychainSecret(BACKUP_PASSPHRASE_SERVICE, passphrase);
  }

  static async getBackupPassphrase(): Promise<string | null> {
    try {
      return await readKeychainSecret(BACKUP_PASSPHRASE_SERVICE);
    } catch (error) {
      logger.warn('Unable to read backup passphrase:', error);
      return null;
    }
  }

  static async clearBackupPassphrase(): Promise<void> {
    await Keychain.resetGenericPassword({ service: BACKUP_PASSPHRASE_SERVICE });
  }

  static async clearGeneratedSecrets(): Promise<void> {
    await Promise.allSettled([
      Keychain.resetGenericPassword({ service: DATABASE_SECRET_SERVICE }),
      Keychain.resetGenericPassword({ service: BACKUP_SECRET_SERVICE }),
      Keychain.resetGenericPassword({ service: BACKUP_PASSPHRASE_SERVICE }),
    ]);
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.APP_DB_ENCRYPTION_SECRET,
      STORAGE_KEYS.BACKUP_ENCRYPTION_SECRET,
    ]);
  }
}
