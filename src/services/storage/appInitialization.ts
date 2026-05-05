import { logger } from '../../utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  appDatabaseStore,
  createDefaultDatabase,
  DATABASE_VERSION,
  type AppDatabase,
} from './database';
import { STORAGE_KEYS as APP_STORAGE_KEYS } from '../../utils/env';
import { parseBackupFromImport, serializeBackupForExport } from './databaseEncryption';

// Storage keys
export const STORAGE_KEYS = {
  APP_DB: 'appDb',
  ONBOARDING_COMPLETE: 'onboardingComplete',
  APP_SETTINGS: 'appSettings',
  SECURITY_SETTINGS: 'securitySettings',
  BACKUP_TIMESTAMP: 'lastBackupTimestamp',
} as const;

interface InitialSetupData {
  currencyCode: string;
  accountName: string;
  accountType: 'cash' | 'bank' | 'wallet' | 'card' | 'other';
  startingBalance: number;
}

class AppInitializationService {
  private static instance: AppInitializationService;

  static getInstance(): AppInitializationService {
    if (!AppInitializationService.instance) {
      AppInitializationService.instance = new AppInitializationService();
    }
    return AppInitializationService.instance;
  }

  /**
   * Initialize the app database with default data
   */
  async initializeDatabase(userCurrency: string = 'BDT'): Promise<AppDatabase> {
    try {
      const existingDb = await this.getDatabase();

      if (existingDb) {
        logger.info('Database already exists, skipping initialization');
        return existingDb;
      }

      const defaultDb = createDefaultDatabase(userCurrency);
      await appDatabaseStore.save(defaultDb);
      logger.info('Database initialized successfully');

      return defaultDb;
    } catch (error) {
      logger.error('Error initializing database:', error);
      throw new Error('Failed to initialize app database');
    }
  }

  /**
   * Get the current database
   */
  async getDatabase(): Promise<AppDatabase | null> {
    try {
      return await appDatabaseStore.getExisting();
    } catch (error) {
      logger.error('Error getting database:', error);
      return null;
    }
  }

  /**
   * Update the database
   */
  async updateDatabase(updates: Partial<AppDatabase>): Promise<void> {
    try {
      await appDatabaseStore.merge(updates);
    } catch (error) {
      logger.error('Error updating database:', error);
      throw error;
    }
  }

