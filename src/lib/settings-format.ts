/*
 * What is typed in Studio > Settings, put in the shape the site needs, or
 * refused with the reason. Nothing here reads the database or the network.
 */

export class SettingError extends Error {}

/** The address of the site, as https://name.com. `here` is the address the Studio is open at now. */
export function cleanAddress(raw: string, here = ''): string {
  const text = raw.trim();
  if (!text) throw new SettingError('Write the address of the site.');
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new SettingError('That is not an address. It looks like https://name.com.');
  }
  if (u.username || u.password || u.search || u.hash || u.pathname !== '/') throw new SettingError('Only the address, without anything after the name: https://name.com.');
  // without https sign-in and galleries don't work, except on the computer the site runs on
  if (u.protocol !== 'https:' && u.origin !== here) throw new SettingError('The address has to start with https://.');
  if (u.protocol === 'http:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) throw new SettingError('The address has to start with https://.');
  return u.origin;
}

/** The ID of a Drive folder, from its link or as it is. */
export function folderIdFrom(raw: string): string {
  const text = raw.trim();
  if (!text) throw new SettingError('Paste the link of the folder.');
  const id = /\/folders\/([\w-]+)/.exec(text)?.[1] ?? /[?&]id=([\w-]+)/.exec(text)?.[1] ?? text;
  if (!/^[\w-]{10,100}$/.test(id)) throw new SettingError('That is not the link of a Drive folder. Open the folder in Drive and copy the address of the page.');
  return id;
}

/** The key of a service account, as Google downloads it. Only its useful parts are kept. */
export function cleanDriveKey(raw: string): { json: string; email: string } {
  let k: Record<string, unknown> | null = null;
  try {
    k = JSON.parse(raw) as Record<string, unknown> | null;
  } catch {
    // told below
  }
  const email = String(k?.client_email ?? '');
  const key = String(k?.private_key ?? '');
  if (k?.type !== 'service_account' || !email.includes('@') || !key.includes('PRIVATE KEY')) {
    throw new SettingError('That is not the key of a service account. It is the .json file Google downloads in Keys > Add key.');
  }
  return { json: JSON.stringify({ type: k.type, project_id: k.project_id, private_key_id: k.private_key_id, client_email: email, private_key: key }), email };
}

export function cleanEmails(raw: string): string[] {
  const list = [...new Set(raw.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  const bad = list.find((e) => !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(e));
  if (bad) throw new SettingError(`“${bad}” is not an email address.`);
  if (!list.length) throw new SettingError('Write at least one Google account.');
  return list;
}

export function cleanClientId(raw: string): string {
  const id = raw.trim();
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) throw new SettingError('That is not a client ID. It ends in .apps.googleusercontent.com.');
  return id;
}

export const PASSWORD_MIN = 10;

export function cleanMailServer(host: string, port: number | null): { host: string; port: number } {
  const h = host.trim().toLowerCase();
  if (!/^[a-z\d]([a-z\d.-]*[a-z\d])?$/.test(h)) throw new SettingError('Write the outgoing server of your mail, like smtp.name.com.');
  if (!port || !Number.isInteger(port) || port > 65535) throw new SettingError('Write the port of the server, usually 465 or 587.');
  return { host: h, port };
}
