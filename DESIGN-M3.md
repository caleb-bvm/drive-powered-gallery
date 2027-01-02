# The second interface: Material 3 Expressive

The site has two complete interfaces over the same content, addresses and features. The original, described in `DESIGN.md`, is the one it starts with. This one follows Material 3 Expressive, the design language of Google, and is not a skin of the other: its pages, navigation, components and motion are its own. Caleb changes from one to the other for everybody in Studio > Site > Look (31 December 2026). None of the rules of one apply to the other, except the ones under "What both share".

## How it is put together

- `src/proxy.ts` sends each visit to one tree of pages: `src/app/[locale]` or `src/app/expressive/[locale]`. Each has its own root layout, so neither loads the styles, fonts or scripts of the other. The address in the browser never changes, and `/expressive` can't be visited.
- `src/lib/site-interface.ts` says which one is on (`content.ui.expressive`). If the database can't answer, the original shows. The preview of the Studio goes by what is being edited.
- What both trees need (who may see a gallery, metadata, the lines of the services) lives once in `src/lib`. A change to what a page does goes there, or in both trees.
- The pieces are in `src/components/m3`. Each area has its own folder and a prefix for its classes.

## Colour

`src/lib/m3-scheme.ts` works out the roles with Google's own library (`@material/material-color-utilities`, 2025 spec) from one colour and a style, and the page gets them as `--md-*`. Styles never name a colour: they use a role with the one that writes on it (`--md-primary` with `--md-on-primary`). There are 12 palettes in `src/lib/interface.ts`, and he can also choose any colour or take one from his slideshow photos (`photo-colours.ts`). Light and dark follow the device of each visitor unless he fixes one. `tests/m3-scheme.test.ts` checks that words can be read in all of them.

Things of the same weight shown together, like the services and the series, take `.tone-1` to `.tone-4` (`tonesOf`) and not the primary, secondary and tertiary: four neighbours on the colour wheel around the palette's own, as light and as strong as each other, so none stands out. In a palette of greys they are four greys. Inside one of them the buttons use its own strong colour. Caleb asked for this on 31 December 2026, when XV años was the only pink card among blue ones.

A client's gallery keeps the four colours of its album: `galleryRoles` turns them into the same roles. The full-screen viewer is always dark (`.m-dark`).

## Type

Google Sans Flex, one family whose weight, width and roundness change. The fifteen sizes of Material are `.t-display-l` to `.t-label-s`; `.em` is the emphasized pair of each (heavier, rounder, a little wider). `.t-hero` is for the one line that opens a page.

## Shape

Corners are `--r-xs` to `--r-xxl` (4 to 48). The 19 shapes of Material in use come from `scripts/m3-shapes.mjs`, which writes `shapes.css` and `shape-data.ts`. They all have the same number of points, so any of them turns into any other. Star-like shapes were left out on purpose. Each service has a shape and a tone of its own in `signature.ts`, the same wherever it appears. Icons are Material Symbols Rounded, written by `scripts/m3-icons.mjs`.

## Motion

Springs, in two kinds: `--spring-*-spatial` moves and reshapes things and may go a little past; `--spring-*-effects` changes colour and opacity and never does. What follows a finger uses `spring.ts`, which starts from the speed the finger had. Pages follow each other with view transitions: links say which way they go (`THROUGH`, `FORWARD`, `BACK` in `Page.tsx`), and `<Morph>` carries a photo or a card from one page into the next. What moves as a page opens moves only with `scale`, `translate` and `opacity` (`m3-open`, `m3-settle`): the browser goes on with those while the scripts start, and anything else, such as `clip-path`, stops half way just then. With less motion asked for, things change without moving. Without scripts everything is there.

Two effects of the original interface live on here by his decision, in the colours of the palette, each with a switch in Studio > Site > Look and on until he turns it off (`m3/effects`). **Static between pages** covers the sheet of the page while one gives way to the next, and never the bar or the places; quotes have none. **The television** opens the visit when it starts on the home page, once in each tab, and never in the previews of the Studio: dark, a line of light, and the page opening from it. They never play together, and neither does with less motion asked for.

