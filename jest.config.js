module.exports = {
  preset: 'react-native',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-.*|@react-native-community|@shopify|victory-native|react-redux|@reduxjs|immer|redux|redux-persist|reselect)/)',
  ],
};
