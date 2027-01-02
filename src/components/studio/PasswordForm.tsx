'use client';

import { useActionState } from 'react';
import { passwordLogin } from '@/app/studio/actions';
import { Field, Fields, Wrong } from './form';

export function PasswordForm({ autoFocus = true, second }: { autoFocus?: boolean; /** there is another way to enter above it */ second?: boolean }) {
  const [state, action, pending] = useActionState(passwordLogin, undefined);
  return (
    <form action={action}>
      <Fields>
        <Field id="pw" label="Password">
          <input id="pw" name="password" type="password" autoComplete="current-password" required autoFocus={autoFocus} />
        </Field>
      </Fields>
      <Wrong>{state?.error}</Wrong>
      <button className={`m-btn m m-state${second ? ' tonal' : ''}`} type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
