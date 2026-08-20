/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'backend',
      testEnvironment: 'node',
      preset: 'ts-jest',
      testMatch: ['<rootDir>/src/**/*.test.ts'],
    },
    {
      displayName: 'frontend',
      testEnvironment: 'jsdom',
      preset: 'ts-jest',
      testMatch: ['<rootDir>/frontend/**/*.test.tsx'],
    },
  ],
  collectCoverageFrom: ['src/**/*.ts', 'frontend/**/*.tsx', '!**/*.test.{ts,tsx}'],
};
