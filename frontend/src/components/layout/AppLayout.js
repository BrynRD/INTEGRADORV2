// =============================================================================
// COMPONENT: AppLayout
// PURPOSE: The shell wrapper for every page — sidebar + header + content area.
//
// LAYOUT STRUCTURE:
//
//   ┌──────────┬──────────────────────────────────┐
//   │          │           Header                 │
//   │ Sidebar  ├──────────────────────────────────┤
//   │  (fixed) │                                  │
//   │          │         Page Content             │
//   │          │          (children)              │
//   └──────────┴──────────────────────────────────┘
//
// HOW FIXED SIDEBAR WORKS IN TAILWIND:
//   - Sidebar: `fixed inset-y-0 left-0 w-64` — stays in place while page scrolls
//   - Main area: `ml-64` — offset to the right by exactly the sidebar width
//
// USAGE:
//   <AppLayout title="Orders">
//     <OrdersTable />
//   </AppLayout>
// =============================================================================

import Sidebar from './Sidebar';
import Header  from './Header';

export default function AppLayout({ title, children }) {
  return (
    <div className="min-h-screen bg-slate-50">

      {/* Fixed sidebar — always visible */}
      <Sidebar />

      {/* Main area — offset to the right to avoid the sidebar */}
      <div className="ml-64 flex flex-col min-h-screen">

        {/* Sticky top header */}
        <Header title={title} />

        {/* Page content */}
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
