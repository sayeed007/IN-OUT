import { AppSecurityService } from '../security/appSecurity';
import {
  decryptString,
  encryptString,
  isEncryptedPayload,
} from '../security/encryption';

export const serializeDatabaseForStorage = async (database: unknown): Promise<string> => {
  const secret = await AppSecurityService.getOrCreateDatabaseSecret();
  return encryptString(JSON.stringify(database), secret);
};

export const parseDatabaseFromStorage = async (payload: string): Promise<unknown> => {
  if (!isEncryptedPayload(payload)) {
    return JSON.parse(payload);
  }

  const secret = await AppSecurityService.getOrCreateDatabaseSecret();
  return JSON.parse(decryptString(payload, secret));
};

export const serializeBackupForExport = async (backupData: unknown): Promise<string> => {
  const secret = await AppSecurityService.getOrCreateBackupSecret();
  return encryptString(JSON.stringify(backupData), secret);
};

export const parseBackupFromImport = async (payload: string): Promise<unknown> => {
  if (!isEncryptedPayload(payload)) {
    return JSON.parse(payload);
  }

  const secret = await AppSecurityService.getOrCreateBackupSecret();
  return JSON.parse(decryptString(payload, secret));
};

export const isEncryptedStorageContent = isEncryptedPayload;
