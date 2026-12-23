# Design

The public site is a retro-futurist broadcast: pages seen through the curved glass of an old tube, on recycled paper, with whole sections in one ink. The rules live in `src/app/[locale]/retro.css`, loaded after `site.css` (layout). The Studio keeps its own plain dark look.

## Colour

| Name | Value | Use |
| --- | --- | --- |
| Signal red | `#c9180e` | Titles on paper, the main button, the services section, client access |
| Añil | `#1d1f63` | About, the shade under words on photos, the dark ink of the duotone. Indigo was El Salvador's great export |
| Sun | `#e9a23b` | Third ink: the events card, the test bars, focus on the rail |
| Sky | `#8fa5e6` | Fourth ink: the portraits card, the test bars |
| Bone | `#ebeae6` | Paper |
| Night | `#0c0b13` | The glass, the rail, the footer, the client's gallery and the viewer |

Each ground redefines the same variables (`--ink`, `--mute`, `--title`, `--btn`...), so components never name a colour.

## Type

- Imbue, tall and narrow, for titles, names and prices. `opsz` stays at 42 or less so thin strokes hold on dark.
- Archivo for text; its wide cut (`font-stretch: 125%`) for the ticker, the stamp and small labels.

## Marks

The flash (eight-point burst), the orbit around the opening title, the postmark with the BVM signature, and the four test bars above the footer. All in `src/components/site/retro/`.

## Photos

- A photo prints in two inks, then tunes in to its own colours. It never stays in duotone.
- The curved glass and scan lines never cover a client's gallery or the viewer.

## Motion

The opening turns on like a tube, once. A change of photo is a change of channel. The ticker and the postmark move only with the scroll. With reduced motion everything is still.
