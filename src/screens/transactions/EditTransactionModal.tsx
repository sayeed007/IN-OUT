import { logger } from '../../utils/logger';
// src/screens/transactions/EditTransactionModal.tsx
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Animated from 'react-native-reanimated';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/providers/ThemeProvider';
import { AccountSelector } from '../../components/forms/AccountSelector';
import { CategorySelector } from '../../components/forms/CategorySelector';
import { DatePicker } from '../../components/forms/DatePicker';
import { TagInput } from '../../components/forms/TagInput';
import { AccountCreationModal } from '../../components/modals/AccountCreationModal';
import { CategoryCreationModal } from '../../components/modals/CategoryCreationModal';
import { Button } from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { GradientHeader } from '../../components/ui/GradientHeader';
import Input from '../../components/ui/Input';
import {
  useGetAccountsQuery,
  useGetCategoriesQuery,
  useGetTransactionQuery,
  useUpdateTransactionMutation,
} from '../../state/api';
import type { Transaction, TransactionType } from '../../types/global';
import type { ModalStackScreenProps } from '../../types/navigation';
import { showToast } from '../../utils/helpers/toast';
import { parseStrictNumber, validateTransaction } from '../../utils/helpers/validationUtils';
import { SpacerVertical } from '../../components/ui/Spacer';

type Props = ModalStackScreenProps<'EditTransaction'>;

interface TransactionForm {
  type: TransactionType;
  amount: string;
  accountId: string;
  accountIdTo?: string;
  categoryId?: string;
  date: string;
  note: string;
  tags: string[];
}

