/** On <html> while the visit starts with the home page turning on. */
export const POWER_ON = 'power-on';

/**
 * The home page turns on like an old television: black, a line of light across
 * the middle, then the picture opens up and down from it. It is all CSS
 * (retro.css), so it covers the page from the first paint and always ends.
 * It opens the visit, once in each tab: JsFlag says when, and from the first
 * change of page on there is only static (Static.tsx).
 */
export function PowerOn() {
  return (
    <div className="crt home" aria-hidden="true">
      <i />
      <i />
      <b />
    </div>
  );
}
