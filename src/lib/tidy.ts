/** Drops the stray space typed before a comma, period or semicolon ("bodas , paisajes") in every text of the site content. */
export const tidyText = (s: string) => s.replace(/ +(?=[,.;](?:\s|$))/g, '');

export const tidyContent = <T,>(data: T): T => JSON.parse(JSON.stringify(data), (_, v) => (typeof v === 'string' ? tidyText(v) : v));
