import { logger } from '../../utils/logger';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeContainer } from '../../components/layout/SafeContainer';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import { useTheme } from '../../app/providers/ThemeProvider';
import { AppSecurityService } from '../../services/security/appSecurity';
import { Spacing } from '../../theme';

interface LockScreenProps {
  onUnlocked?: () => void;
}

const LockScreen: React.FC<LockScreenProps> = ({ onUnlocked }) => {
  const { theme } = useTheme();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUnlock = async () => {
    if (pin.length < 4) {
      setError('Enter your 4-6 digit PIN');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const isValid = await AppSecurityService.verifyPin(pin);
      if (!isValid) {
        setError('Incorrect PIN');
        return;
      }

      setPin('');
      onUnlocked?.();
    } catch (unlockError) {
      logger.error('Unable to unlock app:', unlockError);
      setError('Unable to unlock right now');
    } finally {
      setIsSubmitting(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: Spacing.base,
    },
    card: {
      width: '100%',
    },
    title: {
      color: theme.colors.text,
      fontSize: 24,
      fontWeight: '700',
      marginBottom: Spacing.xs,
      textAlign: 'center',
    },
    subtitle: {
      color: theme.colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: Spacing.base,
      textAlign: 'center',
    },
    actions: {
      marginTop: Spacing.sm,
    },
  });

  return (
    <SafeContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <Card style={styles.card} padding="large">
          <View>
            <Text style={styles.title}>Unlock IN-OUT</Text>
            <Text style={styles.subtitle}>Enter your app lock PIN.</Text>

            <Input
              label="PIN"
              value={pin}
              onChangeText={value => {
                setPin(value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              error={error}
              returnKeyType="done"
              onSubmitEditing={handleUnlock}
              testID="app-lock-pin-input"
            />

            <View style={styles.actions}>
              <Button
                title="Unlock"
                onPress={handleUnlock}
                loading={isSubmitting}
                disabled={pin.length < 4}
                fullWidth
                testID="app-lock-unlock-button"
              />
            </View>
          </View>
        </Card>
      </KeyboardAvoidingView>
    </SafeContainer>
  );
};

export default LockScreen;
