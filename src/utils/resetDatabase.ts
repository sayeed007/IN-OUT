import { appDatabaseStore } from '../services/storage/database';
import { IS_DEV } from './env';
import { logger } from './logger';

export const resetDatabase = async (): Promise<void> => {
  try {
    logger.info('Clearing app database...');
    await appDatabaseStore.reset();
    logger.info('Database reset successfully with fresh seed data.');
  } catch (error) {
    logger.error('Failed to reset database:', error);
    throw error;
  }
};

export const debugDatabase = async (): Promise<void> => {
  if (!IS_DEV) {
    return;
  }

  try {
    const data = await appDatabaseStore.getExisting();
    logger.debug('=== DATABASE DEBUG ===');
    if (data) {
      logger.debug('Accounts:', data.accounts?.length || 0);
      logger.debug('Categories:', data.categories?.length || 0);
      logger.debug('Category icons:', data.categories?.map(category => ({ name: category.name, icon: category.icon })) || []);
      logger.debug('Transactions:', data.transactions?.length || 0);
    } else {
      logger.debug('No database found in storage');
    }
    logger.debug('====================');
  } catch (error) {
    logger.error('Failed to debug database:', error);
  }
};

// Helper function to call from React DevTools or console
// Note: This is primarily for web debugging. In React Native, use the debugger console.
// Export these functions so they can be called from the debugger
export { resetDatabase as resetDB, debugDatabase as debugDB };
