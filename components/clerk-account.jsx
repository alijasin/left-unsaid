'use client';

import { useAuth } from '@clerk/nextjs';

import ReaderLibrary from './reader-library.jsx';

export default function ClerkAccount() {
  const { isLoaded, userId } = useAuth();
  return <ReaderLibrary key={isLoaded ? userId || 'guest' : 'loading'} ready={isLoaded} userId={userId}/>;
}
