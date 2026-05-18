'use client';

// =============================================================================
// PAGE: Login ('/login')
// PURPOSE: JWT authentication form.
//
// FLOW:
//   1. User enters email + password
//   2. POST /api/auth/login
//   3. On success → token + user saved to localStorage → redirect to dashboard
//   4. On failure → show error message inline
//
// WHY NO REDIRECT PROTECTION HERE?
//   This is the public page. If the user is already logged in,
//   they can still see it — we don't force a redirect.
//   Protected pages (like the "advance stage" action) check the token themselves.
// =============================================================================

import { useState }    from 'react';
import { useRouter }   from 'next/navigation';
import { login }       from '@/services/api';

export default function LoginPage() {
  const router = useRouter();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState(null);
  const [loading,  setLoading]  = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();  // Prevent the default browser form submission
    setError(null);
    setLoading(true);

    try {
      // api.js login() calls POST /auth/login, saves token+user to localStorage
      await login(email, password);
      // Redirect to the dashboard on success
      router.push('/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    // Full-page centered layout — no sidebar for the login page
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo + title */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-blue-600 rounded-xl mx-auto mb-4 flex items-center justify-center">
            <span className="text-white text-lg font-bold">IP</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">ImprimePe</h1>
          <p className="text-slate-500 text-sm mt-1">Production Management System</p>
        </div>

        {/* Login card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8">
          <h2 className="text-lg font-semibold text-slate-800 mb-6">Sign in</h2>

          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Email field */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@imprimepe.pe"
                required
                className="
                  w-full px-3 py-2.5 rounded-lg border border-slate-200
                  text-sm text-slate-800 placeholder-slate-400
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition
                "
              />
            </div>

            {/* Password field */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="
                  w-full px-3 py-2.5 rounded-lg border border-slate-200
                  text-sm text-slate-800 placeholder-slate-400
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition
                "
              />
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading}
              className="
                w-full py-2.5 px-4 rounded-lg
                bg-blue-600 hover:bg-blue-700
                text-white text-sm font-medium
                transition-colors
                disabled:opacity-60 disabled:cursor-not-allowed
                flex items-center justify-center gap-2
              "
            >
              {loading ? (
                <>
                  {/* Inline spinner */}
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          {/* Test credentials hint */}
          <div className="mt-6 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500 font-medium mb-1">Test credentials:</p>
            <p className="text-xs text-slate-500 font-mono">admin@imprimepe.pe</p>
            <p className="text-xs text-slate-500 font-mono">Admin123!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
