import { ClerkProvider } from '@clerk/nextjs';
import { getClerkSettings } from '../lib/clerk-settings.js';
import { ReadingProvider,ClerkReadingProvider } from '../components/reading-provider.jsx';
import '../public/styles.css';
import './auth.css';
import './community.css';
import './reader-additions.css';
import './product-polish.css';
import './site-chrome.css';
import './admin-activity.css';
import './scene-pages.css';

export const metadata = {
  title: 'Left Unsaid — Read between the lines',
  description: 'A quiet place to read classic plays and novels, save passages, and share interpretations.',
  icons: {
    icon: [
      { url: '/favicon.ico', type: 'image/x-icon', sizes: '32x32' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico',
  },
};

export const viewport = { themeColor: '#f4f06a' };

export default function RootLayout({ children }) {
  const { enabled, publishableKey } = getClerkSettings();
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:"try{document.documentElement.dataset.theme=localStorage.getItem('margin-theme')==='dark'?'dark':'light'}catch{}"}}/></head><body>{enabled ? <ClerkProvider
    publishableKey={publishableKey}
    signInUrl="/login"
    signInFallbackRedirectUrl="/"
    signUpFallbackRedirectUrl="/"
    afterSignOutUrl="/"
    appearance={{ variables: { colorPrimary: '#171717', colorBackground: '#ffffff', colorText: '#171717', borderRadius: '4px', fontFamily: 'Arial, Helvetica, sans-serif' } }}
  ><ClerkReadingProvider>{children}</ClerkReadingProvider></ClerkProvider> : <ReadingProvider>{children}</ReadingProvider>}</body></html>;
}
