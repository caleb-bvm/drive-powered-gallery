import { ViewTransition } from 'react';

/*
 * How pages follow each other. Every link says which way it goes:
 *   <Link transitionTypes={THROUGH}>  from one section to another
 *   <Link transitionTypes={FORWARD}>  deeper: a series, a coverage
 *   <Link transitionTypes={BACK}>     up again
 * A photo or card that becomes part of the next page is wrapped in <Morph> with
 * the same name on both pages, and flies from one to the other.
 */
export const THROUGH = ['m3-through'];
export const FORWARD = ['m3-forward'];
export const BACK = ['m3-back'];

const MOVE = { 'm3-through': 'm3-through', 'm3-forward': 'm3-forward', 'm3-back': 'm3-back', default: 'none' };

/** The <main> of every page. */
export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <ViewTransition enter={MOVE} exit={MOVE} default="none">
      <main id="main" tabIndex={-1} className={className ? `m3-main ${className}` : 'm3-main'}>{children}</main>
    </ViewTransition>
  );
}

export function Morph({ name, children }: { /** Unique on its page. */ name: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={name} share="m3-morph" default="none">
      {children}
    </ViewTransition>
  );
}
