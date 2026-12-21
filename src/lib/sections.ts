export const SITE = {
  title: "Ethan's Bridge",
  tagline: 'Notes and articles, bidding systems, and agreements in competition.',
};

export const SECTIONS = [
  {
    key: 'notes',
    href: '/notes/',
    label: 'Notes & Articles',
    blurb: 'Session and tournament recaps, interesting hands and reflections, together with articles on technique.',
  },
  {
    key: 'bidding',
    href: '/bidding/',
    label: 'Bidding Systems',
    blurb: 'One subpage per system: opening bids, responses and rebids, competitive bidding, conventions and slam bidding.',
  },
  {
    key: 'competition',
    href: '/competition/',
    label: 'Agreement in Competition',
    blurb: 'Guidelines, principles and agreements for competitive situations, grouped by category.',
  },
] as const;

export type SectionKey = (typeof SECTIONS)[number]['key'];

export function formatDate(d?: Date): string {
  if (!d) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
