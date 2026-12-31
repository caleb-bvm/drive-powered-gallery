import type { Focus } from '../content-types.ts';
import type { Palette } from '../palette.ts';
import type { LeftOut } from '../left-out.ts';
import {
  pgTable,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  date,
  jsonb,
  serial,
  primaryKey,
  index,
  doublePrecision,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/** One client gallery. Photos live in Drive; previews in the preview store. */
export const albums = pgTable('albums', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  eventType: text('event_type').notNull().default('other'),
  eventDate: date('event_date'),
  place: text('place').notNull().default(''),
  driveFolderId: text('drive_folder_id').notNull(),
  driveFolderName: text('drive_folder_name').notNull().default(''),
  coverPhotoId: text('cover_photo_id'),
  /** The part of the cover Michael chose to show; null = found by itself (src/lib/focus-store.ts). It goes with the cover: another one starts without it. */
  coverFocus: jsonb('cover_focus').$type<Focus>(),
  /** Michael set the photo order by hand in the Studio; syncs keep it. */
  customOrder: boolean('custom_order').notNull().default(false),
  /** Photos of its Drive folder that Michael left out of the album; syncs don't add them. */
  leftOut: jsonb('left_out').$type<LeftOut[]>().notNull().default([]),
  /** processing | live | error | closed */
  status: text('status').notNull().default('processing'),
  /** Bumped whenever the code changes: signs out every device on the old one. */
  codeVersion: integer('code_version').notNull().default(1),
  /** The link that opens it without the code. A new version makes another link and signs out who came in with the old one. */
  linkOn: boolean('link_on').notNull().default(true),
  linkVersion: integer('link_version').notNull().default(1),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  allowZip: boolean('allow_zip').notNull().default(true),
  reminder: boolean('reminder').notNull().default(true),
  emailLang: text('email_lang').notNull().default('es'),
  /** Where the delivery email goes, and what he adds to it by hand. */
  clientEmail: text('client_email').notNull().default(''),
  deliveryNote: text('delivery_note').notNull().default(''),
  /** The last time the delivery was emailed from the Studio. */
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  /** The closing date the client was reminded of (src/lib/reminder.ts). Extending the gallery makes it another date. */
  remindedFor: timestamp('reminded_for', { withTimezone: true }),
  /** The colours of this gallery (src/lib/palette.ts); null = the site's own black, white and red. */
  palette: jsonb('palette').$type<Palette>(),
  /** What is drawn around the name (HEADERS in src/lib/gallery-look.ts). */
  header: text('header').notNull().default('orbit'),
  /** Its icon (ICONS in the same file), "=VG" for initials; null = the site's own. */
  icon: text('icon'),
  photoCount: integer('photo_count').notNull().default(0),
  processedCount: integer('processed_count').notNull().default(0),
  publishError: text('publish_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Colours Michael saved to use again. Albums keep their own copy, so changing or removing one never changes a gallery. */
export const palettes = pgTable('palettes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  colors: jsonb('colors').$type<Palette>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Access codes. The primary key is an HMAC of the normalised code, so lookups
 * and global uniqueness work without storing the code in plain text. The code
 * itself is kept encrypted only so the Studio can show and copy it.
 */
export const accessCodes = pgTable(
  'access_codes',
  {
    hash: text('hash').primaryKey(),
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    /** client (full access) | guest (view only) */
    role: text('role').notNull().default('client'),
    codeEnc: text('code_enc').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('access_codes_album_idx').on(t.albumId)],
);

export const chapters = pgTable(
  'chapters',
  {
    id: text('id').primaryKey(),
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    sort: integer('sort').notNull().default(0),
    driveFolderId: text('drive_folder_id').notNull(),
  },
  (t) => [index('chapters_album_idx').on(t.albumId)],
);

export const photos = pgTable(
  'photos',
  {
    id: text('id').primaryKey(),
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    chapterId: text('chapter_id'),
    driveFileId: text('drive_file_id').notNull(),
    name: text('name').notNull(),
    mime: text('mime').notNull().default('image/jpeg'),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull().default(0),
    md5: text('md5'),
    width: integer('width'),
    height: integer('height'),
    sort: integer('sort').notNull().default(0),
    /** When the photo was taken (camera clock, stored as UTC); null if unknown */
    takenAt: timestamp('taken_at', { withTimezone: true }),
    /** md5 of the original the current previews were made from; null = not processed yet */
    previewMd5: text('preview_md5'),
    previewVersion: integer('preview_version').notNull().default(0),
    /** Times its previews were started and not finished. The server picks an album up by itself only while this is low (src/lib/albums.ts). */
    previewTries: integer('preview_tries').notNull().default(0),
  },
  (t) => [index('photos_album_idx').on(t.albumId)],
);

export const favourites = pgTable(
  'favourites',
  {
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    photoId: text('photo_id')
      .notNull()
      .references(() => photos.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.albumId, t.photoId] })],
);

/** Activity log shown in the Studio: unlocks, downloads, favourites, code changes. */
export const events = pgTable(
  'events',
  {
    id: serial('id').primaryKey(),
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    detail: text('detail').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('events_album_idx').on(t.albumId, t.createdAt)],
);

/** Code-entry attempts, for rate limiting. Old rows are pruned as new ones arrive. */
export const attempts = pgTable(
  'attempts',
  {
    id: serial('id').primaryKey(),
    ipKey: text('ip_key').notNull(),
    deviceKey: text('device_key').notNull(),
    ok: boolean('ok').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('attempts_time_idx').on(t.createdAt)],
);

/** Editable main-page content (single row, id = 1). */
export const siteContent = pgTable('site_content', {
  id: integer('id').primaryKey(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** What is saved in Studio > Settings, over deploy/.env (src/lib/settings.ts). Every value is encrypted. */
export const serverSettings = pgTable('server_settings', {
  key: text('key').primaryKey(),
  valueEnc: text('value_enc').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** The mailbox emails are sent from (single row, id = 1). The app password is encrypted and never leaves the server. */
export const mailbox = pgTable('mailbox', {
  id: integer('id').primaryKey(),
  address: text('address').notNull(),
  /** Its outgoing server; null = the one of deploy/.env, or Gmail. */
  host: text('host'),
  port: integer('port'),
  passwordEnc: text('password_enc').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Images uploaded in the Studio for the public site (hero, work, portrait). */
export const media = pgTable('media', {
  id: text('id').primaryKey(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Categories Michael adds in the Studio, on top of the built-in list in src/lib/categories.ts. */
export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  es: text('es').notNull(),
  en: text('en').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/* ---- services and quotes (phase 1) ------------------------------------ */

/** Michael's private cost basis: value of the hour, editing time... (single row, id = 1). */
export const costSettings = pgTable('cost_settings', {
  id: integer('id').primaryKey(),
  data: jsonb('data').notNull(),
  /** Travel fares by municipality (TravelSettings). Null = the defaults in travel.ts. */
  travel: jsonb('travel'),
  /** Set once the default catalog has been written, so deleting every service doesn't bring it back. */
  seededAt: timestamp('seeded_at', { withTimezone: true }),
  /** One-time catalog changes already applied to this database (see catalog.ts). */
  catalogVersion: integer('catalog_version').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Everything Michael sells: packages, add-ons, prints. Bilingual, with the work behind each one. */
export const services = pgTable('services', {
  id: text('id').primaryKey(),
  group: text('group').notNull(),
  /** package | addon | print | other */
  kind: text('kind').notNull().default('package'),
  nameEs: text('name_es').notNull(),
  nameEn: text('name_en').notNull().default(''),
  descEs: text('desc_es').notNull().default(''),
  descEn: text('desc_en').notNull().default(''),
  /** One inclusion per line. */
  includesEs: text('includes_es').notNull().default(''),
  includesEn: text('includes_en').notNull().default(''),
  priceCents: integer('price_cents').notNull().default(0),
  /** fixed | from (the price is typed per quote, e.g. photobook) */
  priceMode: text('price_mode').notNull().default('fixed'),
  /** flat | month | each | hour */
  unit: text('unit').notNull().default('flat'),
  fixedHours: doublePrecision('fixed_hours').notNull().default(0),
  coverageHours: doublePrecision('coverage_hours').notNull().default(0),
  sessionHours: doublePrecision('session_hours').notNull().default(0),
  /** Null = photos per hour × coverage hours. */
  editedPhotos: integer('edited_photos'),
  retouchedPhotos: integer('retouched_photos').notNull().default(0),
  extraHours: doublePrecision('extra_hours').notNull().default(0),
  /** value_notes ids shown with this service on a quote. */
  noteIds: jsonb('note_ids').$type<string[]>().notNull().default([]),
  popular: boolean('popular').notNull().default(false),
  /** Shown with its price on the public site. */
  isPublic: boolean('is_public').notNull().default(true),
  active: boolean('active').notNull().default(true),
  sort: integer('sort').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Reusable bilingual "why" blocks attached to services and pulled into quotes. */
export const valueNotes = pgTable('value_notes', {
  id: text('id').primaryKey(),
  titleEs: text('title_es').notNull(),
  titleEn: text('title_en').notNull().default(''),
  textEs: text('text_es').notNull().default(''),
  textEn: text('text_en').notNull().default(''),
  sort: integer('sort').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const clients = pgTable('clients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  lang: text('lang').notNull().default('es'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const quotes = pgTable(
  'quotes',
  {
    id: text('id').primaryKey(),
    /** Q-2026-001 */
    number: text('number').notNull(),
    /** Unguessable token for the client's private link. */
    token: text('token').notNull(),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'set null' }),
    lang: text('lang').notNull().default('es'),
    /** draft | sent | accepted | declined (expired is derived from valid_until) */
    status: text('status').notNull().default('draft'),
    version: integer('version').notNull().default(1),
    title: text('title').notNull().default(''),
    eventDate: date('event_date'),
    place: text('place').notNull().default(''),
    /** Personal note to the client, in the quote's language. */
    message: text('message').notNull().default(''),
    validUntil: date('valid_until'),
    depositPercent: integer('deposit_percent').notNull().default(25),
    totalCents: integer('total_cents').notNull().default(0),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    openedAt: timestamp('opened_at', { withTimezone: true }),
    openCount: integer('open_count').notNull().default(0),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('quotes_number_idx').on(t.number), uniqueIndex('quotes_token_idx').on(t.token)],
);

/**
 * One line of a quote. Keeps a snapshot of the service text, price, hours and
 * notes at the time it was added, so editing the catalog later never changes a
 * quote a client already has.
 */
export const quoteLines = pgTable(
  'quote_lines',
  {
    id: serial('id').primaryKey(),
    quoteId: text('quote_id')
      .notNull()
      .references(() => quotes.id, { onDelete: 'cascade' }),
    /** item | discount */
    kind: text('kind').notNull().default('item'),
    serviceId: text('service_id'),
    nameEs: text('name_es').notNull(),
    nameEn: text('name_en').notNull().default(''),
    descEs: text('desc_es').notNull().default(''),
    descEn: text('desc_en').notNull().default(''),
    includesEs: text('includes_es').notNull().default(''),
    includesEn: text('includes_en').notNull().default(''),
    qty: doublePrecision('qty').notNull().default(1),
    unitCents: integer('unit_cents').notNull().default(0),
    unit: text('unit').notNull().default('flat'),
    /** Hours of work for one unit, part by part (HoursPart[]). */
    parts: jsonb('parts').notNull().default([]),
    /** Snapshot of the attached "why" notes. */
    notes: jsonb('notes').notNull().default([]),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('quote_lines_quote_idx').on(t.quoteId)],
);
