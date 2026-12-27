import { requireAdminPage } from '@/lib/admin';
import { isLocalUrl } from '@/lib/email/frame';
import { env } from '@/lib/env';
import { mailStatus } from '@/lib/mail';
import { MailboxEditor } from '@/components/studio/MailboxEditor';

export const metadata = { title: 'Email' };

export default async function EmailPage() {
  await requireAdminPage();
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Email</h1>
          <p>Send galleries and quotes to your clients from the Studio.</p>
        </div>
      </div>
      <MailboxEditor status={await mailStatus()} suggested={env.adminEmails[0] ?? ''} sendsLinks={!isLocalUrl(env.siteUrl)} />
    </main>
  );
}
