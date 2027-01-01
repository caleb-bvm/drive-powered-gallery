# Design

This file describes the original interface, the emails and the Studio. The second one, Material 3 Expressive, which Caleb can turn on for the whole site in Studio > Site > Look, has its own rules in `DESIGN-M3.md`.

The public site is a retro-futurist broadcast: pages on recycled paper, with whole sections in red or black. The rules live in `src/app/[locale]/retro.css`, loaded after `site.css` (layout). The Studio shares the look with rules of its own (see The Studio).

## Colour

Three colours: black, white and red. There is no fourth: anything that needs to stand out uses another of the three. Greys are only for small secondary text, thin lines and disabled states, and they carry no tint. The dark blue of the first version was dropped because four colours were too many to look at.

| Name | Value | Use |
| --- | --- | --- |
| Red | `#c9180e` | Titles on paper, the main button, the services section, client access |
| Black | `#0c0b0b` | The header, the hero, the photo plates, About, every service card, the footer, the opening of the client's gallery, and the viewer |
| White | `#ebeae6` | Paper; `#f1f0ec` for words on black |

Two textures: a fine film grain (`--film`) on black and red, and recycled paper with fibres and dark specks (`--recycled`) on white grounds. Every page uses them, client galleries and the footer included. Where small print sits straight on it (terms, quotes, the access card) the same paper goes without specks (`--paperclean`). Slips, plates and boxes that hold small print on paper stay plain.

Each ground redefines the same variables (`--ink`, `--mute`, `--title`, `--btn`...), so components never name a colour.

### A gallery with its own colours

Each client gallery can leave black, white and red. In the Studio, when an album is created or later in its page, Caleb picks a palette or any four colours: background, paper, main and second. The public site never changes, and an album without a palette looks as described here.

`src/lib/palette.ts` holds the presets and works out every other tone (words, lines, plates, edges, the dark side of the background for the opening), keeping text at 4.5:1 and drawings and large titles at 3:1 whatever is chosen; `tests/palette.test.ts` checks it. The page gets them as variables: `--g-*` on the background, `--p-*` on paper, `--a-*` on the main colour. Any new rule for the gallery uses them with the original value as fallback, such as `var(--g-ink, #f1f0ec)`, and `--mark` and `--star` for drawings and stars.

### Its animation and its icon

The ring belongs to the site; with a star on it, it is where every gallery starts. That star lives only in these headers: Caleb took it off everything else (31 December 2026), so it is not used as an ornament, a separator or a mark beside the name. A gallery can wear another animation, or none. It fills the whole band of the header behind the name, and the whole first screen of the show: light, metal, paper and wings drawn by the graphics card, not flat shapes beside the name. There are three kinds, shown apart in the Studio. The quiet ones (`lines.ts`) are clean strokes in flat colours, in the language of the site with retro and Y2K shapes: its ring, its flash, a horizon, bands, a wire globe, sparkles; no glow, haze or grain, few pieces and slow. The Christmas ones (`xmas.ts`) follow the same rules with snow, bulbs, a tree of one line, ornaments, pine, a star and a small forest; they take the colours of the gallery, and the Christmas palette is green, red and gold. The others are light and metal, fuller. They are listed in `src/lib/gallery-look.ts` and live in `src/components/site/stage`: `glsl.ts` paints each scene, `curves.ts` measures the lines that go around the name, `engine.ts` plays them and `HeaderScene.tsx` puts one in a page. The Studio plays the same ones, so its preview is the real thing.

Rules for a scene: only the colours of the gallery and the highlights made from them; it is measured from the real letters and always stays whole beside them; it goes under all the words, small ones included, and is never cut or dimmed around them: only what gets too light (or too dark) for them to be read is eased, up to the limit worked out in `caps.ts` (4.5:1 small, 3:1 the name), and small words over it are in the ink, not in grey; it has an entrance and then a slow life. With less motion asked for it is one still frame, it stops when it is out of sight, and it draws less on a device that falls behind. One hidden canvas paints all of them, because phones allow few. Where there is no WebGL, the old drawing of `NameMark.tsx` and `src/app/name-marks.css` appears around the name. Look at a new one on a dark and a light palette, at 393 px and 2560 px.

The icon is a drawing or up to three initials on the main colour of the gallery. On the shortcut of a phone it is raised in metal, in the second colour or silver, on enamel (`src/lib/icon-relief.ts`); in the browser tab it is flat, because at 16 px that reads better. `/api/icon` serves it from what its address says, so it reveals nothing about any gallery. The letters are outlines of Imbue kept in `src/lib/icon-letters.ts`, because the server has no fonts. The site and the Studio keep the BVM logo. In the side rail of the site only the drawing appears, without its background and in the colour of the other icons.

