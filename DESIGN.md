# Design

Everything Michael's Gallery shows follows Material 3 Expressive, the design language of Google: the public site, the client galleries, the Studio, the emails and the PDF of a quote. It has been the only interface since 1 January 2027. The retro-futurist one it replaced is in the history of the repository, and nothing of it comes back except the two effects under “Motion”.

## How it is put together

- The pages are in `src/app/[locale]` and `src/app/studio`, the pieces in `src/components/m3` and `src/components/studio`. Each area has its own folder and a prefix for its classes.
- What a page needs to know (who may see a gallery, metadata, the lines of the services) lives in `src/lib`, apart from how it looks.

## What always holds

- A photo that is cut keeps its subject in sight.
- No star as an ornament, a separator or a mark: they live only in the headers of the client galleries. No television frame around the page.
- The logo only in the footer.
- No booking online and no travel prices on the public site.
- Spanish and English say the same.

## Colour

`src/lib/m3-scheme.ts` works out the roles with Google's own library (`@material/material-color-utilities`, 2025 spec) from one colour and a style, and the page gets them as `--md-*`. Styles never name a colour: they use a role with the one that writes on it (`--md-primary` with `--md-on-primary`). There are 12 palettes in `src/lib/interface.ts`, and he can also choose any colour or take one from his slideshow photos (`photo-colours.ts`). Light and dark follow the device of each visitor unless he fixes one. `tests/m3-scheme.test.ts` checks that words can be read in all of them.

Things of the same weight shown together, like the services and the series, take `.tone-1` to `.tone-4` (`tonesOf`) and not the primary, secondary and tertiary: four neighbours on the colour wheel around the palette's own, as light and as strong as each other, so none stands out. In a palette of greys they are four greys. Inside one of them the buttons use its own strong colour. Caleb asked for this on 31 December 2026, when XV años was the only pink card among blue ones.

The full-screen viewer is always dark (`.m-dark`).

## A client's gallery

**Its colours.** Four, chosen when its album is created or later in its page: background, paper, main and second. `src/lib/palette.ts` holds the presets, and `galleryRoles` turns any four into the same roles as the rest of the site, readable whatever is chosen. An album without a palette has the original one: black, white and red.

**Its animation.** It fills the whole band of the header behind the name, and the whole first screen of the show. There are three kinds, shown apart in the Studio. The quiet ones (`lines.ts`) are clean strokes in flat colours with retro and Y2K shapes: a ring, a flash, a horizon, bands, a wire globe, sparkles; no glow, haze or grain, few pieces and slow. The Christmas ones (`xmas.ts`) follow the same rules with snow, bulbs, a tree of one line, ornaments, pine, a star and a small forest; they take the colours of the gallery, and the Christmas palette is green, red and gold. The others are light and metal, fuller. They are listed in `src/lib/gallery-look.ts` and live in `src/components/m3/stage`: `glsl.ts` paints each scene, `curves.ts` measures the lines that go around the name, `engine.ts` plays them and `HeaderScene.tsx` puts one in a page. The Studio plays the same ones, so its preview is the real thing.

Rules for a scene: only the colours of the gallery and the highlights made from them; it is measured from the real letters and always stays whole beside them; it goes under all the words, small ones included, and is never cut or dimmed around them: only what gets too light (or too dark) for them to be read is eased, up to the limit worked out in `caps.ts` (4.5:1 small, 3:1 the name), and small words over it are in the ink, not in grey; it has an entrance and then a slow life. With less motion asked for it is one still frame, it stops when it is out of sight, and it draws less on a device that falls behind. One hidden canvas paints all of them, because phones allow few. Where there is no WebGL the name is alone. Look at a new one on a dark and a light palette, at 393 px and 2560 px.

**Its icon.** A drawing or up to three initials on the main colour of the gallery. On the shortcut of a phone it is raised in metal, in the second colour or silver, on enamel (`src/lib/icon-relief.ts`); in the browser tab it is flat, because at 16 px that reads better. `/api/icon` serves it from what its address says, so it reveals nothing about any gallery. The letters are outlines of Imbue kept in `src/lib/icon-letters.ts`, because the server has no fonts. The site and the Studio keep the BVM logo.

## Type

Google Sans Flex, one family whose weight, width and roundness change. The fifteen sizes of Material are `.t-display-l` to `.t-label-s`; `.em` is the emphasized pair of each (heavier, rounder, a little wider). `.t-hero` is for the one line that opens a page.

