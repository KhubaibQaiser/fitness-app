import { config } from 'zod/v4/core';

export const validateWithoutEval = () => config({ jitless: true });