### Christmas on the public site

One switch (Studio > Site > Home) dresses the whole public site. The three colours don't hold for these ornaments (Caleb asked for the colours of Christmas, 31 December 2026): bulbs in red, amber, green, blue and pink, green pine, gold, and snow with a cold tint. The rest of the page keeps black, white and red.

- **Garland** (`retro/Garland.tsx`), under the header at the top of each page: pine in swags, old ceramic bulbs and glass balls. The bulbs come on one after another and change of rhythm every few seconds; each lights the needles around it. The balls swing on their own; the pointer doesn't move them (Caleb, 31 December 2026).
- **Forest** (`retro/Forest.tsx`), on the horizon of the footer: snow instead of the red light, pines, some with lights in every colour and some only in warm ones, and a cabin with smoke. The lights colour the snow under them. It is taller on the home page.
- **Snow** (`Snow.tsx`): white with a soft glow and some golden specks on black and red, ice blue and thin on paper, faint over anything to read. It stays off cards, photos in the page and anything to press. It settles under the first photo, over lights that shine through it, and the pointer pushes it.
- **Ticker** (`retro/Christmas.tsx`): bulbs, balls and snowflakes between the words.

Glow is what a light does to what is near it, so it stays close to its bulb and never washes over words. What doesn't move is painted once (`retro/xmas-art.ts`) and stamped on a canvas that rests when it is off screen or something covers the page (`retro/useScene.ts`). None of it takes a press. With less motion asked for it doesn't snow and every light stays on, still. There are no stars: the trees end in a small lamp. Quotes and client galleries never wear any of it, and there is no snow on the terms.

## Type

- Imbue, tall and narrow, for titles, names and prices. `opsz` stays at 42 or less so thin strokes hold on dark.
- Archivo for text; its wide cut (`font-stretch: 125%`) for the ticker and small labels.

- Titles fill the space they have. A service card sizes its name and price from its own width (`cqi`), and a service page sizes its title from the letters in the name (`--fit`, set in `Services.tsx`), so neither leaves a hole on a large screen.
- Reading text grows with the screen through `--read` and `--say`.

## Marks

The orbit around the opening title, the horizon that closes every page except `/about`, right before the contact section (the dark edge of a planet with a red light over it, rising onto the section above), and his BVM signature, always alone and only in the footer. All in `src/components/site/retro/`.

## Footer

The invitation on the left; on the right, three plates with every way to answer (`.fways`): WhatsApp on the light one, mail and Instagram on dark ones, each address in the display face at a size that fits it on one line, and red under the pointer. Then the signature and the access key. The last row holds the links to the rest of the site and, at the other end, the small print; on narrow screens the small print goes above the links.

## Photos

- A photo starts in black and white, then tunes in to its own colours as it comes into view, like the hero. It never stays without colour, and no photo is tinted red.
- The top of the page is a plain black header (`--case`, 64 px, 56 on phones): the name alone on the left, the language on the right as two lamps, lit on the one in use. The page starts below it, and nothing floats over the content.
- On a service page every kind of information has its own title and shape (`.block`): the packages are black cards with white prices, what is included is a slip of paper, how he works is a black plate, the other coverages are small black doors.
- Prices, and the photos of each service, can be turned off in Studio > Site > Services (`servicesOff`); what was chosen is kept. Without prices (`.noprices`) nothing of them is sent to the page: the line that says what each service or package is takes their place in the display face, and titles stop naming them. Without its cover, or without photos, a service page is set in type across the whole width, and on the list a service without photos has its name on a black poster where its photo would be.
- Buttons near a large title need `position: relative; z-index: 1`: the empty box of tall letters covers them and takes the click.
- A photo lies flat: rounded corners (`--round`), no shadow and nothing darkening its edges, and a picture that drifts a little behind the frame on scroll. Where it has a name, the name and category sit in a black plate joined to its lower edge (`.piece`), never loose on the paper.
- An open photo (`.lb`, on the site and in client galleries) is shown whole on film grain, between two flat black strips: close and the count at the upper left, the zoom at the right, its name in the display face below and, in a client's gallery, favourite and download in the middle of that lower strip. Its corners are square on phones and while zoomed, so nothing is lost. A favourite has a red heart.
- Cards and the rail have one short, faint shadow (`--lift`). Nothing casts a long one.
- There is no television frame around the site or the client galleries: Caleb had it removed on 2026-12-31. The page reaches the edges of the window. Do not bring it back.
- In a client's gallery photos keep their identity as they move: a new size, order or chapter makes them travel to their new place, an opened photo grows from its place in the grid and goes back to it. Small answers (a heart, a tick, a lamp) play once. Reduced motion turns all of it off.
- A client's gallery can be watched as a show, on a television (`Show`): it turns on like a tube, the gallery's animation fills the screen behind the name, each chapter opens on a red card, and the photos pass whole, from black and white to colour, with a slow camera move. Two upright photos share a wide screen. The end sets behind the horizon and the show starts over. The buttons live on two black strips that leave when nobody touches them. Its sizes come from the shorter side of the screen.
- The client's gallery opens in black, with its animation across the header behind the name of the event. Its chapters are channels, each with a lamp that lights red; that strip holds nothing else. How the photos are shown (a size dial with a red knob, and their order) sits beside the title of the chapter. Its floating bar is the site's rail: round icons with a red label on hover, and leaving in red on its own. The photos lie on paper with nothing darkening them; each button over a photo has its own corner (choose at the upper right, favourite at the lower left, download at the lower right), all one size that grows with the photo; a chosen photo sits on red, and the page ends with the site's own footer.

