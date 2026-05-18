// =============================================================================
// FILE: jest.config.js
// PURPOSE: Jest test runner configuration.
//
// WHY JEST?
//   Jest is the most popular JavaScript testing framework. It includes:
//   - Test runner (finds and runs test files)
//   - Assertion library (expect, toBe, toEqual, etc.)
//   - Mocking system (jest.mock, jest.fn, jest.spyOn)
//   - Coverage reporter (shows which code is tested)
//   All in one package, no extra setup needed.
//
// TEST TYPES IN THIS PROJECT:
//   unit/        → Test individual functions in isolation (no DB, no HTTP)
//   integration/ → Test API endpoints end-to-end (HTTP via supertest, mocked services)
// =============================================================================

module.exports = {
  // Run tests in Node.js environment (not browser/jsdom)
  testEnvironment: 'node',

  // Where to find test files
  testMatch: ['**/__tests__/**/*.test.js'],

  // Run this file BEFORE any test module is loaded.
  // We use it to set required environment variables BEFORE env.js validates them.
  setupFiles: ['./__tests__/setup/env.setup.js'],

  // Show each test name and result (not just a summary)
  verbose: true,

  // How long a single test can run before failing (10 seconds)
  testTimeout: 10_000,

  // Coverage configuration (run with: npm test -- --coverage)
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    'src/services/**/*.js',
    'src/middleware/**/*.js',
    'src/utils/**/*.js',
    '!src/docs/**',            // Exclude swagger spec
    '!src/utils/logger.js'     // Exclude logger (hard to meaningfully test)
  ],

  // Show coverage thresholds — tests fail if coverage drops below these
  coverageThreshold: {
    global: {
      lines:     60,
      functions: 60,
      branches:  50
    }
  }
};
