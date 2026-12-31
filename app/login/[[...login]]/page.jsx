import { Suspense } from 'react';
import { SignIn } from '@clerk/nextjs';
import { getClerkSettings } from '../../../lib/clerk-settings.js';
import SiteHeader from '../../../components/site-header.jsx';
import SiteFooter from '../../../components/site-footer.jsx';

export const metadata = { title: 'Sign in — Left Unsaid', robots: { index: false, follow: true } };
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function LoginPage() {
  const { enabled } = getClerkSettings();
  return <>
    <SiteHeader className="login-header" navLabel="Sign-in navigation"><a className="back-to-reader" href="/">← Back to the library</a></SiteHeader>
    <main className="login-layout">
      <section className="login-intro"><span className="eyebrow">YOUR PLACE IN THE MARGINS</span><h1>A familiar face.<br />A new <em>perspective.</em></h1><p>Bring your own account.<br />Your sign-in and account are managed by Clerk.</p><span className="login-footnote">The play is always open. No account needed to read.</span></section>
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-card-heading"><span className="eyebrow">WELCOME TO LEFT UNSAID</span><h2 id="login-title">Take your place.</h2><p>Sign in with an account you already use.</p></div>
        {enabled ? <Suspense fallback={<p role="status">Loading secure sign-in…</p>}>
          <SignIn routing="path" path="/login" fallbackRedirectUrl="/" appearance={{ elements: { rootBox: 'clerk-signin-root', cardBox: 'clerk-signin-box', card: 'clerk-signin-card' } }} />
        </Suspense> : <p className="login-message" role="status">Sign-in is coming soon. You can keep exploring the complete play in the meantime.</p>}
        <p className="login-privacy">Clerk handles your account, sign-in, and sessions. Left Unsaid does not store passwords or maintain a separate account database.</p>
        <a className="continue-without" href="/">Continue reading without signing in →</a>
      </section>
    </main>
    <SiteFooter description="The complete text is always open."/>
  </>;
}
