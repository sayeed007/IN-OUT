// src/screens/dashboard/DashboardScreen.tsx
import { useNavigation } from '@react-navigation/native';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View
} from 'react-native';
import { useSelector } from 'react-redux';
import { useTheme } from '../../app/providers/ThemeProvider';
import { SafeContainer } from '../../components/layout/SafeContainer';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { SpacerVertical } from '../../components/ui/Spacer';
import { useGetAccountsQuery, useGetBudgetsQuery, useGetCategoriesQuery, useGetTransactionsQuery } from '../../state/api';
import { RootState } from '../../state/store';
import { getCurrentPeriodId, getCustomPeriodStart, getCustomPeriodEnd } from '../../utils/helpers/dateUtils';
import { APP_CONFIG } from '../../utils/env';
import AccountOverview from './components/AccountOverview';
import { BalanceOverview } from './components/BalanceOverview';
import CategoryBreakdown from './components/CategoryBreakdown';
import { CompactQuickActions } from './components/CompactQuickActions';
import { MonthSelector } from './components/MonthSelector';
import RecentTransactions from './components/RecentTransactions';
import TrendChart from './components/TrendChart';


export const DashboardScreen: React.FC = () => {
    const navigation = useNavigation();
    const { theme } = useTheme();
    const periodStartDay = useSelector((state: RootState) => state.preferences.budgetStartDay);
    const currencyCode = useSelector((state: RootState) => state.preferences.currencyCode);

    const [selectedPeriod, setSelectedPeriod] = useState(getCurrentPeriodId(periodStartDay));
    const [refreshing, setRefreshing] = useState(false);

    // Calculate date range for selected period
    const startDate = useMemo(() => {
        return getCustomPeriodStart(selectedPeriod, periodStartDay).toISOString();
    }, [selectedPeriod, periodStartDay]);

    const endDate = useMemo(() => {
        return getCustomPeriodEnd(selectedPeriod, periodStartDay).toISOString();
    }, [selectedPeriod, periodStartDay]);

    // API queries
    const {
        data: transactions = [],
        isLoading: loadingTransactions,
        refetch: refetchTransactions
    } = useGetTransactionsQuery({
        start: startDate,
        end: endDate,
        limit: APP_CONFIG.LARGE_TRANSACTION_QUERY_LIMIT,
    });

    const {
        data: accounts = [],
        isLoading: loadingAccounts,
        refetch: refetchAccounts
    } = useGetAccountsQuery();

    const {
        data: budgets = [],
        isLoading: loadingBudgets,
        refetch: refetchBudgets
    } = useGetBudgetsQuery({ periodId: selectedPeriod });

    const {
        data: categories = [],
    } = useGetCategoriesQuery();

    const isLoading = loadingTransactions || loadingAccounts || loadingBudgets;

    // Calculate total balance from all active accounts
    const totalBalance = useMemo(() => {
        return accounts
            .filter(account => !account.isArchived)
            .reduce((sum, account) => sum + account.openingBalance, 0);
    }, [accounts]);

    const dashboardData = useMemo(() => {
        let income = 0;
        let expense = 0;
        const incomeCategories: Record<string, number> = {};
        const expenseCategories: Record<string, number> = {};
        const dailyData: { [key: string]: { income: number; expense: number } } = {};
        const periodStart = dayjs(startDate);
        const periodEnd = dayjs(endDate);
        const daysInPeriod = periodEnd.diff(periodStart, 'day') + 1;

        transactions.forEach(transaction => {
            const transactionDate = dayjs(transaction.date).format('YYYY-MM-DD');
            if (!dailyData[transactionDate]) {
                dailyData[transactionDate] = { income: 0, expense: 0 };
            }

            if (transaction.type === 'income') {
                income += transaction.amount;
                dailyData[transactionDate].income += transaction.amount;
                if (transaction.categoryId) {
                    incomeCategories[transaction.categoryId] =
                        (incomeCategories[transaction.categoryId] || 0) + transaction.amount;
                }
                return;
            }

            if (transaction.type === 'expense') {
                expense += transaction.amount;
                dailyData[transactionDate].expense += transaction.amount;
                if (transaction.categoryId) {
                    expenseCategories[transaction.categoryId] =
                        (expenseCategories[transaction.categoryId] || 0) + transaction.amount;
                }
            }
        });

        const totalBudget = budgets.reduce((sum, b) => sum + b.amount, 0);
        const budgetUsed = expense;
        const budgetPercentage = totalBudget > 0 ? (budgetUsed / totalBudget) * 100 : 0;

        const chartData = Array.from({ length: Math.min(daysInPeriod, 30) }, (_, i) => {
            const currentDay = periodStart.add(i, 'day');
            const dayKey = currentDay.format('YYYY-MM-DD');
            const data = dailyData[dayKey] || { income: 0, expense: 0 };

            return {
                month: currentDay.format('D'),
                fullMonth: dayKey,
                income: data.income,
                expense: data.expense,
            };
        });

        const incomeCategoryData = Object.entries(incomeCategories)
            .map(([categoryId, amount]) => ({ categoryId, amount, type: 'income' as const }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 3);

        const expenseCategoryData = Object.entries(expenseCategories)
            .map(([categoryId, amount]) => ({ categoryId, amount, type: 'expense' as const }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 3);

        return {
            kpis: {
            income,
            expense,
            net: income - expense,
            budgetUsed,
            totalBudget,
            budgetPercentage,
            },
            chartData,
            categoryData: {
                income: incomeCategoryData,
                expense: expenseCategoryData,
            },
        };
    }, [transactions, budgets, startDate, endDate]);


    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await Promise.all([
                refetchTransactions(),
                refetchAccounts(),
                refetchBudgets(),
            ]);
        } finally {
            setRefreshing(false);
        }
    };

    const handleQuickAction = (action: string) => {
        switch (action) {
            case 'add-income':
                navigation.navigate('Add', { type: 'income' });
                break;
            case 'add-expense':
                navigation.navigate('Add', { type: 'expense' });
                break;
            case 'transfer':
                navigation.navigate('Add', { type: 'transfer' });
                break;
            case 'view-budget':
                navigation.navigate('ModalStack', { screen: 'Budget' });
                break;
            default:
                break;
        }
    };

    if (isLoading && transactions.length === 0) {
        return (
            <SafeContainer>
                <View style={[styles.loadingContainer, { backgroundColor: theme.colors.background }]}>
                    <LoadingSpinner size="large" />
                    <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>
                        Loading dashboard...
                    </Text>
                </View>
            </SafeContainer>
        );
    }

    return (
        <SafeContainer>
            <ScrollView
                style={[styles.container, { backgroundColor: theme.colors.background }]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        colors={[theme.colors.primary[500]]}
                        tintColor={theme.colors.primary[500]}
                    />
                }
            >
                {/* Period Selector */}
                <MonthSelector
                    selectedPeriod={selectedPeriod}
                    onPeriodChange={setSelectedPeriod}
                    periodStartDay={periodStartDay}
                />

                {/* Balance Overview - 2x2 Grid: Total, Net, Income, Expense */}
                <BalanceOverview
                    totalBalance={totalBalance}
                    net={dashboardData.kpis.net}
                    income={dashboardData.kpis.income}
                    expense={dashboardData.kpis.expense}
                    onIncomePress={() => navigation.navigate('Transactions', { filter: { type: 'income' } })}
                    onExpensePress={() => navigation.navigate('Transactions', { filter: { type: 'expense' } })}
                    currencyCode={currencyCode}
                />

                {/* Compact Quick Actions - 4 Actions in One Row */}
                <CompactQuickActions onAction={handleQuickAction} />

                {/* Mini Charts */}
                {transactions.length > 0 ? (
                    <>
                        {/* Income vs Expense Trend */}
                        <TrendChart trendData={dashboardData.chartData} currencyCode={currencyCode} />

                        {/* Account Overview & Category Breakdown Row */}
                        <View style={styles.row}>
                            <AccountOverview accounts={accounts} currencyCode={currencyCode} />
                            <CategoryBreakdown categoryData={dashboardData.categoryData} categories={categories} currencyCode={currencyCode} />
                        </View>
                    </>

                ) : (
                    <Card style={styles.emptyCard}>
                        <EmptyState
                            title="No transactions yet"
                            description="Start by adding your first income or expense"
                            actionLabel="Add Transaction"
                            onActionPress={() => navigation.navigate('Add', {})}
                        />
                    </Card>
                )}

                {/* Recent Transactions Preview */}
                <RecentTransactions
                    transactions={transactions}
                    categories={categories}
                    accounts={accounts}
                    onSeeAll={() => navigation.navigate('Transactions', {})}
                    maxItems={3}
                    currencyCode={currencyCode}
                />

                {/* Bottom spacing */}
                <SpacerVertical.XXL />
            </ScrollView>
        </SafeContainer>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        marginHorizontal: 4,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 16,
        fontSize: 14,
    },
    emptyCard: {
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 12,
    },
});