## Shape

Corners are `--r-xs` to `--r-xxl` (4 to 48). The 19 shapes of Material in use come from `scripts/m3-shapes.mjs`, which writes `shapes.css` and `shape-data.ts`. They all have the same number of points, so any of them turns into any other. Star-like shapes were left out on purpose. Each service has a shape and a tone of its own in `signature.ts`, the same wherever it appears. Icons are Material Symbols Rounded, written by `scripts/m3-icons.mjs`.

## Motion

Springs, in two kinds: `--spring-*-spatial` moves and reshapes things and may go a little past; `--spring-*-effects` changes colour and opacity and never does. What follows a finger uses `spring.ts`, which starts from the speed the finger had. Pages follow each other with view transitions: links say which way they go (`THROUGH`, `FORWARD`, `BACK` in `Page.tsx`), and `<Morph>` carries a photo or a card from one page into the next. What moves as a page opens moves only with `scale`, `translate` and `opacity` (`m3-open`, `m3-settle`): the browser goes on with those while the scripts start, and anything else, such as `clip-path`, stops half way just then. With less motion asked for, things change without moving. Without scripts everything is there.

Two effects of the retro-futurist site live on by his decision, in the colours of the palette, each with a switch in Studio > Site > Look and on until he turns it off (`m3/effects`). **Static between pages** covers the sheet of the page while one gives way to the next, and never the bar or the places; quotes have none. **The television** opens the visit when it starts on the home page, once in each tab, and never in the previews of the Studio: dark, a line of light, and the page opening from it. They never play together, and neither does with less motion asked for.

## Layout

Under 840 px: a bar on top, the places of the site at the bottom and a button to write to Caleb. From 840 px: a rail, which opens from 1280 px, and the page as a rounded sheet beside it that fills the screen, also at 2560 px. The opening photos of the home are always 3:2, like the ones he takes, with nothing over them: what each one is and the thumbnails go under. From 840 px the title is beside the photo and ends where it does, and its buttons share the row of the thumbnails; under that it goes below. In tall windows (an upright tablet) the pages that open in two columns use one. In the rail the button to write is the last thing, under every place. On phones and tablets it floats over the bar and leaves when the foot of the page, with every way to write, comes in. In a client's gallery the places of the site go away and its own toolbar takes the bottom.

## Photos

Every photo is shown in its own shape, and it is the frame that takes it, never the photo that is cut to fit: the cards of the series are as wide as their cover asks for, the ones of a row with their covers as tall as each other (`cardRows`), and so are the home carousel, the opening of the portfolio and of a series, and the card of the next one. An upright first photo and one like those of a camera go beside their words, a panorama under them (`data-lay`). Caleb asked for this on 31 December 2026. Prices, and the photos of each service, can be turned off in Studio > Site > Services (`servicesOff`); what was chosen is kept, and without prices nothing of them is sent to the page. Three things are cut on purpose: the small shapes that stand for a service or for him, the thumbnails, and a slide of the home that is not 3:2.

## Christmas

One switch (Studio > Site > Home) dresses the public pages: a garland on the bar, snow of soft shapes and a lit scene at the foot, in full Christmas colours whatever the palette (Caleb asked for them, 31 December 2026). Glow is what a light does to what is near it, so it stays close to its bulb and never washes over words. What doesn't move is painted once (`christmas/art.ts`) and stamped on a canvas that rests out of sight (`useScene.ts`). None of it takes a press, and with less motion asked for it stays still. Never in a gallery or a quote.

## The Studio

Caleb's own side, in the same palette as the site. It is a tool, used from a computer with a very wide screen and from an Android phone, so usability goes first: fewer large shapes, the same pieces everywhere, and motion that is short but never missing.

**Its motion** (`motion.css`, `motion.tsx`). Nothing appears, leaves or changes place at once, and nothing waits for a movement to end. The ground of the tab in use slides to the new one, and what it shows comes from that side (`Tabs`, `--x`). A list glides to its new order, and what leaves it fades where it was (`useFlow`). What is there only at times opens and closes at its height, pushing what is under it (`Fold`). Windows, questions and menus leave as well as come. A list goes `FORWARD` to one of its things and comes `BACK`, and the cover of an album travels with it. Two parts side by side keep their size whatever they hold: in Studio > Site the form and the preview are always equal, and the form moves inside its own side.

