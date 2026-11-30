import { defineConfig } from 'vitest/config';

// The understanding evaluation (npm run eval). Kept apart from the unit tests: it measures, it does not gate.
export default defineConfig({ test: { include: ['eval/**/*.eval.test.ts'], environment: 'node' } });
