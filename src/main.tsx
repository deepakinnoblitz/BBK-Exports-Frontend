import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Outlet, RouterProvider, createBrowserRouter } from 'react-router';

import App from './app';
import { routesSection } from './routes/sections';
import { ErrorBoundary } from './routes/components';

// ----------------------------------------------------------------------

// Polyfill Intl.DisplayNames for older tablet/mobile browsers (e.g. Safari < 14.5)
if (typeof Intl !== 'undefined' && typeof (Intl as any).DisplayNames !== 'function') {
  (Intl as any).DisplayNames = class DisplayNamesFallback {
    private locales: string | string[];

    private options: Record<string, any>;

    constructor(locales: string | string[] = 'en', options: Record<string, any> = {}) {
      this.locales = locales;
      this.options = options;
    }

    of(code: string): string {
      return code;
    }

    resolvedOptions() {
      return {
        locale: Array.isArray(this.locales) ? this.locales[0] || 'en' : this.locales,
        style: this.options.style || 'long',
        type: this.options.type || 'region',
        fallback: this.options.fallback || 'code',
      };
    }

    static supportedLocalesOf(locales: string | string[]) {
      return Array.isArray(locales) ? locales : [locales];
    }
  };
}

const router = createBrowserRouter([
  {
    Component: () => (
      <App>
        <Outlet />
      </App>
    ),
    errorElement: <ErrorBoundary />,
    children: routesSection,
  },
], {
  basename: '/',
});

// ----------------------------------------------------------------------

window.addEventListener('beforeunload', (e) => {
  // 1. Check if we are on the sign-in page.
  if (window.location.pathname.includes('/sign-in')) {
    return undefined;
  }

  // 2. Check user presence status from localStorage
  const status = localStorage.getItem('user_presence_status');
  if (status !== 'Available') {
    return undefined;
  }

  // 3. Standard prompt setup. 
  // Custom message is ignored by modern browsers but 'returnValue' is required.
  const confirmationMessage = '\\o/';
  if (e) {
    e.preventDefault();
    e.returnValue = confirmationMessage;
  }
  return confirmationMessage;
});

// ----------------------------------------------------------------------

const root = createRoot(document.getElementById('root')!);

root.render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
