import { logger } from '../../utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Account, Budget, Category, Transaction } from '../../types/global';
import { ACCOUNT_TYPES } from '../../constants/accountTypes';
import { STORAGE_KEYS } from '../../utils/env';
import {
  isEncryptedStorageContent,
  parseDatabaseFromStorage,
  serializeDatabaseForStorage,
} from './databaseEncryption';

export const DATABASE_VERSION = '1.0.0';

export interface AppDatabase {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  attachments: any[];
  recurringRules: any[];
  transactionTemplates: any[];
  version: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: any;
}

const DEFAULT_EXPENSE_CATEGORIES: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>[] = [
  { name: 'Food & Dining', type: 'expense', parentId: null, color: '#F97316', icon: 'restaurant-outline', isArchived: false },
  { name: 'Groceries', type: 'expense', parentId: null, color: '#10B981', icon: 'bag-outline', isArchived: false },
  { name: 'Transportation', type: 'expense', parentId: null, color: '#3B82F6', icon: 'car-outline', isArchived: false },
  { name: 'Utilities', type: 'expense', parentId: null, color: '#8B5CF6', icon: 'flash-outline', isArchived: false },
  { name: 'Entertainment', type: 'expense', parentId: null, color: '#EC4899', icon: 'game-controller-outline', isArchived: false },
  { name: 'Healthcare', type: 'expense', parentId: null, color: '#EF4444', icon: 'medical-outline', isArchived: false },
  { name: 'Shopping', type: 'expense', parentId: null, color: '#F59E0B', icon: 'bag-handle-outline', isArchived: false },
  { name: 'Education', type: 'expense', parentId: null, color: '#06B6D4', icon: 'school-outline', isArchived: false },
  { name: 'Personal Care', type: 'expense', parentId: null, color: '#84CC16', icon: 'person-outline', isArchived: false },
  { name: 'Other', type: 'expense', parentId: null, color: '#6B7280', icon: 'ellipsis-horizontal-outline', isArchived: false },
];

const DEFAULT_INCOME_CATEGORIES: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>[] = [
  { name: 'Salary', type: 'income', parentId: null, color: '#10B981', icon: 'card-outline', isArchived: false },
  { name: 'Business', type: 'income', parentId: null, color: '#3B82F6', icon: 'business-outline', isArchived: false },
  { name: 'Investment', type: 'income', parentId: null, color: '#8B5CF6', icon: 'trending-up-outline', isArchived: false },
  { name: 'Freelance', type: 'income', parentId: null, color: '#F59E0B', icon: 'laptop-outline', isArchived: false },
  { name: 'Gift', type: 'income', parentId: null, color: '#EC4899', icon: 'gift-outline', isArchived: false },
  { name: 'Other Income', type: 'income', parentId: null, color: '#6B7280', icon: 'add-circle-outline', isArchived: false },
];

const toSeedId = (prefix: string, value: string, index: number): string =>
  `${prefix}-${value.toLowerCase().replace(/[^a-z0-9]+/g, '-') || index}`;

