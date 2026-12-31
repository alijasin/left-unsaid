import { getClerkSettings } from '../lib/clerk-settings.js';
import ClerkAccount from './clerk-account.jsx';
import ReaderLibrary from './reader-library.jsx';

export default function AccountMenu() {
  if (!getClerkSettings().enabled) return <ReaderLibrary authEnabled={false}/>;
  return <ClerkAccount />;
}
