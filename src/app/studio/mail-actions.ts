'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { connectMailbox, disconnectMailbox, MailError, mailStatus, sendMail } from '@/lib/mail';
import type { MailRef } from '@/lib/mail-types';
import { asPage, buildMail, deliver } from '@/lib/outbox';

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => {
  if (e instanceof MailError) return { ok: false, error: e.message };
  console.error('[studio]', e);
  return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' };
};

/** The password goes in and never comes back: no action or page returns it. */
export async function connectMail(address: string, password: string, server: { host: string; port: number | null } | null): Promise<Result<{ address: string }>> {
  try {
    await requireAdmin();
    await connectMailbox(address, password, server);
    revalidatePath('/studio', 'layout');
    return { ok: true, address: (await mailStatus()).address };
  } catch (e) {
    return fail(e);
  }
}

export async function disconnectMail(): Promise<Result> {
  try {
    await requireAdmin();
    await disconnectMailbox();
    revalidatePath('/studio', 'layout');
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function previewMail(ref: MailRef): Promise<Result<{ subject: string; page: string; to: string; from: string; blocked: string; files: { name: string; kb: number }[] }>> {
  try {
    await requireAdmin();
    const [m, s] = await Promise.all([buildMail(ref), mailStatus()]);
    return { ok: true, subject: m.subject, page: asPage(m), to: m.to, from: s.address, blocked: m.blocked, files: m.files.map((f) => ({ name: f.filename, kb: Math.ceil(f.content.length / 1024) })) };
  } catch (e) {
    return fail(e);
  }
}

/** The same message, to his own mailbox. */
export async function testMail(ref: MailRef): Promise<Result<{ to: string }>> {
  try {
    await requireAdmin();
    const { address } = await mailStatus();
    if (!address) throw new MailError('Connect your mailbox first, in Email.');
    const m = await buildMail(ref);
    await sendMail({ ...m, to: address, subject: `[Test] ${m.subject}` });
    return { ok: true, to: address };
  } catch (e) {
    return fail(e);
  }
}

export async function sendToClient(ref: Exclude<MailRef, { kind: 'sample' }>, to: string): Promise<Result<{ to: string }>> {
  try {
    await requireAdmin();
    const sent = await deliver(ref, to);
    revalidatePath(ref.kind === 'quote' ? '/studio/quotes' : `/studio/albums/${ref.id}`, 'layout');
    return { ok: true, to: sent };
  } catch (e) {
    return fail(e);
  }
}
