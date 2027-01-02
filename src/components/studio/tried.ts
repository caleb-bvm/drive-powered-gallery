import { unstable_rethrow } from 'next/navigation';

/** What an action answers, or an error to show in the form when no answer comes, so that what was typed is never lost with the page. */
export const tried = <T,>(call: Promise<T>, error = 'No answer came back, so it may not be saved. Check the connection and try again. If it goes on, copy what you wrote and reload the page.') =>
  call.catch((e: unknown) => {
    unstable_rethrow(e);
    return { ok: false as const, error };
  });
