import { redirect } from 'next/navigation';
import { authMethods, getAdmin } from '@/lib/admin';
import { devLogin } from '../actions';
import { SymPhotoCamera } from '@/components/m3/icons';
import { Wrong } from '@/components/studio/form';
import { PasswordForm } from '@/components/studio/PasswordForm';

export const metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  denied: 'That Google account is not allowed into the Studio.',
  state: 'The sign-in link expired. Try again.',
  google: 'Google sign-in failed. Try again.',
};

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await getAdmin()) redirect('/studio');
  const { e } = await searchParams;
  const on = await authMethods();
  return (
    <main className="lo-page" id="main">
      <div className="lo-box">
        <span className="m-shape" aria-hidden="true">
          <SymPhotoCamera fill />
        </span>
        <div>
          <h1 className="t-display-s em">Studio</h1>
          <p className="t-body-l muted">Caleb&apos;s Gallery, private.</p>
        </div>
        {e && ERRORS[e] && <Wrong>{ERRORS[e]}</Wrong>}
        {on.google && (
          <a className="m-btn m m-state" href="/api/auth/google">
            Sign in with Google
          </a>
        )}
        {on.google && on.password && <p className="t-body-m muted">or with the Studio password</p>}
        {on.password && <PasswordForm autoFocus={!on.google} second={on.google} />}
        {on.dev && (
          <form action={devLogin}>
            <p className="t-body-m muted">Development mode: no Google client or password is configured yet.</p>
            <button className="m-btn m m-state" type="submit">
              Enter the Studio
            </button>
          </form>
        )}
        {!on.google && !on.password && !on.dev && <Wrong>Sign-in is not configured. Set ADMIN_PASSWORD, or GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, in the file of the server.</Wrong>}
      </div>
    </main>
  );
}
