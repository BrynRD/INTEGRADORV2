// =============================================================================
// FILE: src/app/layout.js
// PURPOSE: The ROOT LAYOUT — wraps every page in the application.
//
// In Next.js App Router, layout.js is the outermost wrapper.
// It renders ONCE and stays mounted as you navigate between pages —
// unlike page.js files which re-render on each navigation.
//
// WHAT WE PUT HERE:
//   - HTML boilerplate (<html>, <body>)
//   - Global CSS
//   - Fonts
//   - Metadata (browser tab title, description for SEO)
//
// WHAT WE DON'T PUT HERE:
//   - Per-page content (that goes in each page.js)
//   - Auth guards (handled per-page or in middleware)
// =============================================================================

import './globals.css';

export const metadata = {
  title:       'ImprimePe — Production Dashboard',
  description: 'Production management system for ImprimePe printing company'
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        {children}
      </body>
    </html>
  );
}
