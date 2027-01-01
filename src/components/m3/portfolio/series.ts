/** The colour of each series, by its place in the list: the same on its card and where its page leads to it. */
export const toneOf = (i: number) => (['primary', 'tertiary', 'secondary'] as const)[i % 3];

/** The name its cover flies under from one page to the other. */
export const coverName = (slug: string) => `series-${slug}`;

/** Of six columns, how many each card takes: rows of three, and of two when three would leave one alone. */
export function spans(n: number): number[] {
  if (n === 1) return [6];
  const pairs = n % 3 === 1 ? 2 : n % 3 === 2 ? 1 : 0;
  return Array.from({ length: n }, (_, i) => (i < n - pairs * 2 ? 2 : 3));
}