## Layout

Under 840 px: a bar on top, the places of the site at the bottom and a button to write to Caleb. From 840 px: a rail, which opens from 1280 px, and the page as a rounded sheet beside it that fills the screen, also at 2560 px. The opening photos of the home are always 3:2, like the ones he takes, with nothing over them: what each one is and the thumbnails go under. From 840 px the title is beside the photo and ends where it does, and its buttons share the row of the thumbnails; under that it goes below. In tall windows (an upright tablet) the pages that open in two columns use one. In the rail the button to write is the last thing, under every place. On phones and tablets it floats over the bar and leaves when the foot of the page, with every way to write, comes in. In a client's gallery the places of the site go away and its own toolbar takes the bottom.

## Photos

Every photo is shown in its own shape, and it is the frame that takes it, never the photo that is cut to fit: the cards of the series are as wide as their cover asks for, the ones of a row with their covers as tall as each other (`cardRows`), and so are the home carousel, the opening of the portfolio and of a series, and the card of the next one. An upright first photo and one like those of a camera go beside their words, a panorama under them (`data-lay`). Caleb asked for this on 31 December 2026. Three things are cut on purpose: the small shapes that stand for a service or for him, the thumbnails, and a slide of the home that is not 3:2.

## Christmas

The same switch as the original (Studio > Site > Home), in its own version: a garland on the bar, snow of soft shapes and a lit scene at the foot, in full Christmas colours. Only on the public pages, never in a gallery or a quote.

## The Studio

Caleb's own side uses the same interface and the same palette as the site since 1 January 2027. It is a tool, used from a computer with a very wide screen and from an Android phone, so usability goes first: fewer large shapes, less motion, the same pieces everywhere.

- **Shell**, `StudioShell.tsx`: the bar, rail and floating button of the site (`m3/Rail.tsx` has what both share). On phones four places and More; the button to make an album or a quote only on the lists.
- **A page** is `<Page className="s-page">`: a `.s-head` (title `.t-headline-l.em`, one line under it, its actions in `.s-acts`; `.s-back`, a round icon button, leads up), then cards. `.s-cols` with `.s-side` puts beside the form what is looked at while filling it in. It fills the screen at 2560 px: by columns, never by stretching a field.
- **A card** is `Card`. At most one of a page has a colour, the one that matters most. No card inside a card.
- **Fields** are cells held together by 2px (`Fields`, `Field` and the rest of `form.tsx`), which grow until their row is full, with the help inside the cell. No hole is ever left at the end of a row. `Switch` for on and off, `Seg` for one of up to four, chips for more.
- **Buttons**: one filled button for the main action of a page or window, tonal for the next, text for leaving. Deleting a whole thing (an album, a quote, a service, a note) asks over the page (`useAsk`); the rest asks in place (`Confirm`). When it deletes, the button has the colour of an error (`bad`). The browser's own confirm and alert are never used.
- **Saving**: `SaveBar`, which comes up when something changed, and `useSnack` to say that it was done. Every action goes through `tried`: when no answer comes, the form says so and keeps what was typed.
- **Windows** are `Dialog`: the whole screen on phones. They use all the space they take, with even gaps. Escape and a press outside close them, unless something in them is not saved (`dirty`): then they ask.
- **Lists of things** are cards or `.m-list`, whole rows that can be pressed, with their state as `State`.
- **What the Studio already knows, it fills in**: the names, date and type of an album from its Drive folder, a client from their name, a code that isn't easy to guess. It never writes over what was typed by hand.
- **Words for the public** are two cells together, ES and EN. An empty English says that the Spanish is shown.
- **Photos** lie whole in rows that fill the width (`photos.tsx`): drag to order, press to open. To frame one, the piece the site shows is lit over the whole photo and is dragged. The frames are the ones of the interface that is on; a place that shows the photo whole has none.
- **Photos of the site** come from Drive through one window (`DrivePicker`). Only the portrait is a file of the device. The portfolio holds only what is added to it by hand (`lib/portfolio.ts`), in its own order, and the first one shown opens the page. The first photo of a piece is its cover (`piecePhotos`, `setPiecePhotos`).
- **The preview of the site** is its real pages drawn with what is being edited (`SitePreview`, `lib/site-draft.ts`). Only someone signed in to the Studio, inside that frame, sees a draft.
- **A new album** goes by steps that open in any order. The first one shows every photo of the folder, all in, and a press takes one out. What is left out (`leftOut`) stays out when the album is synced, and waits in its own tab of the album in case it goes in after all.
- **Details** holds everything of an album that can change after publishing, in four parts with one button that saves them all. What he chooses of its cover (`coverFocus`) goes with that cover: another one starts with the part found by itself.
- **A category** is chosen from its whole list (`CategoryPicker`), never typed. Category and year are always two fields.
- **Settings** (`SettingsEditor`): each card saves by itself, after the server has tried the value. What could close the way in asks for the Studio password. Passwords, secrets and keys are never shown, only that there is one.
- Styles: `studio.css` and `photos.css` are shared; `albums.css`, `choose.css`, `editor.css`, `sales.css` and `office.css` belong to one part each, with the prefixes `al-`, `ch-`, `ed-`, `sa-` and `of-`/`lo-`.