  /**
   * Check if onboarding is complete
   */
  async isOnboardingComplete(): Promise<boolean> {
    try {
      const value = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETE);
      return value === 'true';
    } catch (error) {
      logger.error('Error checking onboarding status:', error);
      return false;
    }
  }

  /**
   * Mark onboarding as complete
   */
  async completeOnboarding(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING_COMPLETE, 'true');
    } catch (error) {
      logger.error('Error completing onboarding:', error);
      throw error;
    }
  }

  /**
   * Complete first-run setup with a fresh database built from the final onboarding choices.
   */
  async completeInitialSetup(setup: InitialSetupData): Promise<AppDatabase> {
    try {
      const timestamp = new Date().toISOString();
      const balance = Number.isFinite(setup.startingBalance)
        ? setup.startingBalance
        : 0;
      const defaultDb = createDefaultDatabase(setup.currencyCode, timestamp);
      const existingAccount = defaultDb.accounts.find(
        account =>
          account.name === setup.accountName &&
          account.type === setup.accountType
      );

      const accounts = existingAccount
        ? defaultDb.accounts.map(account =>
          account.id === existingAccount.id
            ? {
              ...account,
              initialBalance: balance,
              openingBalance: balance,
              currencyCode: setup.currencyCode,
              updatedAt: timestamp,
            }
            : account
        )
        : [
          ...defaultDb.accounts,
          {
            id: `account-custom-${Date.now()}`,
            name: setup.accountName,
            type: setup.accountType,
            initialBalance: balance,
            openingBalance: balance,
            currencyCode: setup.currencyCode,
            isArchived: false,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        ];

      const completedDb = await appDatabaseStore.replace({
        ...defaultDb,
        accounts,
        updatedAt: timestamp,
      });

      await this.updateAppSettings({
        currencyCode: setup.currencyCode,
        onboardingComplete: true,
        theme: 'system',
        dateFormat: 'MM/DD/YYYY',
        firstDayOfWeek: 0,
      });
      await this.completeOnboarding();

      return completedDb;
    } catch (error) {
      logger.error('Error completing initial setup:', error);
      throw error;
    }
  }

  /**
   * Get app settings
   */
  async getAppSettings(): Promise<any> {
    try {
      const settings = await AsyncStorage.getItem(STORAGE_KEYS.APP_SETTINGS);
      return settings ? JSON.parse(settings) : {};
    } catch (error) {
      logger.error('Error getting app settings:', error);
      return {};
    }
  }

  /**
   * Update app settings
   */
  async updateAppSettings(settings: any): Promise<void> {
    try {
      const currentSettings = await this.getAppSettings();
      const updatedSettings = { ...currentSettings, ...settings };
      await AsyncStorage.setItem(STORAGE_KEYS.APP_SETTINGS, JSON.stringify(updatedSettings));
    } catch (error) {
      logger.error('Error updating app settings:', error);
      throw error;
    }
  }

  /**
   * Reset all app data (for settings/debugging)
   */
  async resetAppData(): Promise<void> {
    try {
      const keys = [
        ...Object.values(STORAGE_KEYS),
        APP_STORAGE_KEYS.APP_DB,
        APP_STORAGE_KEYS.PIN_HASH,
        APP_STORAGE_KEYS.BIOMETRIC_ENABLED,
        APP_STORAGE_KEYS.APP_DB_ENCRYPTION_SECRET,
        APP_STORAGE_KEYS.BACKUP_ENCRYPTION_SECRET,
        APP_STORAGE_KEYS.LAST_BACKUP_DATE,
        APP_STORAGE_KEYS.SCHEDULED_BACKUP_SETTINGS,
        APP_STORAGE_KEYS.GOOGLE_DRIVE_BACKUP_SETTINGS,
      ];
      await AsyncStorage.multiRemove(keys);
      appDatabaseStore.clearCache();
      logger.info('App data reset successfully');
    } catch (error) {
      logger.error('Error resetting app data:', error);
      throw error;
    }
  }

  /**
   * Get database stats for debugging
   */
  async getDatabaseStats(): Promise<{
    accounts: number;
    categories: number;
    transactions: number;
    budgets: number;
    databaseSize: string;
  }> {
    try {
      const db = await this.getDatabase();
      if (!db) {
        return {
          accounts: 0,
          categories: 0,
          transactions: 0,
          budgets: 0,
          databaseSize: '0 KB',
        };
      }

      const dbString = JSON.stringify(db);
      const sizeInBytes = new Blob([dbString]).size;
      const sizeInKB = (sizeInBytes / 1024).toFixed(2);

      return {
        accounts: db.accounts.length,
        categories: db.categories.length,
        transactions: db.transactions.length,
        budgets: db.budgets.length,
        databaseSize: `${sizeInKB} KB`,
      };
    } catch (error) {
      logger.error('Error getting database stats:', error);
      throw error;
    }
  }

  /**
   * Migrate database if needed (for future versions)
   */
  async migrateDatabase(targetVersion: string = DATABASE_VERSION): Promise<void> {
    try {
      const db = await this.getDatabase();
      if (!db) return;

      if (db.version !== targetVersion) {
        logger.info(`Migrating database from ${db.version} to ${targetVersion}`);

        // Add migration logic here for future versions
        const migratedDb: AppDatabase = {
          ...db,
          version: targetVersion,
          updatedAt: new Date().toISOString(),
        };

        await appDatabaseStore.save(migratedDb);
        logger.info('Database migration completed');
      }
    } catch (error) {
      logger.error('Error migrating database:', error);
      throw error;
    }
  }

  /**
   * Create backup of current database
   */
  async createBackup(): Promise<string> {
    try {
      const db = await this.getDatabase();
      if (!db) {
        throw new Error('No database found to backup');
      }

      const backupData = {
        ...db,
        backupTimestamp: new Date().toISOString(),
        backupVersion: DATABASE_VERSION,
      };

      const backupString = await serializeBackupForExport(backupData);

      // Update backup timestamp
      await AsyncStorage.setItem(STORAGE_KEYS.BACKUP_TIMESTAMP, new Date().toISOString());

      return backupString;
    } catch (error) {
      logger.error('Error creating backup:', error);
      throw error;
    }
  }

  /**
   * Restore database from backup
   */
  async restoreFromBackup(backupString: string): Promise<void> {
    try {
      const backupData = await parseBackupFromImport(backupString);
      await appDatabaseStore.replace({
        ...(backupData as Record<string, unknown>),
        updatedAt: new Date().toISOString(),
      });
      logger.info('Database restored from backup successfully');
    } catch (error) {
      logger.error('Error restoring from backup:', error);
      throw error;
    }
  }
}

const appInit = AppInitializationService.getInstance();

/**
 * Initialize the app - called from App.tsx on startup
 */
export const initializeApp = async (): Promise<void> => {
  try {
    logger.info('Initializing app...');

    // Check if onboarding is complete
    const isOnboardingComplete = await appInit.isOnboardingComplete();

    if (!isOnboardingComplete) {
      logger.info('First time app launch - will show onboarding');
      // Don't initialize database yet - wait for onboarding
      return;
    }

    // Initialize/migrate database if needed
    await appInit.migrateDatabase();

    // Get database to ensure it's initialized
    let db = await appInit.getDatabase();
    if (!db) {
      logger.info('Database not found, initializing with defaults...');
      db = await appInit.initializeDatabase();
    }

    // Initialize scheduled backup service
    try {
      const { ScheduledBackupService } = require('./scheduledBackup');
      await ScheduledBackupService.initialize();
      logger.info('Scheduled backup service initialized');
    } catch (backupError) {
      logger.error('Failed to initialize scheduled backup:', backupError);
      // Don't throw - app should still be usable without scheduled backups
    }

    logger.info('App initialization complete');
  } catch (error) {
    logger.error('App initialization failed:', error);
    // Don't throw - app should still be usable
  }
};

export default AppInitializationService;
