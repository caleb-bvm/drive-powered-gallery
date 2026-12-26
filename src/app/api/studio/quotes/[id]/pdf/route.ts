import { getAdmin } from '@/lib/admin';
import { pdfOf } from '@/lib/outbox';
import { getQuote } from '@/lib/quotes';

/** A saved quote as a PDF (admin only): opens in the browser, or downloads with ?download. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdmin())) return new Response('Unauthorized', { status: 401 });
  const q = await getQuote((await params).id);
  if (!q) return new Response('Not found', { status: 404 });
  const { filename, content, contentType } = await pdfOf(q);
  const how = new URL(req.url).searchParams.has('download') ? 'attachment' : 'inline';
  return new Response(new Uint8Array(content), { headers: { 'Content-Type': contentType, 'Content-Disposition': `${how}; filename="${filename}"`, 'Cache-Control': 'private, no-store' } });
}
