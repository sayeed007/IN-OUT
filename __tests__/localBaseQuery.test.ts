import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { appDatabaseStore } from '../src/services/storage/database';
import { localBaseQuery } from '../src/services/storage/localBaseQuery';
import { STORAGE_KEYS } from '../src/utils/env';

const runQuery = (args: string) =>
  localBaseQuery(args, {} as any, {} as any) as Promise<
    { data: unknown } | { error: FetchBaseQueryError }
  >;

describe('localBaseQuery', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    appDatabaseStore.clearCache();
  });

  it('filters budgets by periodId', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.APP_DB,
      JSON.stringify({
        accounts: [],
        categories: [],
        transactions: [],
        budgets: [
          { id: 'budget-april', categoryId: 'food', periodId: '2026-04', amount: 100 },
          { id: 'budget-may', categoryId: 'food', periodId: '2026-05', amount: 200 },
          { id: 'budget-june', categoryId: 'food', periodId: '2026-06', amount: 300 },
        ],
        attachments: [],
        recurringRules: [],
        transactionTemplates: [],
        version: '1.0.0',
      })
    );

    const result = await runQuery('/budgets?periodId=2026-05');

    expect('data' in result).toBe(true);
    expect(result).toMatchObject({
      data: [{ id: 'budget-may', periodId: '2026-05', amount: 200 }],
    });
  });

  it('returns large bounded transaction queries when an explicit limit is provided', async () => {
    const transactions = Array.from({ length: 1500 }, (_, index) => ({
      id: `txn-${index}`,
      type: index % 2 === 0 ? 'income' : 'expense',
      amount: 10,
      accountId: 'account-a',
      accountIdTo: null,
      categoryId: 'category-a',
      currencyCode: 'BDT',
      date: `2026-05-${String((index % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
      tags: [],
      attachmentIds: [],
      createdAt: 'now',
      updatedAt: 'now',
    }));

    await appDatabaseStore.replace({
      accounts: [],
      categories: [],
      transactions,
      budgets: [],
      attachments: [],
      recurringRules: [],
      transactionTemplates: [],
      version: '1.0.0',
    });

    const defaultResult = await runQuery('/transactions?date_gte=2026-05-01&date_lte=2026-05-31');
    const largeResult = await runQuery('/transactions?date_gte=2026-05-01&date_lte=2026-05-31&_limit=2000');

    expect('data' in defaultResult).toBe(true);
    expect((defaultResult as any).data).toHaveLength(1000);
    expect('data' in largeResult).toBe(true);
    expect((largeResult as any).data).toHaveLength(1500);
  });
});