## The Studio

The control room of the same broadcast, in `src/app/studio/studio.css` (it does not load `retro.css`). Working comes first: where the look gets in the way of reading, typing or finding something, the look gives way.

- The case is at the left and holds a menu with its names always in sight; on phones the case goes on top and the menu under the thumb. Its curved glass is flat and never covers the work.
- The work lies on the paper without specks, softened. Fields are white with a dark edge, 16 px or more, and red while in use. Labels are ink, never grey.
- Red is for the title of the page, the main button, what is chosen and what needs attention. Black plates (`.dark`) hold what is final or private: totals, codes, hours of work.
- A lamp says what is on (`.lamp`): lit for an open gallery or a quote that waits, a red ring for something still to finish, unlit for what is over. A word always goes with it.
- Imbue only for titles, names and figures from 24 px. Everything read or typed is Archivo. Sizes are in rem and grow a little on large screens.
- A form is a printed slip (`form.tsx`): a card with a band for its title and, up to its edges, cells that touch with one ruled line between them. The label is inside the cell, over what is typed, and the whole cell can be pressed. A cell asks for some room (`size`: s, m, l or full) and grows until its row is full, so a form leaves no holes on any screen.
- An empty field shows an example that starts with “e.g.”, so it is never taken for something written. A unit, a language or “optional” goes at the end of the label's line. Help is one short line under the value.
- A text for the public is two cells together, ES and EN. An empty English says that the Spanish is shown. Texts grow with what is written; nothing is cut.
- What the Studio can already know, it fills in: the names, date and type of an album from its Drive folder, a client from their name, a code that isn't easy to guess. It says so, and never writes over what was typed by hand.
- Photos lie whole in rows that fill the width (`photos.tsx`): drag to order, press to open. To frame one, the piece the site shows is lit over the whole photo and is dragged with the mouse or a finger; each place that cuts it differently has its own result to press (`CropStage`).
- Photos of the site come from Drive through one window (`DrivePicker`), which walks folders like a new album does; the chosen ones carry a red edge and their number, and wait in a tray at the foot. Only the portrait is a file of the device.
- The portfolio holds only what is added to it by hand (`lib/portfolio.ts`): photos of the rest of the site, which keep the words of their own section, or photos of Drive. Its order is the one of the wall, and the first one shown opens the page.
- The preview of the site is the site: its real pages drawn with what is being edited (`SitePreview`, `lib/site-draft.ts`), beside the form on a computer and over the whole screen from its Preview button. It lists what is not published yet and publishes from there. Only someone signed in to the Studio, inside that frame, sees a draft.
- A new album goes by steps that can be opened in any order; their lamps say which are ready. Once its folder is chosen, the first step shows every photo of it, all in: a press takes one out, and it stays there, faded and without its tick. What is left out stays out when the album is synced (`leftOut`), and waits in a card of the album's page in case it goes in after all. Photos of a published album are taken out from its page the same way (`TakeOut`), and wait in that card too.
- Everything of an album that can be changed after publishing is in one window, Details: the event, the cover, the colours, the animation and the icon, with the gallery in small beside them and one button that saves it all. It has four parts, one in sight at a time (event and cover, colours, animation, icon), and a red dot marks the ones with changes not saved yet. On a phone the gallery in small stays over the choices. On the page of the album its card is a slip whose cells each open their part.
- The cover of an album shows as it opens on a computer, on a phone and in the email (`CoverFrame.tsx`), in a new album and in its details, and is framed there. What is chosen (`coverFocus`) goes with that cover: another one starts with the part found by itself.
- The window of a photo (`PhotoDialog`) gives it a dark plate from edge to edge, as large as the screen allows, and takes its shape from it: words beside an upright photo, under a wide one. On a phone the photo runs across the whole screen. Its small results show only when several places cut it differently.
- What edits one thing opens in a window (`Dialog`); what can’t be undone asks in place (`Confirm`). New forms use these pieces instead of their own fields, switches or icons.
- The first photo of a piece is its cover, in the Studio and on its page: `piecePhotos` and `setPiecePhotos` read and write them together. A drag changes the order once, on letting go.
- A category is chosen from its whole list (`CategoryPicker`), never typed or picked from a native menu: the ones in use first, then every kind in cells that fill their rows, with a search in both languages and a way to add one there. One press chooses. Category and year are always two fields.
- Lists have a search field (the / key goes to it) and filters with their counts. A whole card or row opens; the code of an album is copied from its card.
- What changes is saved from one bar at the bottom; on a phone it takes the place of the menu while there is something to save. Sections of a page stay at the top as it scrolls.
- Settings (`SettingsEditor`) holds the technical values. Each card saves by itself, after the server has tried the value; a lamp says if it works now. What could close the way in asks for the Studio password in the same slip, only once something changed. Passwords, secrets and keys are never shown, only that there is one.
- Movement is short, happens once and never blocks a press: cards settle in under 0.4 s, windows fade in and out (never the power-on of the site, which is for its home page only), a photo tunes in from black and white, photos slide to their new place, a line sweeps the preview while it is drawn again, and a published album lights a lamp. With reduced motion everything is still.