- **Shell**, `StudioShell.tsx`: the bar, rail and floating button of the site (`m3/Rail.tsx` has what both share). On phones four places and More; the button to make an album or a quote only on the lists.
- **A page** is `<Page className="s-page">`: a `.s-head` (title `.t-headline-l.em`, one line under it, its actions in `.s-acts`; `.s-back`, a round icon button, leads up), then cards. `.s-cols` with `.s-side` puts beside the form what is looked at while filling it in. It fills the screen at 2560 px: by columns, never by stretching a field.
- **A card** is `Card`. At most one of a page has a colour, the one that matters most. No card inside a card.
- **Fields** are cells held together by 2px (`Fields`, `Field` and the rest of `form.tsx`), which grow until their row is full, with the help inside the cell. No hole is ever left at the end of a row. `Switch` for on and off, `Seg` for one of up to four, chips for more. In a number (`Num`) the unit goes right after it, and − and + have the end of the cell for themselves, whole size and apart from each other: nothing small is ever over or under them.
- **Lists to choose from** (`Pick`, and `Suggest` for a text with suggestions, in `Pick.tsx`) are never the ones of the browser. The list opens beside its cell, which stays lit, as wide as it at least, and never covers it; groups are blocks with their name over them, in columns when there is room, and prices line up at the end. With more than twenty options it is searched. On a touch screen it is a sheet from below with rows for a finger. More than that, or with pictures, is a window (`CategoryPicker`).
- **Buttons**: one filled button for the main action of a page or window, tonal for the next, text for leaving. Deleting a whole thing (an album, a quote, a service, a note) asks over the page (`useAsk`); the rest asks in place (`Confirm`). When it deletes, the button has the colour of an error (`bad`). The browser's own confirm and alert are never used.
- **Saving**: `SaveBar`, which comes up when something changed, and `useSnack` to say that it was done. Every action goes through `tried`: when no answer comes, the form says so and keeps what was typed.
- **Windows** are `Dialog`: the whole screen on phones. They use all the space they take, with even gaps. Escape and a press outside close them, unless something in them is not saved (`dirty`): then they ask.
- **Lists of things** are cards or `.m-list`, whole rows that can be pressed, with their state as `State`.
- **What the Studio already knows, it fills in**: the names, date and type of an album from its Drive folder, a client from their name, a code that isn't easy to guess. It never writes over what was typed by hand.
- **Words for the public** are two cells together, ES and EN. An empty English says that the Spanish is shown.
- **Photos** lie whole in rows that fill the width (`photos.tsx`): drag to order, press to open. To frame one, the piece the site shows is lit over the whole photo and is dragged. A place that shows the photo whole has no frame.
- **Photos of the site** come from Drive through one window (`DrivePicker`). Only the portrait is a file of the device. The portfolio holds only what is added to it by hand (`lib/portfolio.ts`), in its own order, and the first one shown opens the page. The first photo of a piece is its cover (`piecePhotos`, `setPiecePhotos`).
- **The preview of the site** is its real pages drawn with what is being edited (`SitePreview`, `lib/site-draft.ts`). Only someone signed in to the Studio, inside that frame, sees a draft.
- **A new album** goes by steps that open in any order. The first one shows every photo of the folder, all in, and a press takes one out. What is left out (`leftOut`) stays out when the album is synced, and waits in its own tab of the album in case it goes in after all.
- **Details** holds everything of an album that can change after publishing, in four parts with one button that saves them all. What he chooses of its cover (`coverFocus`) goes with that cover: another one starts with the part found by itself.
- **A category** is chosen from its whole list (`CategoryPicker`), never typed. Category and year are always two fields.
- **Cost basis** (`CostsEditor`, `CostsResults`) shows what its numbers give as they change and before they are saved: every service with what it was, how the price of one comes out step by step (`workSteps`), and the quote the client would read. It is the same calculation as the quotes (`lib/pricing.ts`), never a copy. The numbers move the suggested price; his own price changes only when he takes it, and is saved with them.
- **Settings** (`SettingsEditor`): each card saves by itself, after the server has tried the value. What could close the way in asks for the Studio password. Passwords, secrets and keys are never shown, only that there is one.
- Styles: `studio.css` and `photos.css` are shared; `pick.css` (`pk-`) is for the lists to choose from; `albums.css`, `choose.css`, `editor.css`, `sales.css` and `office.css` belong to one part each, with the prefixes `al-`, `ch-`, `ed-`, `sa-` and `of-`/`lo-`.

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
