'use client';

// =============================================================================
// COMPONENT: Sidebar
// PURPOSE: The left navigation panel — present on every page.
//
// 'use client' is required because:
//   - usePathname() reads the current URL (only available in the browser)
//   - Navigation highlighting depends on runtime state
//
// NAVIGATION ITEMS:
//   Each item has a path, label, and icon (inline SVG).
//   The active item is highlighted using usePathname().
// =============================================================================

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Navigation items — add new pages here
const NAV_ITEMS = [
  {
    path:  '/',
    label: 'Dashboard',
    icon:  (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    )
  },
  {
    path:  '/orders',
    label: 'Orders',
    icon:  (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    )
  },
  {
    path:  '/orders/new',
    label: 'New Order',
    icon:  (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
      </svg>
    ),
    accent: true   // renders with a blue pill style instead of the default slate
  },
  {
    path:  '/production',
    label: 'Production',
    icon:  (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    )
  },
  {
    path:  '/analytics',
    label: 'Analytics',
    icon:  (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    )
  }
];

export default function Sidebar() {
  // usePathname returns the current URL path (e.g. '/orders' or '/orders/5')
  const pathname = usePathname();

  // An item is "active" if the current path starts with its path.
  // Special case for '/' — only exact match (otherwise every path would match).
  function isActive(itemPath) {
    if (itemPath === '/') return pathname === '/';
    return pathname.startsWith(itemPath);
  }

  return (
    <aside className="fixed inset-y-0 left-0 w-64 bg-slate-900 flex flex-col z-10">

      {/* Brand header */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-700">
        {/* Logo mark */}
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <span className="text-white text-sm font-bold">IP</span>
        </div>
        <div>
          <p className="text-white text-sm font-semibold leading-tight">ImprimePe</p>
          <p className="text-slate-400 text-xs">Production System</p>
        </div>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.path);

          // "New Order" uses a blue accent style to stand out as a primary action
          if (item.accent) {
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg
                  text-sm font-semibold transition-colors
                  ${active
                    ? 'bg-blue-600 text-white'
                    : 'bg-blue-600/10 text-blue-400 hover:bg-blue-600 hover:text-white'
                  }
                `}
              >
                <span className="w-5 h-5 flex-shrink-0">{item.icon}</span>
                {item.label}
              </Link>
            );
          }

          return (
            <Link
              key={item.path}
              href={item.path}
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-lg
                text-sm font-medium transition-colors
                ${active
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }
              `}
            >
              <span className="w-5 h-5 flex-shrink-0">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer — version info */}
      <div className="px-6 py-4 border-t border-slate-700">
        <p className="text-xs text-slate-500">ImprimePe v1.0.0</p>
        <p className="text-xs text-slate-600 mt-0.5">Curso Integrador 2</p>
      </div>
    </aside>
  );
}
