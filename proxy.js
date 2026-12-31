import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { getAuthorizedParties, getClerkSettings } from './lib/clerk-settings.js';

const handleClerk = clerkMiddleware({
  authorizedParties: getAuthorizedParties(),
});

export default function proxy(request, event) {
  // No keys: keep the public reader available without provisioning a keyless app.
  if (!getClerkSettings().enabled) return NextResponse.next();
  // Clerk authenticates requests; public reading is deliberately not protected.
  // Future comment writes must independently require an authenticated userId.
  return handleClerk(request, event);
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/(.*)',
  ],
};
