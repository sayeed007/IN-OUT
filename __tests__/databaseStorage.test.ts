import AsyncStorage from '@react-native-async-storage/async-storage';
import * as RNFS from 'react-native-fs';
import { appDatabaseStore, createDefaultDatabase } from '../src/services/storage/database';
import { DataManagementService } from '../src/services/storage/dataManagement';
import { localBaseQuery } from '../src/services/storage/localBaseQuery';
import { STORAGE_KEYS } from '../src/utils/env';
import { resetDatabase } from '../src/utils/resetDatabase';

const runQuery = (args: string) =>
  localBaseQuery(args, {} as any, {} as any) as Promise<{ data?: unknown }>;

describe('database storage service', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    appDatabaseStore.clearCache();
    jest.clearAllMocks();
  });

  it('creates canonical deep-cloned default databases', () => {
    const first = createDefaultDatabase('BDT', '2026-05-05T00:00:00.000Z');
    const second = createDefaultDatabase('USD', '2026-05-05T00:00:00.000Z');

    first.accounts[0].openingBalance = 999;
    first.categories[0].name = 'Changed';

    expect(second.accounts[0].openingBalance).toBe(0);
    expect(second.accounts[0].currencyCode).toBe('USD');
    expect(second.categories[0].name).toBe('Food & Dining');
  });

  it('seeds and resets through the canonical default database', async () => {
    const defaultDb = createDefaultDatabase();
    const seededAccounts = await runQuery('/accounts');
    const defaultAccountIds = defaultDb.accounts.map(account => account.id).sort();

    expect((seededAccounts.data as any[]).map(account => account.id).sort()).toEqual(defaultAccountIds);

    await appDatabaseStore.replace({
      accounts: [{ id: 'custom-account', name: 'Custom', type: 'cash', openingBalance: 10, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' }],
      categories: [],
      transactions: [],
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    await resetDatabase();
    const resetAccounts = await runQuery('/accounts');

    expect((resetAccounts.data as any[]).map(account => account.id).sort()).toEqual(defaultAccountIds);
  });

  it('replace clears stale query cache for the next local query', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.APP_DB,
      JSON.stringify({
        accounts: [],
        categories: [],
        transactions: [],
        budgets: [{ id: 'old-budget', periodId: '2026-05', categoryId: 'food', amount: 100 }],
        attachments: [],
        recurringRules: [],
        transactionTemplates: [],
        version: '1.0.0',
      })
    );

    await runQuery('/budgets?periodId=2026-05');

    await appDatabaseStore.replace({
      accounts: [],
      categories: [],
      transactions: [],
      budgets: [{ id: 'new-budget', periodId: '2026-05', categoryId: 'food', amount: 500 }],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    const result = await runQuery('/budgets?periodId=2026-05');

    expect(result.data).toEqual([
      { id: 'new-budget', periodId: '2026-05', categoryId: 'food', amount: 500 },
    ]);
  });

  it('backup and restore preserve extended database collections', async () => {
    (RNFS.exists as jest.Mock).mockResolvedValue(true);

    const database = {
      accounts: [],
      categories: [],
      transactions: [],
      budgets: [],
      attachments: [{ id: 'attachment-1', fileName: 'receipt.jpg' }],
      recurringRules: [{ id: 'rule-1', name: 'Rent' }],
      transactionTemplates: [{ id: 'template-1', note: 'Lunch' }],
      version: '9.9.9',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };

    await appDatabaseStore.save(database as any);
    await DataManagementService.backupAllData();

    const backupJson = (RNFS.writeFile as jest.Mock).mock.calls[0][1];
    const backup = JSON.parse(backupJson);

    expect(backup.attachments).toEqual(database.attachments);
    expect(backup.recurringRules).toEqual(database.recurringRules);
    expect(backup.transactionTemplates).toEqual(database.transactionTemplates);
    expect(backup.version).toBe('9.9.9');

    await DataManagementService.restoreBackupData({
      ...backup,
      attachments: [{ id: 'attachment-2' }],
    });

    const restored = await appDatabaseStore.load();
    expect(restored.attachments).toEqual([{ id: 'attachment-2' }]);
    expect(restored.recurringRules).toEqual(database.recurringRules);
    expect(restored.transactionTemplates).toEqual(database.transactionTemplates);
    expect(restored.version).toBe('9.9.9');
  });
});
