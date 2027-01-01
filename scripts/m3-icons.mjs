/*
 * Brings the icons of the Material 3 Expressive interface from Google's
 * Material Symbols, Rounded (Apache License 2.0): node scripts/m3-icons.mjs
 * To add one, write its name in the list and run it again.
 *
 * Writes src/components/m3/icons.tsx
 */
import fs from 'node:fs';
import path from 'node:path';

/** With * the filled drawing comes too, for what can be chosen or is on. */
const LIST = `
home* photo_library* local_activity* photo_camera* person* key* photo_album* chat* mail* menu menu_open close
arrow_back arrow_forward arrow_outward arrow_downward arrow_upward chevron_left chevron_right keyboard_arrow_down
play_arrow* pause* stop* slideshow* fullscreen fullscreen_exit zoom_in zoom_out favorite* download folder_zip*
select_all deselect check check_circle* radio_button_unchecked more_vert tune sort grid_view* photo_size_select_large
call* schedule* location_on* calendar_month* event_available* savings* group* groups* celebration* diamond* cake* restaurant*
directions_car* movie* landscape* info* error* lock* hourglass_top* logout print receipt_long* request_quote* payments*
touch_app* swipe image* visibility* collections* language redo undo content_copy share help* auto_awesome* ac_unit
all_inclusive cloud_download* volunteer_activism* edit_note remove add category* apps view_carousel* keyboard
search settings* web* request_page* sell* open_in_new more_horiz folder* folder_open* add_photo_alternate* crop delete* link link_off add_link palette*
sync cloud_sync* send* picture_as_pdf* visibility_off* smartphone* computer* light_mode* dark_mode* translate history refresh edit* animation badge* first_page last_page
keyboard_arrow_up drag_indicator calculate* sticky_note_2* route* publish* password contact_page* storefront* timer* warning* notifications* playlist_add arrow_right_alt
photo_size_select_small view_comfy* preview* save* cancel* check_box* work_history* percent event* apartment* forest* mark_email_read* unarchive* lock_open* block account_circle* label* hide_image* upload* contact_mail* database* dns*
`
  .trim()
  .split(/\s+/);

const pascal = (s) => s.replace(/(^|_)(\w)/g, (_, __, c) => c.toUpperCase());
const get = async (name, kind) => {
  const url = `https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsrounded/${name}/${kind}/24px.svg`;
  // two hundred in a row: now and then the connection drops
  const r = await fetch(url).catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => fetch(url)));
  if (!r.ok) throw new Error(`${name} ${kind}: ${r.status}`);
  const d = [...(await r.text()).matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).join('');
  if (!d) throw new Error(`${name} ${kind}: no drawing`);
  return d;
};

const lines = [];
for (const entry of [...new Set(LIST)]) {
  const name = entry.replace('*', '');
  const line = await get(name, 'default');
  const fill = entry.endsWith('*') ? await get(name, 'fill1') : null;
  lines.push(`export const Sym${pascal(name)} = /*#__PURE__*/ sym('${line}'${fill ? `, '${fill}'` : ''});`);
}
fs.writeFileSync(
  path.join(process.cwd(), 'src', 'components', 'm3', 'icons.tsx'),
  `/* Material Symbols Rounded, by Google (Apache License 2.0). Written by scripts/m3-icons.mjs: change the list there and run it again. */

export interface SymProps {
  /** The filled drawing: what is chosen or on. */
  fill?: boolean;
  className?: string;
}

const sym = (line: string, full?: string) =>
  function Sym({ fill, className }: SymProps) {
    return (
      <svg className={className ? \`sym \${className}\` : 'sym'} viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
        <path d={fill && full ? full : line} />
      </svg>
    );
  };

${lines.join('\n')}

/* The two brands people write to, drawn to sit beside the symbols */
export const SymWhatsapp = ({ className }: SymProps) => (
  <svg className={className ? \`sym \${className}\` : 'sym'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.6 20.4l1.2-4.1a8.6 8.6 0 1 1 3 2.9z" />
    <path d="M8.9 8.3c.2-.5.6-.6.9-.6h.4l.9 2-.7.9c.5.9 1.3 1.8 2.3 2.3l.9-.7 2 .9v.4c0 .3-.1.7-.6.9-1 .5-2.7.1-4.3-1.5s-2.3-3.6-1.8-4.6z" fill="currentColor" stroke="none" />
  </svg>
);
export const SymInstagram = ({ className }: SymProps) => (
  <svg className={className ? \`sym \${className}\` : 'sym'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="3.8" />
    <path d="M16.8 7.2h.01" />
  </svg>
);
`,
);
console.log(lines.length, 'icons');
