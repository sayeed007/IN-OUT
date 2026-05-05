import { logger } from '../../../utils/logger';
// src/screens/settings/components/PreferencesSettings.tsx
import React, { useState } from 'react';
import { Text, StyleSheet, Switch, Appearance, View } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import Card from '../../../components/ui/Card';
import Input from '../../../components/ui/Input';
import SettingItem from './SettingItem';
import { Spacing } from '../../../theme';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { RootState } from '../../../state/store';
import { updatePreferences } from '../../../state/slices/preferencesSlice';
import { resetToCurrentPeriod, setLocked } from '../../../state/slices/appSlice';
import { DateFormatSelectionModal } from '../../../components/modals/DateFormatSelectionModal';
import { FirstDayOfWeekSelectionModal } from '../../../components/modals/FirstDayOfWeekSelectionModal';
import { PeriodStartDaySelectionModal } from '../../../components/modals/PeriodStartDaySelectionModal';
import ConfirmationModal from '../../../components/modals/ConfirmationModal';
import { AppSecurityService } from '../../../services/security/appSecurity';
import { validatePIN } from '../../../utils/helpers/validationUtils';
import { showToast } from '../../../utils/helpers/toast';

type PinModalMode = 'enable' | 'disable' | null;

const PreferencesSettings: React.FC = () => {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const preferences = useSelector((state: RootState) => state.preferences);

  const [showDateFormatModal, setShowDateFormatModal] = useState(false);
  const [showFirstDayModal, setShowFirstDayModal] = useState(false);
  const [showPeriodStartDayModal, setShowPeriodStartDayModal] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<PinModalMode>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');

  // const handleNotificationsToggle = (value: boolean) => {
  //   dispatch(updatePreferences({ enableNotifications: value }));
  // };

  const resetPinModal = () => {
    setPinModalMode(null);
    setPin('');
    setConfirmPin('');
    setPinError('');
  };

  const handleAppLockToggle = (value: boolean) => {
    setPinModalMode(value ? 'enable' : 'disable');
  };

  const normalizePin = (value: string) => value.replace(/\D/g, '').slice(0, 6);

  const handlePinConfirm = async () => {
    setPinError('');

    try {
      if (pinModalMode === 'enable') {
        const validation = validatePIN(pin);
        if (!validation.isValid) {
          setPinError(validation.errors[0]);
          return;
        }

        if (pin !== confirmPin) {
          setPinError('PIN confirmation does not match');
          return;
        }

        await AppSecurityService.setPin(pin);
        dispatch(updatePreferences({ enableAppLock: true }));
        dispatch(setLocked(false));
        showToast.success('PIN app lock is enabled');
        resetPinModal();
        return;
      }

      if (pinModalMode === 'disable') {
        const isValid = await AppSecurityService.verifyPin(pin);
        if (!isValid) {
          setPinError('Incorrect PIN');
          return;
        }

        await AppSecurityService.clearPin();
        dispatch(updatePreferences({ enableAppLock: false }));
        dispatch(setLocked(false));
        showToast.success('PIN app lock is disabled');
        resetPinModal();
      }
    } catch (error) {
      logger.error('Unable to update app lock:', error);
      setPinError('Unable to update app lock right now');
    }
  };

  const handleThemeChange = (isDark: boolean) => {
    const newTheme = isDark ? 'dark' : 'light';
    dispatch(updatePreferences({ theme: newTheme }));
  };

  const getCurrentThemeDisplayValue = () => {
    if (preferences.theme === 'system') {
      // Show system appearance preference as the current state
      return Appearance.getColorScheme() === 'dark';
    }
    return preferences.theme === 'dark';
  };

  const handleDateFormatSelect = (format: 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD') => {
    dispatch(updatePreferences({ dateFormat: format }));
  };

  const handleFirstDaySelect = (day: 0 | 1) => {
    dispatch(updatePreferences({ firstDayOfWeek: day }));
  };

  const handlePeriodStartDaySelect = (day: number) => {
    dispatch(updatePreferences({ budgetStartDay: day }));
    // Reset to current period with the new start day
    dispatch(resetToCurrentPeriod(day));
  };

  const getFirstDayLabel = () => {
    return preferences.firstDayOfWeek === 0 ? 'Saturday' : 'Sunday';
  };

  const getPeriodStartDaySubtitle = () => {
    const day = preferences.budgetStartDay;
    if (day === 1) {
      return '1st to last day of month';
    }
    const prevDay = day - 1;
    return `${day}${getOrdinalSuffix(day)} to ${prevDay}${getOrdinalSuffix(prevDay)} of next month`;
  };

  const getOrdinalSuffix = (day: number): string => {
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  };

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
    pinFields: {
      width: '100%',
      marginBottom: Spacing.sm,
    },
  });

  const switchTrackColor = {
    false: theme.colors.neutral[300] || '#E5E7EB',
    true: theme.colors.primary[500] || '#6366F1',
  };

  return (
    <>
      <Card style={styles.section} padding="small">
        <Text style={styles.sectionTitle}>Preferences</Text>

        {/* <SettingItem
          title="Notifications"
          subtitle="Get alerts for budget limits and reminders"
          rightComponent={
            <Switch
              value={preferences.enableNotifications}
              onValueChange={handleNotificationsToggle}
              trackColor={switchTrackColor}
              thumbColor="#FFFFFF"
            />
          }
          showArrow={false}
        /> */}

        <SettingItem
          title="PIN App Lock"
          subtitle="Require a PIN after launch or background timeout"
          rightComponent={
            <Switch
              value={preferences.enableAppLock}
              onValueChange={handleAppLockToggle}
              trackColor={switchTrackColor}
              thumbColor="#FFFFFF"
            />
          }
          showArrow={false}
        />

        <SettingItem
          title="Dark Mode"
          subtitle="Switch between light and dark themes"
          rightComponent={
            <Switch
              value={getCurrentThemeDisplayValue()}
              onValueChange={handleThemeChange}
              trackColor={switchTrackColor}
              thumbColor="#FFFFFF"
            />
          }
          showArrow={false}
        />

        <SettingItem
          title="Date Format"
          subtitle={preferences.dateFormat}
          onPress={() => setShowDateFormatModal(true)}
        />

        <SettingItem
          title="First Day of Week"
          subtitle={getFirstDayLabel()}
          onPress={() => setShowFirstDayModal(true)}
        />

        <SettingItem
          title="Period Start Day"
          subtitle={getPeriodStartDaySubtitle()}
          onPress={() => setShowPeriodStartDayModal(true)}
        />
      </Card>

      {showDateFormatModal &&
        <DateFormatSelectionModal
          visible={showDateFormatModal}
          onClose={() => setShowDateFormatModal(false)}
          selectedFormat={preferences.dateFormat}
          onFormatSelect={handleDateFormatSelect}
        />
      }

      {showFirstDayModal &&
        <FirstDayOfWeekSelectionModal
          visible={showFirstDayModal}
          onClose={() => setShowFirstDayModal(false)}
          selectedDay={preferences.firstDayOfWeek}
          onDaySelect={handleFirstDaySelect}
        />
      }

      {showPeriodStartDayModal &&
        <PeriodStartDaySelectionModal
          visible={showPeriodStartDayModal}
          onClose={() => setShowPeriodStartDayModal(false)}
          selectedDay={preferences.budgetStartDay}
          onDaySelect={handlePeriodStartDaySelect}
        />
      }

      <ConfirmationModal
        visible={pinModalMode !== null}
        title={pinModalMode === 'enable' ? 'Create App Lock PIN' : 'Disable App Lock'}
        message={
          pinModalMode === 'enable'
            ? 'Use a 4-6 digit PIN to unlock the app.'
            : 'Enter your current PIN to disable app lock.'
        }
        confirmText={pinModalMode === 'enable' ? 'Enable' : 'Disable'}
        cancelText="Cancel"
        confirmStyle={pinModalMode === 'disable' ? 'destructive' : 'default'}
        onConfirm={handlePinConfirm}
        onCancel={resetPinModal}
        icon={pinModalMode === 'disable' ? 'lock-open-outline' : 'lock-closed-outline'}
      >
        <View style={styles.pinFields}>
          <Input
            label="PIN"
            value={pin}
            onChangeText={value => {
              setPin(normalizePin(value));
              setPinError('');
            }}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            error={pinError}
          />

          {pinModalMode === 'enable' && (
            <Input
              label="Confirm PIN"
              value={confirmPin}
              onChangeText={value => {
                setConfirmPin(normalizePin(value));
                setPinError('');
              }}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
            />
          )}
        </View>
      </ConfirmationModal>
    </>
  );
};

export default PreferencesSettings;
