import { unstable_isUnrecognizedActionError as unknownAction } from 'next/navigation';

const FLAG = 'mg-stale';

/**
 * A page left open while the interface of the site was changed (or a new version went out) asks
 * the server for something it no longer knows. It loads itself again, once, with the code that was
 * typed after the # so it doesn't have to be typed twice. Any other failure goes on as it was.
 */
export async function freshPage<T>(ask: () => Promise<T>, code?: string): Promise<T> {
  try {
    const r = await ask();
    mark(false);
    return r;
  } catch (e) {
    if (!unknownAction(e) || marked()) throw e;
    mark(true);
    if (code) history.replaceState(history.state, '', `#${code}`);
    window.location.reload();
    return new Promise<T>(() => {});
  }
}

const marked = () => {
  try {
    return sessionStorage.getItem(FLAG) !== null;
  } catch {
    // nowhere to remember it: better an error than a page that reloads for ever
    return true;
  }
};
const mark = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(FLAG, '1');
    else sessionStorage.removeItem(FLAG);
  } catch {}
};
