# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Clients** (mostly couples and families after a wedding or event in El Salvador): open their private gallery with a link or a 6-character code to relive the day, mark favourites, pick photos and download the untouched originals. Often on a phone.
- **Prospective clients**: find Caleb through the public site, look through his work, services and prices, then message him on WhatsApp.
- **Caleb, in the Studio** (`/studio`, English): creates albums from Google Drive folders, manages codes and expiry, edits the main page in both languages, and builds itemized quotes.

## Product Purpose

The portfolio and private client galleries of Caleb, a photographer in El Salvador. It turns photos that live in his Google Drive into a finished, private gallery experience for each client, and turns his pricing into clear quotes that clients can accept. Success means clients enjoy and download their photos easily, and visitors understand his work and prices well enough to get in touch.

## Positioning

The photos never leave Caleb's own Google Drive: the site makes web previews once and pulls originals only on download. Galleries are presented as a dark, editorial "darkroom" experience (the cover develops out of black, a camera flash leads into the gallery). Quotes show every line, what it includes and the hours of work behind it, never the hourly rate.

## Operating Context

- Clients receive a gallery link with its code and quote links by WhatsApp or email.
- Quotes (`/quote/…`, `/en/quote/…`) are valid 15 days, need a 25% deposit to hold the date, have an Accept button and print to PDF.
- Prices are in USD, shown without IVA; terms at `/terms` (`/en/terms`).
- Drive subfolders become gallery chapters, ordered by a hidden number prefix.

## Capabilities and Constraints

- Next.js app (see `AGENTS.md`: this Next.js version differs from older conventions), Postgres, Google Drive service account, Docker deploy.
- Public site in Spanish at `/`, English at `/en`; the Studio is English only.
- Gallery: chapters, full-screen viewer (whole photos, pinch/double-tap/scroll zoom, swipe, Back closes it), favourites, selection downloads, ZIPs in ~2 GB parts.
- Photos must stay visible without JavaScript.

## Brand Commitments

- Retro-futurist identity, asked for by Caleb on 2026-12-23 with three references (curved screen, signal red, paper, stamps). The curved screen was dropped on 2026-12-31. It replaces the earlier black-and-white look. See DESIGN.md.
- A second complete interface in Material 3 Expressive, asked for by Caleb on 2026-12-31, lives beside it. The original is never removed, and a switch in the Studio changes the whole site. See DESIGN-M3.md.
- Duotone, grain and scan lines are for the interface and for the moment a photo appears; photos always settle in their own colours.
- Spanish first, English second.
- No tagline or fixed tone of voice recorded yet.

## Evidence on Hand

- Real photos come from Caleb's Drive; `sample/` holds sample images for local development only.
- Real services and prices live in the Studio catalog.
- No testimonials, reviews or press on hand: do not invent any.

## Product Principles

1. The photographs come first; the interface steps back.
2. A client's gallery is private and should feel like a finished keepsake.
3. Prices are honest and explained, never hidden or padded.
4. Spanish speakers in El Salvador are the primary audience.
