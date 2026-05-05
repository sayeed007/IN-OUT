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
});
