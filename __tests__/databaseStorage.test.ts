import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from '@react-native-documents/picker';
import * as RNFS from 'react-native-fs';
import { appDatabaseStore, createDefaultDatabase } from '../src/services/storage/database';
import { isEncryptedStorageContent } from '../src/services/storage/databaseEncryption';
import { DataManagementService } from '../src/services/storage/dataManagement';
import AppInitializationService, { STORAGE_KEYS as APP_INIT_STORAGE_KEYS } from '../src/services/storage/appInitialization';
import { localBaseQuery } from '../src/services/storage/localBaseQuery';
import { AppSecurityService } from '../src/services/security/appSecurity';
import { STORAGE_KEYS } from '../src/utils/env';
import { resetDatabase } from '../src/utils/resetDatabase';

const runQuery = (args: string) =>
  localBaseQuery(args, {} as any, {} as any) as Promise<{ data?: unknown }>;

describe('database storage service', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await AppSecurityService.clearGeneratedSecrets();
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

  it('propagates reset failures to the settings UI', async () => {
    const resetSpy = jest
      .spyOn(appDatabaseStore, 'reset')
      .mockRejectedValueOnce(new Error('storage unavailable'));

    await expect(resetDatabase()).rejects.toThrow('storage unavailable');

    resetSpy.mockRestore();
  });

  it('completes onboarding from final choices without preserving partial seeded data', async () => {
    const appInit = AppInitializationService.getInstance();

    await appInit.initializeDatabase('USD');
    await appInit.completeInitialSetup({
      currencyCode: 'BDT',
      accountName: 'Cash',
      accountType: 'cash',
      startingBalance: 250,
    });

    const db = await appDatabaseStore.load();
    const cashAccount = db.accounts.find(account => account.name === 'Cash');
    const settings = JSON.parse(
      await AsyncStorage.getItem(APP_INIT_STORAGE_KEYS.APP_SETTINGS) || '{}'
    );

    expect(db.accounts.every(account => account.currencyCode === 'BDT')).toBe(true);
    expect(cashAccount).toMatchObject({
      initialBalance: 250,
      openingBalance: 250,
      currencyCode: 'BDT',
    });
    expect(await AsyncStorage.getItem(APP_INIT_STORAGE_KEYS.ONBOARDING_COMPLETE)).toBe('true');
    expect(settings).toMatchObject({
      currencyCode: 'BDT',
      onboardingComplete: true,
    });
  });

  it('encrypts stored app data and migrates legacy plaintext databases', async () => {
    await appDatabaseStore.save({
      accounts: [{ id: 'account-a', name: 'Cash', type: 'cash', initialBalance: 25, openingBalance: 25, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' }],
      categories: [],
      transactions: [],
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
      createdAt: 'now',
      updatedAt: 'now',
    });

    const encryptedPayload = await AsyncStorage.getItem(STORAGE_KEYS.APP_DB);
    expect(encryptedPayload).toBeTruthy();
    expect(isEncryptedStorageContent(encryptedPayload || '')).toBe(true);
    expect(encryptedPayload).not.toContain('account-a');

    await AsyncStorage.setItem(
      STORAGE_KEYS.APP_DB,
      JSON.stringify({
        accounts: [{ id: 'legacy-account', name: 'Legacy', type: 'cash', openingBalance: 10, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' }],
        categories: [],
        transactions: [],
        budgets: [],
        attachments: [],
        recurringRules: [],
        transactionTemplates: [],
        version: '1.0.0',
      })
    );
    appDatabaseStore.clearCache();

    const migrated = await appDatabaseStore.load();
    const migratedPayload = await AsyncStorage.getItem(STORAGE_KEYS.APP_DB);

    expect(migrated.accounts[0].id).toBe('legacy-account');
    expect(isEncryptedStorageContent(migratedPayload || '')).toBe(true);
    expect(migratedPayload).not.toContain('legacy-account');
  });

  it('stores and verifies PIN hashes without persisting the raw PIN', async () => {
    await AppSecurityService.setPin('123456');

    expect(await AppSecurityService.hasPin()).toBe(true);
    expect(await AppSecurityService.verifyPin('123456')).toBe(true);
    expect(await AppSecurityService.verifyPin('111111')).toBe(false);

    const storedPinHash = await AsyncStorage.getItem(STORAGE_KEYS.PIN_HASH);
    expect(storedPinHash).toBeTruthy();
    expect(storedPinHash).not.toContain('123456');

    await AppSecurityService.clearPin();
    expect(await AppSecurityService.hasPin()).toBe(false);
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

  it('reconciles account balances from starting balances and transactions', async () => {
    await appDatabaseStore.replace({
      accounts: [
        { id: 'account-a', name: 'Cash', type: 'cash', initialBalance: 100, openingBalance: 100, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      categories: [
        { id: 'income-cat', name: 'Salary', type: 'income', parentId: null, color: '#000', icon: 'cash', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      transactions: [],
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    await localBaseQuery({
      url: '/transactions',
      method: 'POST',
      body: {
        type: 'income',
        amount: 50,
        accountId: 'account-a',
        accountIdTo: null,
        categoryId: 'income-cat',
        currencyCode: 'BDT',
        date: '2026-05-05T00:00:00.000Z',
        tags: [],
        attachmentIds: [],
      },
    }, {} as any, {} as any);

    let db = await appDatabaseStore.load();
    expect(db.accounts[0]).toMatchObject({ initialBalance: 100, openingBalance: 150 });

    await localBaseQuery({
      url: '/accounts/account-a',
      method: 'PATCH',
      body: { openingBalance: 200 },
    }, {} as any, {} as any);

    db = await appDatabaseStore.load();
    expect(db.accounts[0]).toMatchObject({ initialBalance: 200, openingBalance: 250 });

    await localBaseQuery({
      url: '/transactions/test-uuid',
      method: 'DELETE',
    }, {} as any, {} as any);

    db = await appDatabaseStore.load();
    expect(db.accounts[0]).toMatchObject({ initialBalance: 200, openingBalance: 200 });
  });

  it('blocks deleting accounts referenced by transactions', async () => {
    await appDatabaseStore.replace({
      accounts: [
        { id: 'account-a', name: 'Cash', type: 'cash', initialBalance: 100, openingBalance: 100, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
        { id: 'account-b', name: 'Bank', type: 'bank', initialBalance: 0, openingBalance: 0, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      categories: [
        { id: 'expense-cat', name: 'Food', type: 'expense', parentId: null, color: '#000', icon: 'food', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      transactions: [
        { id: 'txn-1', type: 'expense', amount: 10, accountId: 'account-a', accountIdTo: null, categoryId: 'expense-cat', currencyCode: 'BDT', date: '2026-05-05T00:00:00.000Z', tags: [], attachmentIds: [], createdAt: 'now', updatedAt: 'now' },
      ],
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    const blocked = await localBaseQuery({
      url: '/accounts/account-a',
      method: 'DELETE',
    }, {} as any, {} as any);

    expect((blocked as any).error?.status).toBe(409);

    const deleted = await localBaseQuery({
      url: '/accounts/account-b',
      method: 'DELETE',
    }, {} as any, {} as any);

    expect('data' in deleted && deleted.data).toEqual({ id: 'account-b' });
    const db = await appDatabaseStore.load();
    expect(db.accounts.map(account => account.id)).toEqual(['account-a']);
  });

  it('blocks deleting categories referenced by transactions or budgets', async () => {
    await appDatabaseStore.replace({
      accounts: [
        { id: 'account-a', name: 'Cash', type: 'cash', initialBalance: 100, openingBalance: 100, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      categories: [
        { id: 'expense-cat', name: 'Food', type: 'expense', parentId: null, color: '#000', icon: 'food', isArchived: false, createdAt: 'now', updatedAt: 'now' },
        { id: 'budget-cat', name: 'Budget Food', type: 'expense', parentId: null, color: '#000', icon: 'food', isArchived: false, createdAt: 'now', updatedAt: 'now' },
        { id: 'unused-cat', name: 'Other', type: 'expense', parentId: null, color: '#000', icon: 'ellipsis-horizontal', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      transactions: [
        { id: 'txn-1', type: 'expense', amount: 10, accountId: 'account-a', accountIdTo: null, categoryId: 'expense-cat', currencyCode: 'BDT', date: '2026-05-05T00:00:00.000Z', tags: [], attachmentIds: [], createdAt: 'now', updatedAt: 'now' },
      ],
      budgets: [
        { id: 'budget-1', categoryId: 'budget-cat', periodId: '2026-05', amount: 100 },
      ],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    const blocked = await localBaseQuery({
      url: '/categories/expense-cat',
      method: 'DELETE',
    }, {} as any, {} as any);

    expect((blocked as any).error?.status).toBe(409);

    const budgetBlocked = await localBaseQuery({
      url: '/categories/budget-cat',
      method: 'DELETE',
    }, {} as any, {} as any);

    expect((budgetBlocked as any).error?.status).toBe(409);

    const deleted = await localBaseQuery({
      url: '/categories/unused-cat',
      method: 'DELETE',
    }, {} as any, {} as any);

    expect('data' in deleted && deleted.data).toEqual({ id: 'unused-cat' });
    const db = await appDatabaseStore.load();
    expect(db.categories.map(category => category.id).sort()).toEqual([
      'budget-cat',
      'expense-cat',
    ]);
  });

  it('rejects malformed account balances through the local query layer', async () => {
    await appDatabaseStore.replace({
      accounts: [
        { id: 'account-a', name: 'Cash', type: 'cash', initialBalance: 100, openingBalance: 100, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      categories: [],
      transactions: [],
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    const addInvalid = await localBaseQuery({
      url: '/accounts',
      method: 'POST',
      body: {
        name: 'Bad',
        type: 'cash',
        openingBalance: '12abc',
        currencyCode: 'BDT',
        isArchived: false,
      },
    }, {} as any, {} as any);

    const updateInvalid = await localBaseQuery({
      url: '/accounts/account-a',
      method: 'PATCH',
      body: { openingBalance: '10xyz' },
    }, {} as any, {} as any);

    expect((addInvalid as any).error?.status).toBe(400);
    expect((updateInvalid as any).error?.status).toBe(400);

    const db = await appDatabaseStore.load();
    expect(db.accounts).toHaveLength(1);
    expect(db.accounts[0]).toMatchObject({
      initialBalance: 100,
      openingBalance: 100,
    });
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
    await DataManagementService.backupAllData({ passphrase: 'portable-secret' });

    const backupPath = (RNFS.writeFile as jest.Mock).mock.calls[0][0];
    const backupJson = (RNFS.writeFile as jest.Mock).mock.calls[0][1];
    expect(backupPath).toContain('/tmp/financial_backup_');
    expect(backupPath).not.toContain('/downloads/');
    expect(isEncryptedStorageContent(backupJson)).toBe(true);
    expect(backupJson).not.toContain('attachment-1');
    await expect(DataManagementService.parseBackupContent(backupJson)).rejects.toThrow();

    const backup = await DataManagementService.parseBackupContent(backupJson, 'portable-secret');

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

  it('validates CSV import, skips duplicates, and reconciles balances', async () => {
    await appDatabaseStore.replace({
      accounts: [
        { id: 'account-a', name: 'Cash', type: 'cash', initialBalance: 100, openingBalance: 100, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
        { id: 'account-b', name: 'Bank', type: 'bank', initialBalance: 50, openingBalance: 50, currencyCode: 'BDT', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      categories: [
        { id: 'income-cat', name: 'Salary', type: 'income', parentId: null, color: '#000', icon: 'cash', isArchived: false, createdAt: 'now', updatedAt: 'now' },
      ],
      transactions: [
        { id: 'duplicate-id', type: 'income', amount: 0, accountId: 'account-a', accountIdTo: null, categoryId: 'income-cat', currencyCode: 'BDT', date: '2026-05-01T00:00:00.000Z', tags: [], attachmentIds: [], createdAt: 'now', updatedAt: 'now' },
      ],
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    (DocumentPicker.pick as jest.Mock).mockResolvedValue([{ uri: 'import.csv' }]);
    (RNFS.readFile as jest.Mock).mockResolvedValue([
      'ID,Date,Type,Amount,Currency,Category,Account,AccountTo,Note,Tags',
      'import-income,2026-05-05,income,100,BDT,income-cat,account-a,,Salary,work',
      'duplicate-id,2026-05-05,income,50,BDT,income-cat,account-a,,Duplicate,',
      'bad-account,2026-05-05,income,10,BDT,income-cat,missing-account,,Bad,',
      'import-transfer,2026-05-05,transfer,20,BDT,,account-a,account-b,Move,',
    ].join('\n'));

    const result = await DataManagementService.importDataFromCSV();

    expect(result).toMatchObject({ count: 2, skipped: 1 });
    expect(result?.errors).toHaveLength(1);

    const db = await appDatabaseStore.load();
    expect(db.transactions.map(transaction => transaction.id).sort()).toEqual([
      'duplicate-id',
      'import-income',
      'import-transfer',
    ]);
    expect(db.accounts.find(account => account.id === 'account-a')).toMatchObject({
      initialBalance: 100,
      openingBalance: 180,
    });
    expect(db.accounts.find(account => account.id === 'account-b')).toMatchObject({
      initialBalance: 50,
      openingBalance: 70,
    });
  });
});