const toNumber = (value: unknown): number => {
  const numberValue = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const calculateAccountDeltas = (transactions: Transaction[]): Record<string, number> => {
  const deltas: Record<string, number> = {};

  transactions.forEach(transaction => {
    const amount = toNumber(transaction.amount);
    if (!amount || !transaction.accountId) return;

    if (transaction.type === 'income') {
      deltas[transaction.accountId] = (deltas[transaction.accountId] || 0) + amount;
      return;
    }

    if (transaction.type === 'expense') {
      deltas[transaction.accountId] = (deltas[transaction.accountId] || 0) - amount;
      return;
    }

    if (transaction.type === 'transfer' && transaction.accountIdTo) {
      deltas[transaction.accountId] = (deltas[transaction.accountId] || 0) - amount;
      deltas[transaction.accountIdTo] = (deltas[transaction.accountIdTo] || 0) + amount;
    }
  });

  return deltas;
};

export const createDefaultDatabase = (
  userCurrency: string = 'BDT',
  timestamp: string = new Date().toISOString()
): AppDatabase => ({
  accounts: ACCOUNT_TYPES.map((accountType, index) => ({
    id: toSeedId('account', accountType.value, index),
    name: accountType.label,
    type: accountType.value,
    initialBalance: 0,
    openingBalance: 0,
    currencyCode: userCurrency,
    isArchived: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  })),
  categories: [
    ...DEFAULT_EXPENSE_CATEGORIES,
    ...DEFAULT_INCOME_CATEGORIES,
  ].map((category, index) => ({
    ...category,
    id: toSeedId('category', category.name, index),
    createdAt: timestamp,
    updatedAt: timestamp,
  })),
  transactions: [],
  budgets: [],
  attachments: [],
  recurringRules: [],
  transactionTemplates: [],
  version: DATABASE_VERSION,
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const cloneDatabase = (database: AppDatabase): AppDatabase =>
  JSON.parse(JSON.stringify(database));

export const reconcileAccountBalances = (database: AppDatabase): AppDatabase => {
  const deltas = calculateAccountDeltas(database.transactions);

  return {
    ...database,
    accounts: database.accounts.map(account => {
      const currentBalance = toNumber(account.openingBalance);
      const transactionDelta = deltas[account.id] || 0;
      const initialBalance = typeof account.initialBalance === 'number'
        ? account.initialBalance
        : currentBalance - transactionDelta;

      return {
        ...account,
        initialBalance,
        openingBalance: initialBalance + transactionDelta,
      };
    }),
  };
};

export const isAccountReferenced = (
  database: Pick<AppDatabase, 'transactions'>,
  accountId: string
): boolean =>
  database.transactions.some(transaction =>
    transaction.accountId === accountId || transaction.accountIdTo === accountId
  );

export const isCategoryReferenced = (
  database: Pick<AppDatabase, 'transactions' | 'budgets'>,
  categoryId: string
): boolean =>
  database.transactions.some(transaction => transaction.categoryId === categoryId) ||
  database.budgets.some(budget => budget.categoryId === categoryId);

export const normalizeDatabase = (
  value: unknown,
  timestamp: string = new Date().toISOString()
): AppDatabase => {
  if (!value || typeof value !== 'object') {
    throw new Error('Invalid database data structure');
  }

  const data = value as Record<string, any>;
  if (
    !Array.isArray(data.accounts) ||
    !Array.isArray(data.categories) ||
    !Array.isArray(data.transactions)
  ) {
    throw new Error('Invalid database data structure');
  }

  const normalized = {
    ...data,
    accounts: data.accounts,
    categories: data.categories,
    transactions: data.transactions,
    budgets: Array.isArray(data.budgets) ? data.budgets : [],
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    recurringRules: Array.isArray(data.recurringRules) ? data.recurringRules : [],
    transactionTemplates: Array.isArray(data.transactionTemplates)
      ? data.transactionTemplates
      : [],
    version: typeof data.version === 'string' ? data.version : DATABASE_VERSION,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : timestamp,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : timestamp,
  };

  return reconcileAccountBalances(normalized);
};

class AppDatabaseStore {
  private cache: AppDatabase | null = null;

  async getExisting(): Promise<AppDatabase | null> {
    if (this.cache) {
      return cloneDatabase(this.cache);
    }

    const dbJson = await AsyncStorage.getItem(STORAGE_KEYS.APP_DB);
    if (!dbJson) {
      return null;
    }

    const database = normalizeDatabase(await parseDatabaseFromStorage(dbJson));
    this.cache = cloneDatabase(database);

    if (!isEncryptedStorageContent(dbJson)) {
      await this.save(database);
    }

    return cloneDatabase(database);
  }

  async load(userCurrency: string = 'BDT'): Promise<AppDatabase> {
    try {
      const existing = await this.getExisting();
      if (existing) {
        return existing;
      }
    } catch (error) {
      logger.error('Failed to load stored database:', error);
    }

    const database = createDefaultDatabase(userCurrency);
    await this.save(database);
    return cloneDatabase(database);
  }

  async save(database: AppDatabase): Promise<void> {
    const normalized = reconcileAccountBalances(normalizeDatabase(database));
    this.cache = cloneDatabase(normalized);
    await AsyncStorage.setItem(
      STORAGE_KEYS.APP_DB,
      await serializeDatabaseForStorage(normalized)
    );
  }

  async replace(database: unknown): Promise<AppDatabase> {
    const normalized = normalizeDatabase(database);
    await this.save(normalized);
    return cloneDatabase(normalized);
  }

  async merge(updates: Partial<AppDatabase>): Promise<AppDatabase> {
    const current = await this.getExisting();
    if (!current) {
      throw new Error('Database not found');
    }

    const updated = normalizeDatabase({
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    });
    await this.save(updated);
    return cloneDatabase(updated);
  }

  async reset(userCurrency: string = 'BDT'): Promise<AppDatabase> {
    const database = createDefaultDatabase(userCurrency);
    await this.save(database);
    return cloneDatabase(database);
  }

  async remove(): Promise<void> {
    this.clearCache();
    await AsyncStorage.removeItem(STORAGE_KEYS.APP_DB);
  }

  clearCache(): void {
    this.cache = null;
  }
}

export const appDatabaseStore = new AppDatabaseStore();
