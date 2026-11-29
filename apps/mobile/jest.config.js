/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.(test|spec).(ts|tsx)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  // Tamagui 3 ships some ESM as .mjs (e.g. @tamagui/style-grammar), which jest-expo's transform skips.
  transform: { '^.+\\.mjs$': 'babel-jest' },
  // @gymos/ui's native motion primitives import Reanimated; jest has no worklets runtime.
  moduleNameMapper: {
    '^react-native-reanimated$': 'react-native-reanimated/mock',
    '^react-native-worklets$': 'react-native-worklets/src/mock',
    // The mock runs Reanimated's start-up code; its iOS initializer needs a native runtime, the web one doesn't.
    '^\\./initializers$':
      '<rootDir>/../../node_modules/react-native-reanimated/src/initializers.ts',
  },
  // pnpm nests packages under .pnpm/*/node_modules — allow transforming RN/Expo.
  // standard-navigation: ESM-only dependency of expo-router 58 (jest-expo 58's own list has it).
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm/.+/node_modules/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|solito|tamagui|@tamagui/.*|@testing-library/react-native|standard-navigation))',
  ],
};
