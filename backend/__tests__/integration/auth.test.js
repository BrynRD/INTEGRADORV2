// =============================================================================
// FILE: __tests__/integration/auth.test.js
// PURPOSE: Integration tests for POST /api/auth/login
//
// WHAT ARE INTEGRATION TESTS?
//   Integration tests test the full HTTP stack — they make real HTTP requests
//   to the Express app and check the response. This validates:
//     - The route is registered correctly
//     - The validation middleware works (Joi schema)
//     - The controller calls the service correctly
//     - The response has the right shape and status code
//
// WHAT IS MOCKED?
//   Only the auth service — we don't need a real database.
//   The HTTP layer (routes, middleware, controllers) runs for real.
//
// WHAT IS NOT MOCKED?
//   - Express routing
//   - Joi validation (runs for real)
//   - Rate limiting
//   - Error handling middleware
// =============================================================================

const request = require('supertest');

// Mock the service BEFORE importing the app
// jest.mock() is hoisted to the top of the file by Babel/Jest,
// so it runs before any require() call — this is what allows us to intercept
// the service import inside the controller.
jest.mock('../../src/services/auth.service');

const authService = require('../../src/services/auth.service');
const app         = require('../../src/app');

// A valid JWT response to return on successful login
const MOCK_AUTH_RESPONSE = {
  token:     'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.signature',
  expiresIn: '8h',
  user: {
    id:       1,
    email:    'admin@imprimepe.pe',
    fullName: 'Admin User',
    role:     'admin'
  }
};

// =============================================================================
// POST /api/auth/login
// =============================================================================
describe('POST /api/auth/login', () => {

  // Clear mock call history between tests
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // SUCCESS CASES
  // -------------------------------------------------------------------------
  describe('Success', () => {

    it('returns 200 with a token on valid credentials', async () => {
      // Arrange: service will return a valid auth response
      authService.login.mockResolvedValue(MOCK_AUTH_RESPONSE);

      // Act: make a real HTTP POST request to the app
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@imprimepe.pe', password: 'Admin123!' });

      // Assert: correct status and response shape
      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        token:     expect.any(String),
        expiresIn: expect.any(String),
        user: {
          id:       expect.any(Number),
          email:    expect.any(String),
          fullName: expect.any(String),
          role:     expect.any(String)
        }
      });

      // The service must have been called with normalized email (lowercase)
      expect(authService.login).toHaveBeenCalledWith(
        'admin@imprimepe.pe',
        'Admin123!'
      );
    });

    it('normalizes email to lowercase before calling the service', async () => {
      authService.login.mockResolvedValue(MOCK_AUTH_RESPONSE);

      await request(app)
        .post('/api/auth/login')
        .send({ email: 'ADMIN@IMPRIMEPE.PE', password: 'Admin123!' });

      // Joi schema lowercases email — so the service gets lowercase
      expect(authService.login).toHaveBeenCalledWith(
        'admin@imprimepe.pe',
        expect.any(String)
      );
    });
  });


  // -------------------------------------------------------------------------
  // VALIDATION ERRORS (Joi)
  // These errors are caught BEFORE the service is called
  // -------------------------------------------------------------------------
  describe('Input validation (400 errors)', () => {

    it('returns 400 when email is missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ password: 'Admin123!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(true);
      expect(response.body.details).toEqual(
        expect.arrayContaining([expect.stringContaining('email')])
      );

      // Service should NOT be called — validation stopped it
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('returns 400 when password is missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@imprimepe.pe' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(true);
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('returns 400 when email format is invalid', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'Admin123!' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(true);
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('returns 400 when password is shorter than 6 characters', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@imprimepe.pe', password: '123' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(true);
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('returns 400 when body is empty', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(true);
      expect(response.body.details).toBeDefined();
    });
  });


  // -------------------------------------------------------------------------
  // AUTHENTICATION ERRORS (service-level)
  // -------------------------------------------------------------------------
  describe('Authentication errors', () => {

    it('returns 401 when credentials are invalid', async () => {
      // Service throws an AppError(401) for wrong credentials
      const { default: AppError } = await import('../../src/utils/AppError.js').catch(
        () => ({ default: require('../../src/utils/AppError') })
      );
      authService.login.mockRejectedValue(
        new (require('../../src/utils/AppError'))('Invalid email or password', 401)
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@imprimepe.pe', password: 'wrongpassword' });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe(true);
      expect(response.body.message).toBe('Invalid email or password');
    });

    it('returns 403 when account is disabled', async () => {
      authService.login.mockRejectedValue(
        new (require('../../src/utils/AppError'))(
          'Your account is disabled. Contact an administrator.',
          403
        )
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'disabled@imprimepe.pe', password: 'Admin123!' });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe(true);
    });
  });


  // -------------------------------------------------------------------------
  // EDGE CASES
  // -------------------------------------------------------------------------
  describe('Edge cases', () => {

    it('returns 404 for GET /api/auth/login (wrong method)', async () => {
      const response = await request(app).get('/api/auth/login');

      // Express returns 404 for unregistered routes
      expect(response.status).toBe(404);
    });

    it('returns 500 when an unexpected service error occurs', async () => {
      // An unexpected crash (not an AppError)
      authService.login.mockRejectedValue(new Error('Database connection lost'));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@imprimepe.pe', password: 'Admin123!' });

      expect(response.status).toBe(500);
      expect(response.body.error).toBe(true);
    });
  });
});
