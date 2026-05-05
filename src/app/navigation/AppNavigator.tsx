import { logger } from '../../utils/logger';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, StatusBar } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTheme } from '../providers/ThemeProvider';

// Navigation Components
import TabNavigator from './TabNavigator';
import StackNavigator from './StackNavigator';

// Screens
import LockScreen from '../../screens/auth/LockScreen';
import OnboardingScreen from '../../screens/auth/OnboardingScreen';
import SplashScreen from '../../components/ui/SplashScreen';

// Services
import AppInitializationService from '../../services/storage/appInitialization';
import { AppSecurityService } from '../../services/security/appSecurity';

// Types
import { RootStackParamList } from './types';
import { RootState } from '../../state/store';
import { setLocked, updateLastActive } from '../../state/slices/appSlice';

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {
    const [isOnboarded, setIsOnboarded] = useState<boolean | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [showSplash, setShowSplash] = useState(true);
    const [hasLockPin, setHasLockPin] = useState<boolean | null>(null);
    const hasEvaluatedInitialLock = useRef(false);
    const { theme, isDark } = useTheme();
    const dispatch = useDispatch();
    const preferences = useSelector((state: RootState) => state.preferences);
    const isLocked = useSelector((state: RootState) => state.app.isLocked);

    const appInit = AppInitializationService.getInstance();

    useEffect(() => {
        checkOnboardingStatus();

    }, []);

    useEffect(() => {
        let isMounted = true;

        AppSecurityService.hasPin()
            .then(configured => {
                if (isMounted) {
                    setHasLockPin(configured);
                }
            })
            .catch(error => {
                logger.error('Failed to read app lock configuration:', error);
                if (isMounted) {
                    setHasLockPin(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [preferences.enableAppLock]);

    useEffect(() => {
        if (isOnboarded === null || hasLockPin === null) {
            return;
        }

        if (!preferences.enableAppLock || !hasLockPin) {
            dispatch(setLocked(false));
            hasEvaluatedInitialLock.current = true;
            return;
        }

        if (isOnboarded && !hasEvaluatedInitialLock.current) {
            dispatch(setLocked(true));
        }

        hasEvaluatedInitialLock.current = true;
    }, [dispatch, hasLockPin, isOnboarded, preferences.enableAppLock]);

    useEffect(() => {
        let previousState: AppStateStatus = AppState.currentState;
        let backgroundTimestamp = Date.now();

        const subscription = AppState.addEventListener('change', nextState => {
            const lockEnabled = Boolean(isOnboarded && preferences.enableAppLock && hasLockPin);

            if (!lockEnabled) {
                previousState = nextState;
                return;
            }

            if (previousState === 'active' && nextState.match(/inactive|background/)) {
                backgroundTimestamp = Date.now();
                dispatch(updateLastActive());
            }

            if (nextState === 'active' && previousState.match(/inactive|background/)) {
                const timeoutMs = Math.max(0, preferences.lockTimeout) * 60 * 1000;
                const elapsedMs = Date.now() - backgroundTimestamp;
                if (elapsedMs >= timeoutMs) {
                    dispatch(setLocked(true));
                }
            }

            previousState = nextState;
        });

        return () => subscription.remove();
    }, [
        dispatch,
        hasLockPin,
        isOnboarded,
        preferences.enableAppLock,
        preferences.lockTimeout,
    ]);

    const checkOnboardingStatus = async () => {
        try {
            const onboardingComplete = await appInit.isOnboardingComplete();
            setIsOnboarded(onboardingComplete);
        } catch (error) {
            logger.error('Failed to check onboarding status:', error);
            setIsOnboarded(false);
        } finally {
            setIsLoading(false);
        }
    };

    // Theme colors - use theme object instead of hardcoded colors
    const backgroundColor = theme.colors.background;
    const statusBarStyle = isDark ? 'light-content' : 'dark-content';

    // Show splash screen first
    if (showSplash) {
        return (
            <SplashScreen
                onFinish={() => setShowSplash(false)}
                duration={2500}
            />
        );
    }

    if (isLoading) {
        // Loading after splash screen
        return null;
    }

    const unlockApp = () => {
        dispatch(updateLastActive());
        dispatch(setLocked(false));
    };

    if (isOnboarded && preferences.enableAppLock && hasLockPin && isLocked) {
        return (
            <>
                <StatusBar
                    barStyle={statusBarStyle}
                    backgroundColor={backgroundColor}
                    translucent={false}
                />
                <LockScreen onUnlocked={unlockApp} />
            </>
        );
    }

    const initialRouteName = isOnboarded ? 'Main' : 'Onboarding';

    return (
        <>
            <StatusBar
                barStyle={statusBarStyle}
                backgroundColor={backgroundColor}
                translucent={false}
            />

            <Stack.Navigator
                initialRouteName={initialRouteName}
                screenOptions={{
                    headerShown: false,
                    gestureEnabled: false,
                    animation: 'slide_from_right',
                }}
            >
                {/* Onboarding Flow */}
                <Stack.Screen
                    name="Onboarding"
                    component={OnboardingScreen}
                    options={{
                        gestureEnabled: false,
                        animation: 'fade',
                    }}
                />

                {/* Lock Screen */}
                <Stack.Screen
                    name="Lock"
                    component={LockScreen}
                    options={{
                        gestureEnabled: false,
                        animation: 'fade',
                    }}
                />

                {/* Main App - Tab Navigator */}
                <Stack.Screen
                    name="Main"
                    component={TabNavigator}
                    options={{
                        animation: 'fade',
                    }}
                />

                {/* Modal Stack Navigator */}
                <Stack.Screen
                    name="ModalStack"
                    component={StackNavigator}
                    options={{
                        presentation: 'modal',
                        headerShown: false,
                    }}
                />
            </Stack.Navigator>
        </>
    );
};

export default AppNavigator;
