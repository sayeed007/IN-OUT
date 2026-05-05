/* eslint-env jest */

require('react-native-gesture-handler/jestSetup');

jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');

  Reanimated.default.call = () => {};

  return Reanimated;
});

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('redux-persist', () => ({
  persistReducer: jest.fn((_config, reducer) => reducer),
  persistStore: jest.fn(() => ({
    flush: jest.fn(() => Promise.resolve()),
    pause: jest.fn(),
    persist: jest.fn(),
    purge: jest.fn(() => Promise.resolve()),
    subscribe: jest.fn(() => jest.fn()),
  })),
  FLUSH: 'persist/FLUSH',
  REHYDRATE: 'persist/REHYDRATE',
  PAUSE: 'persist/PAUSE',
  PERSIST: 'persist/PERSIST',
  PURGE: 'persist/PURGE',
  REGISTER: 'persist/REGISTER',
}));

jest.mock('redux-persist/integration/react', () => ({
  PersistGate: ({ children }) => children,
}));

jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-vector-icons/FontAwesome', () => 'Icon');
jest.mock('react-native-vector-icons/Feather', () => 'Icon');

jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas',
  Circle: 'Circle',
  Group: 'Group',
  Path: 'Path',
  useFont: jest.fn(() => null),
  Skia: {
    Path: {
      Make: () => ({
        addCircle: jest.fn(),
      }),
    },
  },
}));

jest.mock('victory-native', () => {
  const React = require('react');

  return {
    CartesianChart: ({ children }) => {
      if (typeof children === 'function') {
        return React.createElement(
          React.Fragment,
          null,
          children({ points: { income: [], expense: [] } })
        );
      }

      return null;
    },
    Line: 'Line',
    useChartPressState: jest.fn(() => ({
      state: {
        x: { position: 0, value: { value: 0 } },
        y: {
          income: { position: 0, value: { value: 0 } },
          expense: { position: 0, value: { value: 0 } },
        },
      },
      isActive: false,
    })),
  };
});

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    getCurrentUser: jest.fn(),
    getTokens: jest.fn(),
  },
  statusCodes: {},
}));

jest.mock('react-native-fs', () => ({
  DocumentDirectoryPath: '/tmp',
  DownloadDirectoryPath: '/downloads',
  writeFile: jest.fn(),
  readFile: jest.fn(),
  unlink: jest.fn(),
  exists: jest.fn(),
  mkdir: jest.fn(),
}));

jest.mock('react-native-share', () => ({
  open: jest.fn(),
}));

const mockKeychainStore = {};
jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  getGenericPassword: jest.fn(({ service } = {}) => {
    const key = service || 'default';
    return mockKeychainStore[key]
      ? Promise.resolve({ username: 'inout-local-secret', password: mockKeychainStore[key] })
      : Promise.resolve(false);
  }),
  setGenericPassword: jest.fn((_username, password, { service } = {}) => {
    mockKeychainStore[service || 'default'] = password;
    return Promise.resolve(true);
  }),
  resetGenericPassword: jest.fn(({ service } = {}) => {
    delete mockKeychainStore[service || 'default'];
    return Promise.resolve(true);
  }),
}));

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  types: {
    csv: 'text/csv',
    json: 'application/json',
    plainText: 'text/plain',
  },
}));

jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-uuid'),
}));
