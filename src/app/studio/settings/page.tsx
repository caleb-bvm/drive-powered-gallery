import { requireAdminPage } from '@/lib/admin';
import { isLocalUrl } from '@/lib/email/frame';
import { env } from '@/lib/env';
import { mailStatus } from '@/lib/mail';
import { fileSettings, settings } from '@/lib/settings';
import { Page } from '@/components/m3/Page';
import { SettingsEditor } from '@/components/studio/SettingsEditor';

export const metadata = { title: 'Settings' };

/** The account of the Drive key. It is an address to share the folder with, not a secret. */
function keyAccount(saved: string | null) {
  try {
    const raw = saved ?? env.serviceAccountJson;
    return String((JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')) as { client_email?: string }).client_email ?? '');
  } catch {
    return '';
  }
}

export default async function SettingsPage() {
  const me = await requireAdminPage();
  const [s, mail] = await Promise.all([settings(), mailStatus()]);
  const file = fileSettings();
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Settings</h1>
          <p className="t-body-l">What the site runs on. Each change is tried first, and counts as soon as it is saved.</p>
        </div>
      </header>
      <SettingsEditor
        now={{
          method: me.method,
          lost: s.lost,
          url: s.siteUrl,
          local: isLocalUrl(s.siteUrl),
          emails: s.adminEmails.join(', '),
          clientId: s.googleClientId,
          google: !!(s.googleClientId && s.googleClientSecret),
          password: !!s.password,
          folder: s.driveFolderId,
          account: keyAccount(s.driveKey),
          mail: mail.address,
          here: { address: s.from.address === 'studio', google: s.from.google === 'studio' || s.from.admins === 'studio', drive: s.from.driveFolder === 'studio' || s.from.driveKey === 'studio' },
          file: { address: !!file.from.address, google: !!(file.from.google && file.from.admins), drive: file.driveMode === 'google' && !!file.from.driveFolder && !!file.from.driveKey },
        }}
      />
    </Page>
  );
}
