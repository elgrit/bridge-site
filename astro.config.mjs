// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkBridgeDeal from './src/plugins/remark-bridge-deal.mjs';

/**
 * Wrap every suit symbol (♠ ♥ ♦ ♣) in Markdown content with a <span>,
 * so hearts and diamonds render red and spades and clubs render dark.
 */
function rehypeSuitSymbols() {
  const SUITS = { '♠': 'spade', '♥': 'heart', '♦': 'diamond', '♣': 'club' };
  const RE = /([♠♥♦♣])/u;
  /** @param {any} node */
  const walk = (node) => {
    if (!Array.isArray(node.children)) return;
    if (node.type === 'element' && ['script', 'style', 'code', 'pre'].includes(node.tagName)) return;
    /** @type {any[]} */
    const out = [];
    for (const child of node.children) {
      if (child.type === 'text' && RE.test(child.value)) {
        for (const part of child.value.split(RE)) {
          if (!part) continue;
          if (RE.test(part) && part.length === 1) {
            out.push({
              type: 'element',
              tagName: 'span',
              properties: { className: ['suit', 'suit-' + SUITS[part]], 'aria-hidden': undefined },
              children: [{ type: 'text', value: part }],
            });
          } else {
            out.push({ type: 'text', value: part });
          }
        }
      } else {
        walk(child);
        out.push(child);
      }
    }
    node.children = out;
  };
  return (/** @type {any} */ tree) => walk(tree);
}

/**
 * Give auction tables a class so they can be centered and styled.
 * A table counts as an auction when its header row starts with a seat
 * (West / North / East / South, or W / N / E / S).
 */
function rehypeAuctionTables() {
  const SEATS = new Set(['west', 'north', 'east', 'south', 'w', 'n', 'e', 's']);
  const text = (n) =>
    n?.type === 'text' ? n.value : (n?.children ?? []).map(text).join('');
  const find = (n, tag) => {
    if (n?.type === 'element' && n.tagName === tag) return n;
    for (const c of n?.children ?? []) { const r = find(c, tag); if (r) return r; }
    return null;
  };
  const walk = (n) => {
    if (n?.type === 'element' && n.tagName === 'table') {
      const row = find(n, 'tr');
      const first = (row?.children ?? []).find((c) => c.type === 'element');
      if (first && SEATS.has(text(first).trim().toLowerCase())) {
        n.properties = n.properties ?? {};
        const cls = n.properties.className ?? [];
        n.properties.className = [...(Array.isArray(cls) ? cls : [cls]), 'auction'];
      } else {
        // System-notes tables imported from LaTeX have a blank header row.
        const headerCells = (row?.children ?? []).filter((c) => c.type === 'element');
        if (headerCells.length && headerCells.every((c) => text(c).trim() === '')) {
          n.properties = n.properties ?? {};
          const cls = n.properties.className ?? [];
          n.properties.className = [...(Array.isArray(cls) ? cls : [cls]), 'system-table'];
        }
      }
    }
    for (const c of n?.children ?? []) walk(c);
  };
  return (tree) => walk(tree);
}

// https://astro.build/config
export default defineConfig({
  output: 'static',
  markdown: {
    processor: unified({
      remarkPlugins: [remarkBridgeDeal],
      rehypePlugins: [rehypeSuitSymbols, rehypeAuctionTables],
      shikiConfig: { theme: 'github-light' },
    }),
  },
});
