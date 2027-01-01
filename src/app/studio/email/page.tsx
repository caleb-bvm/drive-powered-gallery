import { requireAdminPage } from '@/lib/admin';
import { isLocalUrl } from '@/lib/email/frame';
import { settings } from '@/lib/settings';
import { mailStatus } from '@/lib/mail';
import { Page } from '@/components/m3/Page';
import { MailboxEditor } from '@/components/studio/MailboxEditor';

export const metadata = { title: 'Email' };

export default async function EmailPage() {
  await requireAdminPage();
  const s = await settings();
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Email</h1>
          <p className="t-body-l">Send galleries and quotes to your clients from the Studio.</p>
        </div>
      </header>
      <MailboxEditor status={await mailStatus()} suggested={s.adminEmails[0] ?? ''} sendsLinks={!isLocalUrl(s.siteUrl)} />
    </Page>
  );
}
