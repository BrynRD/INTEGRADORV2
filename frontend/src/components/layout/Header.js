'use client';

// =============================================================================
// COMPONENT: Header
// PURPOSE: Top bar showing page title and current user info.
//
// WHAT IT DOES:
//   - Shows the current page title (passed as a prop)
//   - Shows the logged-in user's name and role (from localStorage)
//   - Shows a logout button that clears localStorage and redirects to login
// =============================================================================

import { useEffect, useState } from 'react';
import { useRouter }           from 'next/navigation';
import { getStoredUser, logout } from '@/services/api';

export default function Header({ title }) {
  const router = useRouter();

  // Read user from localStorage after mount (localStorage is not available during SSR)
  const [user, setUser] = useState(null);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  function handleLogout() {
    logout();
    // Redirect to the login page after clearing credentials
    router.push('/login');
  }

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6">

      {/* Page title */}
      <h1 className="text-lg font-semibold text-slate-800">{title}</h1>

      {/* Right side: user info + logout */}
      <div className="flex items-center gap-4">

        {/* User info — only shown when logged in */}
        {user ? (
          <>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-700">{user.fullName}</p>
              <p className="text-xs text-slate-400 capitalize">{user.role}</p>
            </div>
            {/* Avatar circle with first letter of name */}
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
              <span className="text-white text-sm font-medium">
                {user.fullName?.[0]?.toUpperCase() ?? 'U'}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-500 hover:text-red-600 transition-colors"
              title="Log out"
            >
              Log out
            </button>
          </>
        ) : (
          // Not logged in — show login link
          <a
            href="/login"
            className="text-sm text-blue-600 hover:underline font-medium"
          >
            Log in
          </a>
        )}
      </div>
    </header>
  );
}
