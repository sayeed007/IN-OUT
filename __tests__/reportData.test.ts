import dayjs from 'dayjs';
import { buildReportData } from '../src/screens/reports/hooks/useReportData';
import { lightTheme } from '../src/theme';
import type { Budget, Category, Transaction } from '../src/types/global';

const now = '2026-05-05T00:00:00.000Z';

const category = (
  id: string,
  name: string,
  type: 'income' | 'expense'
): Category => ({
  id,
  name,
  type,
  parentId: null,
  color: type === 'income' ? '#22C55E' : '#EF4444',
  icon: type === 'income' ? 'cash-outline' : 'restaurant-outline',
  isArchived: false,
  createdAt: now,
  updatedAt: now,
});

const transaction = (
  id: string,
  type: 'income' | 'expense' | 'transfer',
  amount: number,
  date: string,
  categoryId: string | null,
  accountIdTo: string | null = null
): Transaction => ({
  id,
  type,
  amount,
  date,
  categoryId,
  accountId: 'account-a',
  accountIdTo,
  currencyCode: 'BDT',
  tags: [],
  attachmentIds: [],
  createdAt: now,
  updatedAt: now,
});

describe('report data builder', () => {
  it('builds money summaries, budgets, and trends without counting transfers as income or expense', () => {
    const categories = [
      category('salary', 'Salary', 'income'),
      category('food', 'Food', 'expense'),
    ];
    const transactions = [
      transaction('income-1', 'income', 1000, '2026-05-01T10:00:00.000Z', 'salary'),
      transaction('expense-1', 'expense', 200, '2026-05-02T10:00:00.000Z', 'food'),
      transaction('expense-2', 'expense', 100, '2026-05-06T10:00:00.000Z', 'food'),
      transaction('transfer-1', 'transfer', 500, '2026-05-03T10:00:00.000Z', null, 'account-b'),
    ];
    const budgets: Budget[] = [{
      id: 'budget-food',
      categoryId: 'food',
      periodId: '2026-05-01',
      periodStartDay: 1,
      amount: 250,
      rollover: false,
      createdAt: now,
      updatedAt: now,
    }];

    const report = buildReportData({
      periodTransactions: transactions,
      categories,
      dateRange: {
        start: dayjs('2026-05-01'),
        end: dayjs('2026-05-07'),
        label: 'May 1-7',
      },
      selectedPeriod: 'monthly',
      customPeriod: {
        comparisonType: 'dates',
        items: [],
        isAddingNew: false,
      },
      transactions,
      budgets,
    }, lightTheme);

    expect(report.totals).toEqual({ income: 1000, expense: 300, net: 700 });
    expect(report.transactionCounts).toEqual({ income: 1, expense: 2, total: 4 });
    expect(report.expenseCategoryData).toMatchObject([
      { amount: 300, category: { id: 'food' } },
    ]);
    expect(report.budgetProgressData).toMatchObject([
      {
        categoryName: 'Food',
        budgetAmount: 250,
        spentAmount: 300,
        remaining: -50,
        isOverBudget: true,
      },
    ]);
    expect(report.keyMetrics.avgDailySpending).toBeCloseTo(300 / 7);
    expect(report.keyMetrics.savingsRate).toBe(70);
    expect(report.trendData).toMatchObject([
      { date: 'May 1', income: 1000, expense: 300, net: 700 },
    ]);
  });

  it('aggregates large histories without dropping transactions', () => {
    const categories = [
      category('salary', 'Salary', 'income'),
      category('food', 'Food', 'expense'),
    ];
    const transactions = Array.from({ length: 5000 }, (_, index) =>
      transaction(
        `txn-${index}`,
        index % 2 === 0 ? 'income' : 'expense',
        1,
        `2026-05-${String((index % 28) + 1).padStart(2, '0')}T10:00:00.000Z`,
        index % 2 === 0 ? 'salary' : 'food'
      )
    );

    const report = buildReportData({
      periodTransactions: transactions,
      categories,
      dateRange: {
        start: dayjs('2026-05-01'),
        end: dayjs('2026-05-31'),
        label: 'May 2026',
      },
      selectedPeriod: 'monthly',
      customPeriod: {
        comparisonType: 'dates',
        items: [],
        isAddingNew: false,
      },
      transactions,
      budgets: [],
    }, lightTheme);

    expect(report.totals).toEqual({ income: 2500, expense: 2500, net: 0 });
    expect(report.transactionCounts.total).toBe(5000);
    expect(report.heatmapData.reduce((sum, item) => sum + item.transactionCount, 0)).toBe(5000);
  });
});
