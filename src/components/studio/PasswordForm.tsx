'use client';

import { useActionState } from 'react';
import { passwordLogin } from '@/app/studio/actions';
import { Field, Wrong } from './form';

export function PasswordForm({ autoFocus = true }: { autoFocus?: boolean }) {
  const [state, action, pending] = useActionState(passwordLogin, undefined);
  return (
    <form action={action}>
      <div className="fields">
        <Field id="pw" label="Password">
        <input id="pw" name="password" type="password" autoComplete="current-password" required autoFocus={autoFocus} />
        </Field>
      </div>
      <Wrong>{state?.error}</Wrong>
      <button className="pill solid" type="submit" disabled={pending}>
        Sign in
      </button>
    </form>
  );
}
