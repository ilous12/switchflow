import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts'],
      // 판정 규칙은 SPEC §9에 따라 분기 100%를 유지한다.
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
