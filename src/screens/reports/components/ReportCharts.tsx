import React from 'react';
import { StyleSheet } from 'react-native';
import dayjs from 'dayjs';
import Card from '../../../components/ui/Card';
import { DonutChart } from './DonutChart';
import { HorizontalBarChart } from './HorizontalBarChart';
import { TrendChart } from './TrendChart';
import { BudgetProgressCards } from './BudgetProgressCards';
import { KeyMetricsCard } from './KeyMetricsCard';
import { CategoryTrendChart } from './CategoryTrendChart';
import { SpendingHeatmap } from './SpendingHeatmap';
import { ReportData } from '../hooks/useReportData';
import { formatCurrency } from '../../../utils/helpers/currencyUtils';

interface ReportChartsProps {
    reportData: ReportData;
    trendChartTitle: string;
    dateRange: {
        start: dayjs.Dayjs;
        end: dayjs.Dayjs;
        label: string;
    };
    currencyCode?: string;
}

export const ReportCharts: React.FC<ReportChartsProps> = ({
    reportData,
    trendChartTitle,
    dateRange,
    currencyCode = 'BDT',
}) => {
    return (
        <>
            {/* Key Metrics Dashboard */}
            <KeyMetricsCard metrics={reportData.keyMetrics} currencyCode={currencyCode} />

            {/* Budget Progress */}
            {reportData.budgetProgressData.length > 0 && (
                <BudgetProgressCards budgets={reportData.budgetProgressData} currencyCode={currencyCode} />
            )}

            {/* Trend Chart */}
            <TrendChart
                data={reportData.trendData}
                title={trendChartTitle}
                currencyCode={currencyCode}
            />

            {/* Top Expense Categories - Horizontal Bar Chart */}
            {reportData.topExpenseBarData.length > 0 && (
                <Card style={styles.chartCard}>
                    <HorizontalBarChart
                        data={reportData.topExpenseBarData}
                        title="Top Expense Categories"
                        subtitle="Your biggest spending categories"
                        limit={8}
                        currencyCode={currencyCode}
                    />
                </Card>
            )}

            {/* Income Categories - Donut Chart */}
            {reportData.incomePieData.length > 0 && (
                <Card style={styles.chartCard}>
                    <DonutChart
                        data={reportData.incomePieData}
                        title="Income Distribution"
                        centerValue={formatCurrency(reportData.totals.income, currencyCode, { decimals: 0 })}
                        currencyCode={currencyCode}
                    />
                </Card>
            )}

            {/* Expense Categories - Donut Chart */}
            {reportData.expensePieData.length > 0 && (
                <Card style={styles.chartCard}>
                    <DonutChart
                        data={reportData.expensePieData}
                        title="Expense Distribution"
                        centerValue={formatCurrency(reportData.totals.expense, currencyCode, { decimals: 0 })}
                        currencyCode={currencyCode}
                    />
                </Card>
            )}

            {/* Category Spending Trends Over Time */}
            {reportData.categoryTrendData.length > 0 && (
                <CategoryTrendChart data={reportData.categoryTrendData} currencyCode={currencyCode} />
            )}

            {/* Spending Heatmap */}
            {reportData.heatmapData.length > 0 && (
                <SpendingHeatmap
                    data={reportData.heatmapData}
                    startDate={dateRange.start}
                    endDate={dateRange.end}
                    currencyCode={currencyCode}
                />
            )}
        </>
    );
};

const styles = StyleSheet.create({
    chartCard: {
        marginBottom: 12,
    },
});
