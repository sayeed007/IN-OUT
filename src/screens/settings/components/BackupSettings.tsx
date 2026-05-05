import { logger } from '../../../utils/logger';
// src/screens/settings/components/BackupSettings.tsx
import React, { useState } from 'react';
import { Text, StyleSheet, View } from 'react-native';
import Card from '../../../components/ui/Card';
import Input from '../../../components/ui/Input';
import SettingItem from './SettingItem';
import { Spacing } from '../../../theme';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { DataManagementService } from '../../../services/storage/dataManagement';
import ConfirmationModal from '../../../components/modals/ConfirmationModal';
import AlertModal from '../../../components/modals/AlertModal';

interface ModalState {
  type: 'confirmation' | 'alert' | null;
  title: string;
  message: string;
  confirmText?: string;
  onConfirm?: () => void;
  alertType?: 'success' | 'error' | 'warning' | 'info';
  icon?: string;
  confirmStyle?: 'default' | 'destructive';
}

const BackupSettings: React.FC = () => {
  const { theme } = useTheme();
  const [isLoading, setIsLoading] = useState(false);
  const [modal, setModal] = useState<ModalState>({
    type: null,
    title: '',
    message: '',
  });
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [confirmBackupPassphrase, setConfirmBackupPassphrase] = useState('');
  const [passphraseError, setPassphraseError] = useState('');
  const [passphraseAction, setPassphraseAction] = useState<
    'backup' | 'restore' | null
  >(null);

  const styles = StyleSheet.create({
    section: {
      marginBottom: Spacing.base,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: theme.colors.text,
      marginBottom: Spacing.base,
    },
    infoText: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginBottom: Spacing.sm,
      lineHeight: 18,
    },
    passphraseFields: {
      width: '100%',
      marginBottom: Spacing.sm,
    },
  });

  const resetPassphraseModal = () => {
    setPassphraseAction(null);
    setBackupPassphrase('');
    setConfirmBackupPassphrase('');
    setPassphraseError('');
  };

  const validateBackupPassphrase = () => {
    if (backupPassphrase.length < 8) {
      setPassphraseError('Use at least 8 characters');
      return false;
    }

    if (
      passphraseAction === 'backup' &&
      backupPassphrase !== confirmBackupPassphrase
    ) {
      setPassphraseError('Passphrase confirmation does not match');
      return false;
    }

    return true;
  };

  const handleCreateBackup = async () => {
    if (isLoading) return;
    setPassphraseAction('backup');
  };

  const handleRestoreBackup = async () => {
    if (isLoading) return;
    setPassphraseAction('restore');
  };

  const handlePassphraseConfirm = async () => {
    if (!validateBackupPassphrase()) {
      return;
    }

    const passphrase = backupPassphrase;
    const action = passphraseAction;
    resetPassphraseModal();
    setIsLoading(true);

    try {
      if (action === 'backup') {
        const backupResult = await DataManagementService.backupAllData({
          passphrase,
        });
        const shareResult = await DataManagementService.shareBackupFile(
          backupResult.filePath,
          backupResult.fileName,
        );

        if (shareResult.cancelled) {
          setModal({
            type: 'alert',
            title: 'Backup Created',
            message:
              'Backup generated successfully. Use the share sheet to save it to Files, Drive, or another app.',
            alertType: 'success',
          });
        } else if (shareResult.shared) {
          setModal({
            type: 'alert',
            title: 'Backup Shared',
            message:
              'Your encrypted backup has been created and shared successfully.',
            alertType: 'success',
          });
        }
        return;
      }

      if (action === 'restore') {
        const result = await DataManagementService.restoreFromBackup({
          passphrase,
        });
        if (result) {
          setModal({
            type: 'alert',
            title: 'Restore Successful',
            message:
              'Data restored successfully. The app will refresh to load the restored data.',
            alertType: 'success',
          });
        }
      }
    } catch (error) {
      logger.error(
        `${action === 'restore' ? 'Restore' : 'Backup'} failed:`,
        error,
      );
      setModal({
        type: 'alert',
        title: action === 'restore' ? 'Restore Failed' : 'Backup Failed',
        message:
          action === 'restore'
            ? 'Unable to restore from backup. Check the file and passphrase, then try again.'
            : 'Unable to create backup. Please try again.',
        alertType: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestoreBackupLegacy = async () => {
    if (isLoading) return;

    setModal({
      type: 'confirmation',
      title: 'Restore Legacy Backup',
      message:
        'Only use this for older backups created before backup passphrases were added. Current data will be replaced.',
      confirmText: 'Restore',
      confirmStyle: 'destructive',
      icon: 'warning-outline',
      onConfirm: async () => {
        setModal({ type: null, title: '', message: '' });
        setIsLoading(true);
        try {
          const result = await DataManagementService.restoreFromBackup();
          if (result) {
            setModal({
              type: 'alert',
              title: 'Restore Successful',
              message:
                'Data restored successfully. The app will refresh to load the restored data.',
              alertType: 'success',
            });
          }
        } catch (error) {
          logger.error('Legacy restore failed:', error);
          setModal({
            type: 'alert',
            title: 'Restore Failed',
            message:
              'Unable to restore from backup. Please check the file and try again.',
            alertType: 'error',
          });
        } finally {
          setIsLoading(false);
        }
      },
    });
  };

  const handleExportCSV = async () => {
    if (isLoading) return;

    setModal({
      type: 'confirmation',
      title: 'Export to CSV',
      message:
        'This will export your transactions to CSV files for use in Excel or other spreadsheet applications.',
      confirmText: 'Export',
      icon: 'download-outline',
      onConfirm: async () => {
        setModal({ type: null, title: '', message: '' });
        setIsLoading(true);

        try {
          const hasData = await DataManagementService.checkDataExists();
          if (!hasData) {
            setModal({
              type: 'alert',
              title: 'No Data to Export',
              message:
                "You don't have any transactions, accounts, or categories to export yet.",
              alertType: 'warning',
            });
            return;
          }

          const exportResult = await DataManagementService.exportDataToCSV();

          // Automatically open share dialog
          const shareResult = await DataManagementService.shareExportedFile(
            exportResult.filePath,
            exportResult.fileName,
          );

          if (shareResult.cancelled) {
            setModal({
              type: 'alert',
              title: 'Export Completed',
              message:
                'CSV generated successfully. Use the share sheet to save it to Files, Drive, or another app.',
              alertType: 'success',
            });
          } else if (shareResult.shared) {
            setModal({
              type: 'alert',
              title: 'Export Shared',
              message: 'Your data has been exported and shared successfully.',
              alertType: 'success',
            });
          }
        } catch (error) {
          logger.error('Export failed:', error);
          setModal({
            type: 'alert',
            title: 'Export Failed',
            message: 'Unable to export data. Please try again.',
            alertType: 'error',
          });
        } finally {
          setIsLoading(false);
        }
      },
    });
  };

  const handleImportCSV = async () => {
    if (isLoading) return;

    setModal({
      type: 'confirmation',
      title: 'Import from CSV',
      message:
        'This will import transactions from a CSV file. Existing data will not be overwritten.',
      confirmText: 'Import',
      icon: 'cloud-upload-outline',
      onConfirm: async () => {
        setModal({ type: null, title: '', message: '' });
        setIsLoading(true);
        try {
          const result = await DataManagementService.importDataFromCSV();
          if (result && result.count > 0) {
            const issueSummary =
              result.skipped || result.errors.length
                ? `\n\n${result.skipped} duplicate rows skipped. ${result.errors.length} invalid rows ignored.`
                : '';
            const errorPreview = result.errors.length
              ? `\n${result.errors.slice(0, 3).join('\n')}`
              : '';
            setModal({
              type: 'alert',
              title: 'Import Successful',
              message: `Successfully imported ${result.count} transactions.${issueSummary}${errorPreview}`,
              alertType: 'success',
            });
          } else if (result === null) {
            setModal({
              type: 'alert',
              title: 'Import Warning',
              message: 'No valid transactions found in the CSV file.',
              alertType: 'warning',
            });
          }
        } catch (error) {
          logger.error('Import failed:', error);
          setModal({
            type: 'alert',
            title: 'Import Failed',
            message:
              'Unable to import data. Please check your CSV format and try again.',
            alertType: 'error',
          });
        } finally {
          setIsLoading(false);
        }
      },
    });
  };

  const closeModal = () => {
    setModal({ type: null, title: '', message: '' });
  };

  return (
    <>
      <Card style={styles.section} padding="small">
        <Text style={styles.sectionTitle}>Backup & Restore</Text>

        <Text style={styles.infoText}>
          Create encrypted backups of your data and share them via email,
          messaging apps, or cloud storage.
        </Text>

        <SettingItem
          title="Create Backup"
          subtitle={
            isLoading
              ? 'Creating backup...'
              : 'Create passphrase-protected encrypted JSON'
          }
          onPress={handleCreateBackup}
          disabled={isLoading}
        />

        <SettingItem
          title="Restore from Backup"
          subtitle={
            isLoading ? 'Restoring...' : 'Restore with your backup passphrase'
          }
          onPress={handleRestoreBackup}
          disabled={isLoading}
        />

        <SettingItem
          title="Restore Legacy Backup"
          subtitle={
            isLoading ? 'Restoring...' : 'Restore old backup without passphrase'
          }
          onPress={handleRestoreBackupLegacy}
          disabled={isLoading}
        />

        <SettingItem
          title="Export to CSV"
          subtitle={
            isLoading
              ? 'Exporting...'
              : 'Export transactions for Excel/spreadsheets'
          }
          onPress={handleExportCSV}
          disabled={isLoading}
        />

        <SettingItem
          title="Import from CSV"
          subtitle={
            isLoading ? 'Importing...' : 'Import transactions from CSV file'
          }
          onPress={handleImportCSV}
          disabled={isLoading}
        />
      </Card>

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={modal.type === 'confirmation'}
        title={modal.title}
        message={modal.message}
        confirmText={modal.confirmText}
        confirmStyle={modal.confirmStyle}
        icon={modal.icon}
        onConfirm={modal.onConfirm || closeModal}
        onCancel={closeModal}
      />

      {/* Alert Modal */}
      <AlertModal
        visible={modal.type === 'alert'}
        title={modal.title}
        message={modal.message}
        type={modal.alertType}
        onClose={closeModal}
      />

      <ConfirmationModal
        visible={passphraseAction !== null}
        title={
          passphraseAction === 'backup'
            ? 'Backup Passphrase'
            : 'Restore Passphrase'
        }
        message={
          passphraseAction === 'backup'
            ? 'Create a passphrase you can remember. You will need it to restore this backup on any device.'
            : 'Enter the passphrase used when this backup was created.'
        }
        confirmText={
          passphraseAction === 'backup' ? 'Create & Share' : 'Select Backup'
        }
        confirmStyle={
          passphraseAction === 'restore' ? 'destructive' : 'default'
        }
        icon={
          passphraseAction === 'backup' ? 'key-outline' : 'lock-open-outline'
        }
        onConfirm={handlePassphraseConfirm}
        onCancel={resetPassphraseModal}
      >
        <View style={styles.passphraseFields}>
          <Input
            label="Passphrase"
            value={backupPassphrase}
            onChangeText={value => {
              setBackupPassphrase(value);
              setPassphraseError('');
            }}
            secureTextEntry
            error={passphraseError}
          />

          {passphraseAction === 'backup' && (
            <Input
              label="Confirm Passphrase"
              value={confirmBackupPassphrase}
              onChangeText={value => {
                setConfirmBackupPassphrase(value);
                setPassphraseError('');
              }}
              secureTextEntry
            />
          )}
        </View>
      </ConfirmationModal>
    </>
  );
};

export default BackupSettings;
