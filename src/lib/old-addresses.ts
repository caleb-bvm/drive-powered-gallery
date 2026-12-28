/*
 * The site had its Spanish pages under Spanish addresses until 2026-12-28.
 * Links already sent to clients (galleries, quotes) and saved ones keep
 * opening: each old address goes to the new one, with whatever follows it.
 */
const OLD: [string, string][] = [
  ['/portafolio', '/portfolio'],
  ['/obra/:slug', '/portfolio/:slug'],
  ['/servicios', '/services'],
  ['/servicios/bodas', '/services/weddings'],
  ['/servicios/xv-anos', '/services/quinceaneras'],
  ['/servicios/eventos', '/services/events'],
  ['/servicios/retratos', '/services/portraits'],
  ['/sobre-mi', '/about'],
  ['/acceso', '/access'],
  ['/galeria', '/gallery'],
  ['/galeria/:id', '/gallery/:id'],
  ['/cotizacion/:token', '/quote/:token'],
  ['/terminos', '/terms'],
];

export const oldAddresses = [
  ...OLD.flatMap(([from, to]) => [
    { source: from, destination: to },
    { source: `/es${from}`, destination: to },
    { source: `/en${from}`, destination: `/en${to}` },
  ]),
  { source: '/work', destination: '/portfolio' },
  { source: '/en/work', destination: '/en/portfolio' },
  { source: '/en/work/:slug', destination: '/en/portfolio/:slug' },
].map((r) => ({ ...r, permanent: true }));
