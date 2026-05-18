// =============================================================================
// FILE: __tests__/unit/AppError.test.js
// PURPOSE: Unit tests for the AppError utility class.
//
// WHY TEST THIS?
//   AppError is used everywhere in the codebase. If it doesn't work correctly,
//   error responses across ALL endpoints will be wrong.
//   It's simple to test and gives us confidence in the foundation.
// =============================================================================

const AppError = require('../../src/utils/AppError');

describe('AppError', () => {

  it('should extend the native Error class', () => {
    const err = new AppError('Something failed', 400);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
  });

  it('should set message correctly', () => {
    const err = new AppError('Client not found', 404);
    expect(err.message).toBe('Client not found');
  });

  it('should set statusCode correctly', () => {
    const err = new AppError('Unauthorized', 401);
    expect(err.statusCode).toBe(401);
  });

  it('should set isOperational = true', () => {
    // isOperational = true means "we expected this error"
    // The global error handler uses this flag to send clean responses
    const err = new AppError('Validation failed', 400);
    expect(err.isOperational).toBe(true);
  });

  it('should set details to null when not provided', () => {
    const err = new AppError('Not found', 404);
    expect(err.details).toBeNull();
  });

  it('should store details when provided', () => {
    const details = ['"clientId" is required', '"printType" is required'];
    const err = new AppError('Validation failed', 400, details);
    expect(err.details).toEqual(details);
  });

  it('should capture a stack trace', () => {
    const err = new AppError('Something went wrong', 500);
    expect(err.stack).toBeDefined();
    expect(err.stack).toContain('AppError');
  });

  it('should work for all common HTTP status codes', () => {
    const cases = [400, 401, 403, 404, 409, 422, 500];
    cases.forEach((code) => {
      const err = new AppError(`Error ${code}`, code);
      expect(err.statusCode).toBe(code);
    });
  });
});
