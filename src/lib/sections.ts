export const SITE = {
  title: "Ethan's Bridge",
  tagline: 'Activity, thoughts, bidding systems, technique and agreements in competition.',
};

export const SECTIONS = [
  {
    key: 'thoughts',
    href: '/thoughts/',
    label: 'Activity & Thoughts',
    blurb: 'Session and tournament recaps, interesting hands, and reflections from the table.',
  },
  {
    key: 'bidding',
    href: '/bidding/',
    label: 'Bidding Systems',
    blurb: 'One subpage per system: opening bids, responses and rebids, competitive bidding, conventions and slam bidding.',
  },
  {
    key: 'articles',
    href: '/articles/',
    label: 'Technique Articles',
    blurb: 'Declarer play, defense and carding, and table judgment.',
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
