/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.(test|spec).(ts|tsx)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  // Gesture Handler's own mock of its native module, for tests that render a gesture detector.
  setupFiles: ['react-native-gesture-handler/jestSetup'],
  // Tamagui 3 ships some ESM as .mjs (e.g. @tamagui/style-grammar), which jest-expo's transform skips.
  transform: { '^.+\\.mjs$': 'babel-jest' },
  // @gymos/ui imports Reanimated and jest has no worklets runtime; its iOS initializer needs one, the web one doesn't.
  moduleNameMapper: {
    '^@gymos/app/features/shell/app-screen$':
      '<rootDir>/../../packages/app/src/features/shell/app-screen/app-screen.tsx',
    '^react-native-reanimated$': 'react-native-reanimated/mock',
    '^react-native-worklets$': 'react-native-worklets/src/mock',
    '^\\./initializers$':
      '<rootDir>/../../node_modules/react-native-reanimated/src/initializers.ts',
  },
  // pnpm nests packages under .pnpm/*/node_modules — allow transforming RN/Expo.
  // standard-navigation: ESM-only dependency of expo-router 58 (jest-expo 58's own list has it).
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm/.+/node_modules/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|solito|tamagui|@tamagui/.*|@testing-library/react-native|standard-navigation))',
  ],
};