## Emails and the PDF of a quote

The delivery of a gallery, the reminder that it closes and a quote (`src/lib/email/`). Most mail programs load no fonts and their dark modes repaint every colour, so the look travels in three pictures and the rest is text on colour.

- **The picture at the top** is a card with round corners (`deliveryTop`, `quoteTop`). For a gallery: the name of the site and the gallery's icon over its cover, and its name, large. For a quote: what it is for, large, and its number in a label. It has its own background, so no dark mode leaves a hole around it.
- **The words that open the message and his signature** lie straight on the colour of the message: transparent, white or black by what reads on it (`headline`, `signatureOn`), with a thin edge of that colour. The signature closes every email alone, over two buttons: WhatsApp and Instagram.
- **Colour.** A message has one colour from end to end and nothing over it, no texture and no shadow. A gallery lies on its own main colour, with its background as the card of the code and its paper as the button and the note (`galleryTone`). A quote is dark from end to end in the palette chosen in Studio > Site > Look (`quoteTone`). `tests/emails.test.ts` checks that any four colours and every palette can be read.
- **Shape.** Cards have 28px corners and buttons are pills. Where a mail program draws no round corners they are square, and nothing else changes.
- What must be read, copied or pressed is real text, in Google Sans Flex where the mail program loads fonts (Apple Mail) and in Arial in the rest, Gmail included. No word exists only in a picture.
- No style holds an address: Gmail drops the whole style. Pictures travel inside the message, at twice their size, and the message stays under the 102 KB where Gmail cuts.
- The subject and the first words sound like Caleb writing to someone he knows. The last day of a gallery is said inside, as time left, never as a threat in the subject. The email of a quote is short: greeting, note, total and button; the detail is in the PDF.

The PDF (`src/lib/pdf/quote-pdf.ts`, letter size) is the client's private page on paper: its words, its order and its cards, in the light palette of the site over white, so it reads and prints well. The total is the one dark card. A card that doesn't fit goes on in the next page, its name never alone at the foot of one, and the total keeps its button beside it. A usual quote takes one page. The last one ends in his signature where there is room.

The letters come from `scripts/mail-fonts.mjs`, which makes fixed cuts of Google Sans Flex (`public/fonts/flex-*.ttf`) and the outlines the pictures are drawn with (`letters.json`). `public/fonts/archivo-*.ttf` and `public/textures/mail-*.png` stay only for the emails sent before 2027, which load them from the site when someone opens them.

## What both share

A photo that is cut keeps its subject in sight. No star and no TV frame. The logo only in the footer. No booking online, no travel prices on the public site. Both languages, the same words.
