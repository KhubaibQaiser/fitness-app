declare namespace NodeJS {
  type ProcessEnv = {
    EXPO_PUBLIC_API_URL?: string;
    // Expo's own types add this, but they come from the untracked `expo-env.d.ts`, which CI does not have.
    NODE_ENV?: string;
  };
}

declare const process: {
  env: NodeJS.ProcessEnv;
};