export const EditTransactionModal: React.FC<Props> = ({ navigation, route }) => {
  const { transactionId } = route.params;
  const { theme } = useTheme();

  const { data: transaction, isLoading } = useGetTransactionQuery(transactionId);
  const { data: accounts = [] } = useGetAccountsQuery();
  const { data: categories = [] } = useGetCategoriesQuery();
  const [updateTransaction] = useUpdateTransactionMutation();

  const [transactionType, setTransactionType] = useState<TransactionType>(transaction?.type || 'expense');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['essentials']));

  // Quick add modals state
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
  } = useForm<TransactionForm>({
    defaultValues: {
      type: transaction?.type || 'expense',
      amount: transaction?.amount.toString() || '',
      accountId: transaction?.accountId || '',
      accountIdTo: transaction?.accountIdTo || '',
      categoryId: transaction?.categoryId || '',
      date: transaction?.date || new Date().toISOString(),
      note: transaction?.note || '',
      tags: transaction?.tags || [],
    },
  });

  const watchedAmount = watch('amount');
  const watchedAccountId = watch('accountId');
  const watchedAccountIdTo = watch('accountIdTo');
  const watchedCategoryId = watch('categoryId');
  const activeCategories = useMemo(
    () => categories.filter(category => !category.isArchived),
    [categories]
  );
  const selectableAccounts = useMemo(
    () => accounts.filter(account =>
      !account.isArchived ||
      account.id === watchedAccountId ||
      account.id === watchedAccountIdTo
    ),
    [accounts, watchedAccountId, watchedAccountIdTo]
  );
  const selectableCategories = useMemo(
    () => categories.filter(category =>
      !category.isArchived || category.id === watchedCategoryId
    ),
    [categories, watchedCategoryId]
  );

  // Update form when transaction loads
  useFocusEffect(
    useCallback(() => {
      if (transaction) {
        setTransactionType(transaction.type);
        reset({
          type: transaction.type,
          amount: transaction.amount.toString(),
          accountId: transaction.accountId,
          accountIdTo: transaction.accountIdTo || '',
          categoryId: transaction.categoryId || '',
          date: transaction.date,
          note: transaction.note || '',
          tags: transaction.tags,
        });
      }
    }, [transaction, reset])
  );

  // Calculate form completion
  const formSteps = useMemo(() => {
    return [
      {
        id: 'amount',
        title: 'Amount',
        required: true,
        completed: (() => {
          const amount = parseStrictNumber(watchedAmount);
          return amount !== null && amount > 0;
        })(),
      },
      {
        id: 'account',
        title: 'Account',
        required: true,
        completed: !!watchedAccountId,
      },
      {
        id: 'transferAccount',
        title: 'To Account',
        required: transactionType === 'transfer',
        completed: transactionType !== 'transfer' || !!watchedAccountIdTo,
      },
      {
        id: 'category',
        title: 'Category',
        required: transactionType !== 'transfer',
        completed: transactionType === 'transfer' || !!watchedCategoryId,
      },
    ];
  }, [watchedAmount, watchedAccountId, watchedAccountIdTo, watchedCategoryId, transactionType]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  const handleTypeChange = (type: TransactionType) => {
    setTransactionType(type);
    setValue('type', type);

    // Auto-set smart defaults when type changes
    if (type !== 'transfer' && !watchedCategoryId) {
      const suggestedCategory = activeCategories.find(cat => cat.type === type);
      if (suggestedCategory) {
        setValue('categoryId', suggestedCategory.id);
      }
    }
  };

  const handleQuickAddAccount = () => {
    setShowAccountModal(true);
  };

  const handleQuickAddCategory = () => {
    setShowCategoryModal(true);
  };

  const handleAccountCreated = (account: any) => {
    setValue('accountId', account.id);
  };

  const handleCategoryCreated = (category: any) => {
    setValue('categoryId', category.id);
  };

  const onSubmit = async (data: TransactionForm) => {
    if (!transaction) return;

    try {
      setIsSubmitting(true);

      // Convert amount to number
      const amount = parseStrictNumber(data.amount);
      if (amount === null || amount <= 0) {
        showToast.error('Please enter a valid amount');
        return;
      }

      // Prepare transaction data
      const transactionData: Partial<Transaction> = {
        id: transaction.id,
        type: data.type,
        amount,
        accountId: data.accountId,
        accountIdTo: data.type === 'transfer' ? data.accountIdTo : null,
        categoryId: data.type !== 'transfer' ? data.categoryId : null,
        date: data.date,
        note: data.note || undefined,
        tags: data.tags,
        attachmentIds: transaction.attachmentIds || [],
        currencyCode: accounts.find(acc => acc.id === data.accountId)?.currencyCode || 'BDT',
      };

      // Validate transaction
      const validationResults = validateTransaction({
        type: data.type,
        amount,
        accountId: data.accountId,
        accountIdTo: data.accountIdTo,
        categoryId: data.categoryId,
        date: data.date,
        note: data.note,
      });

      // Check for validation errors
      const hasErrors = Object.values(validationResults).some(result => !result.isValid);
      if (hasErrors) {
        const errorMessages = Object.values(validationResults)
          .flatMap(result => result.errors)
          .join('\n');
        showToast.error(errorMessages, 'Validation Error');
        return;
      }

      // Update transaction
      await updateTransaction({ ...transactionData, id: transaction.id }).unwrap();

      showToast.success('Transaction updated successfully!');

      // Close modal
      navigation.goBack();

    } catch (error) {
      logger.error('Failed to update transaction:', error);
      showToast.error('Failed to update transaction. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid = () => {
    const requiredSteps = formSteps.filter(step => step.required);
    return requiredSteps.every(step => step.completed);
  };

  const filteredCategories = selectableCategories.filter(category =>
    transactionType === 'transfer' ? false : category.type === transactionType
  );

  if (isLoading || !transaction) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <GradientHeader
          title="Edit Transaction"
          subtitle="Loading..."
          showBackButton
          onBackPress={() => navigation.goBack()}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <GradientHeader
        title="Edit Transaction"
        subtitle={`Update your ${transactionType}`}
        showBackButton
        onBackPress={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >

        {/* Quick Type Selector - Always visible */}
        <Card style={styles.card}>
          <View style={styles.typeSelector}>
            {(['income', 'expense', 'transfer'] as TransactionType[]).map((type) => (
              <Button
                key={type}
                title={type.charAt(0).toUpperCase() + type.slice(1)}
                variant={transactionType === type ? 'primary' : 'secondary'}
                onPress={() => handleTypeChange(type)}
                style={styles.typeButton}
                textStyle={styles.typeButtonText}
                size='small'
              />
            ))}
          </View>
        </Card>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >

          {/* Essential Information - Always expanded */}
          <Card style={styles.card}>

            {/* Title - Essential Details */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Essential Details
              </Text>
              <Controller
                control={control}
                name="date"
                render={({ field: { value, onChange } }) => (
                  <DatePicker
                    date={new Date(value)}
                    onDateChange={(date) => onChange(date.toISOString())}
                    showLabel={false}
                    compact={true}
                    placeholder="Today"
                  />
                )}
              />
            </View>

            {/* Amount Input */}
            <Controller
              control={control}
              name="amount"
              rules={{ required: 'Amount is required' }}
              render={({ field: { value, onChange } }) => (
                <Input
                  label="Amount"
                  value={value}
                  onChangeText={onChange}
                  placeholder="0.00"
                  keyboardType="numeric"
                  inputStyle={styles.amountInput}
                />
              )}
            />

            {/* Account Selection with Floating Label */}
            <Controller
              control={control}
              name="accountId"
              rules={{ required: 'Account is required' }}
              render={({ field: { value, onChange } }) => (
                <AccountSelector
                  accounts={selectableAccounts}
                  selectedAccountId={value}
                  onSelectAccount={onChange}
                  compact={true}
                  floatingLabel={true}
                  label="Account"
                  onQuickAdd={handleQuickAddAccount}
                />
              )}
            />

            {/* Transfer To Account */}
            {transactionType === 'transfer' && (
              <Controller
                control={control}
                name="accountIdTo"
                rules={{ required: 'Destination account is required' }}
                render={({ field: { value, onChange } }) => (
                  <AccountSelector
                    accounts={selectableAccounts.filter(acc => acc.id !== watchedAccountId)}
                    selectedAccountId={value}
                    onSelectAccount={onChange}
                    compact={true}
                    floatingLabel={true}
                    label="To Account"
                    onQuickAdd={handleQuickAddAccount}
                  />
                )}
              />
            )}

            {/* Category Selection with Floating Label */}
            {transactionType !== 'transfer' && (
              <Controller
                control={control}
                name="categoryId"
                rules={{ required: 'Category is required' }}
                render={({ field: { value, onChange } }) => (
                  <CategorySelector
                    categories={filteredCategories}
                    selectedCategoryId={value}
                    onSelectCategory={onChange}
                    compact={true}
                    floatingLabel={true}
                    label="Category"
                    onQuickAdd={handleQuickAddCategory}
                  />
                )}
              />
            )}
          </Card>

          {/* Optional Details - Collapsible */}
          <Card style={styles.card}>
            <TouchableOpacity
              style={styles.collapsibleHeader}
              onPress={() => toggleSection('optional')}
            >
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Optional Details
              </Text>
              <Icon
                name={expandedSections.has('optional') ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>

            {expandedSections.has('optional') && (
              <Animated.View style={styles.collapsibleContent}>

                {/* Note */}
                <Controller
                  control={control}
                  name="note"
                  render={({ field: { value, onChange } }) => (
                    <Input
                      label="Note"
                      value={value}
                      onChangeText={onChange}
                      placeholder="Add a note (optional)"
                      multiline
                      numberOfLines={2}
                      inputStyle={styles.noteInput}
                    />
                  )}
                />

                {/* Tags */}
                <Controller
                  control={control}
                  name="tags"
                  render={({ field: { value, onChange } }) => (
                    <TagInput
                      tags={value}
                      onTagsChange={onChange}
                      placeholder="Add tags (optional)"
                    />
                  )}
                />
              </Animated.View>
            )}
          </Card>

        </ScrollView>

        {/* Floating Action Button */}
        <View style={styles.floatingButton}>
          <Button
            title={isFormValid() ? "Update Transaction" : "Complete Required Fields"}
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
            disabled={!isFormValid()}
            style={StyleSheet.flatten([
              styles.submitButton,
              !isFormValid() && styles.submitButtonDisabled
            ])}
          />

          {/* Bottom spacing */}
          <SpacerVertical.MD />

        </View>
      </KeyboardAvoidingView>

      {/* Account Creation Modal */}
      {showAccountModal &&
        <AccountCreationModal
          visible={showAccountModal}
          onClose={() => setShowAccountModal(false)}
          onAccountCreated={handleAccountCreated}
        />
      }

      {/* Category Creation Modal */}
      {showCategoryModal &&
        <CategoryCreationModal
          visible={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          onCategoryCreated={handleCategoryCreated}
          type={transactionType}
        />
      }

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    marginHorizontal: 12,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  card: {
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  typeButton: {
    flex: 1,
  },
  typeButtonText: {
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  collapsibleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  collapsibleContent: {
    marginTop: 12,
  },
  noteInput: {
  },
  floatingButton: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  submitButton: {
    width: '100%',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  amountInput: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 0,
  },
});

export default EditTransactionModal;