## Emails

The delivery of a gallery, the reminder that it closes and a quote (`src/lib/email/`). Most mail programs load no fonts and their dark modes repaint every colour, so the look travels in three pictures and the rest is text on colour:

- The picture at the top starts with the header of the site: for a gallery, its cover from edge to edge under it, with no frame, and its name inside the ring, without the star, in its own colours and with its icon; for a quote, what it is for, large. It fills its rectangle with its own background, so no dark mode leaves a hole around it.
- The words that open the message and his signature at the end lie straight on the colour of the message: transparent, white or black by what reads on it (`headline`, `signatureOn`), with a thin edge of that colour that keeps them in sight if a dark mode repaints it. Nothing else closes an email, no horizon and no star.
- The textures of the site lie on every colour as tiles without a colour of their own (`mail-*.png`, from `scripts/paper-grain.mjs`): film grain on the message and the plates, softer on light colours, and paper on the slip of a note. They load from the public site, in the `background` attribute and never in a style, because Gmail drops a style with an address in it. Where they don't load, the flat colour stays.
- The subject and the first words sound like Caleb writing to someone he knows. The last day of a gallery is said inside, as time left, never as a threat in the subject.
- The letters of those pictures are outlines of Imbue and Archivo (`letters.json`, made by `scripts/email-letters.mjs`).
- The body has one colour from end to end. A gallery lies on its main colour, with its background as the plate of the code and its paper as the button and the slip of a note. A quote is black, with the red button.
- What must be read, copied or pressed is real text, in Archivo where the mail program loads fonts (Apple Mail) and in Arial in the rest, Gmail included: the code and the total on a plate, one red button, never a word that exists only in a picture (the title is also its alternative text).
- Pictures travel inside the message, at twice their size. The message stays under the 102 KB where Gmail cuts.
- Any palette goes through `galleryTone`, which takes its readable tones from `palette.ts`; `tests/emails.test.ts` checks that any four colours can be read.
- The email of a quote is short: greeting, note, total and button. The detail is in the PDF.

## The PDF of a quote

Letter size (`src/lib/pdf/quote-pdf.ts`). The head is black with the title large, and the last page ends in his signature alone, black on the bare page. Everything after the head is black on white, so it reads and prints well: red only for titles, bullets and the button, and the total on a black plate. Its words are the ones of the client's private page, and its letters are Imbue and Archivo from `assets/fonts`.

## Motion

A change of page is a change of channel (`Static.tsx`): static fills the window under the header and the rail when a link is pressed, covers the wait and clears when the page is here, in about 0.7 s. It is dark and never flashes. A visit that starts on the home page turns on like a tube, once in each tab; after that, reloading or coming back to it, there is only the static: black, a line of light across the middle, and the picture opens up and down from it (`.crt`, under two seconds, never blocks a click). A change of photo is a change of channel, every 3.5 seconds. Price cards settle into place and their digits roll in like a counter (`Deal`, `Rolling`), once, the first time each is seen. The ticker passes by in an endless loop, on the hero's own black, and waits under the pointer. With reduced motion everything is still.
