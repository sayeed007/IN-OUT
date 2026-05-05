import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ScrollView } from 'react-native';
import { TransactionItem } from '../src/components/lists/TransactionItem';
import { AccountPickerModal } from '../src/components/forms/AccountPickerModal';
import { CategoryPickerModal } from '../src/components/forms/CategoryPickerModal';
import type { Account, Category, Transaction } from '../src/types/global';

jest.mock('../src/app/providers/ThemeProvider', () => {
  const { lightTheme } = jest.requireActual('../src/theme');

  return {
    useTheme: () => ({
      theme: lightTheme,
      isDark: false,
      toggleTheme: () => {},
    }),
  };
});

const findByAccessibilityLabel = (
  renderer: ReactTestRenderer.ReactTestRenderer,
  label: string,
) => renderer.root.find(node => node.props.accessibilityLabel === label);

const stopPropagationEvent = {
  stopPropagation: jest.fn(),
};

const baseAccount: Account = {
  id: 'account-1',
  name: 'Cash',
  type: 'cash',
  initialBalance: 0,
  openingBalance: 0,
  currencyCode: 'BDT',
  isArchived: false,
  createdAt: 'now',
  updatedAt: 'now',
};

const baseCategory: Category = {
  id: 'category-1',
  name: 'Food',
  type: 'expense',
  parentId: null,
  color: '#EF4444',
  icon: 'restaurant-outline',
  isArchived: false,
  createdAt: 'now',
  updatedAt: 'now',
};

describe('transaction row actions', () => {
  it('calls edit and delete handlers from row action buttons', () => {
    const transaction: Transaction = {
      id: 'transaction-1',
      type: 'expense',
      amount: 42,
      accountId: baseAccount.id,
      accountIdTo: null,
      categoryId: baseCategory.id,
      currencyCode: 'BDT',
      date: '2026-05-05T10:00:00.000Z',
      note: 'Lunch',
      tags: [],
      attachmentIds: [],
      createdAt: 'now',
      updatedAt: 'now',
    };

    const onPress = jest.fn();
    const onEdit = jest.fn();
    const onDelete = jest.fn();

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TransactionItem
          transaction={transaction}
          onPress={onPress}
          onEdit={onEdit}
          onDelete={onDelete}
          accounts={[baseAccount]}
          categories={[baseCategory]}
        />,
      );
    });

    ReactTestRenderer.act(() => {
      findByAccessibilityLabel(renderer!, 'Edit transaction').props.onPress(
        stopPropagationEvent,
      );
      findByAccessibilityLabel(renderer!, 'Delete transaction').props.onPress(
        stopPropagationEvent,
      );
    });

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('picker modal commit behavior', () => {
  it('commits account selection only when confirmed', () => {
    const onSelectAccount = jest.fn();
    const onClose = jest.fn();

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AccountPickerModal
          visible
          accounts={[
            baseAccount,
            { ...baseAccount, id: 'account-2', name: 'Bank', type: 'bank' },
          ]}
          selectedAccountId="account-1"
          onSelectAccount={onSelectAccount}
          onClose={onClose}
        />,
      );
    });

    const scrollView = renderer!.root.findByType(ScrollView);

    ReactTestRenderer.act(() => {
      scrollView.props.onMomentumScrollEnd({
        nativeEvent: { contentOffset: { y: 60 } },
      });
    });

    expect(onSelectAccount).not.toHaveBeenCalled();

    ReactTestRenderer.act(() => {
      findByAccessibilityLabel(
        renderer!,
        'Confirm account selection',
      ).props.onPress();
    });

    expect(onSelectAccount).toHaveBeenCalledWith('account-2');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not commit category selection when cancelled', () => {
    const onSelectCategory = jest.fn();
    const onClose = jest.fn();

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <CategoryPickerModal
          visible
          categories={[
            baseCategory,
            { ...baseCategory, id: 'category-2', name: 'Transport' },
          ]}
          selectedCategoryId="category-1"
          onSelectCategory={onSelectCategory}
          onClose={onClose}
        />,
      );
    });

    const scrollView = renderer!.root.findByType(ScrollView);

    ReactTestRenderer.act(() => {
      scrollView.props.onMomentumScrollEnd({
        nativeEvent: { contentOffset: { y: 60 } },
      });
      findByAccessibilityLabel(
        renderer!,
        'Cancel category selection',
      ).props.onPress();
    });

    expect(onSelectCategory).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
