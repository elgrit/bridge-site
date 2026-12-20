# Ethan's Bridge — personal bridge website

A clean, Markdown-driven website about bridge (the card game): activity and thoughts, bidding system, technique articles, and partnership agreements. Built with [Astro](https://astro.build), it outputs plain static files and is ready to host for free on **Cloudflare Pages**.

All content lives in easy-to-edit Markdown files under `src/content/`. The pages that ship with the site are **generic templates**: fill them in with your own system, hands and agreements.

## Local development

Requires Node.js 22.12 or newer (`.nvmrc` pins 22).

```bash
npm install      # install dependencies (first time only)
npm run dev      # start the dev server at http://localhost:4321
npm run build    # build the static site into dist/
npm run preview  # preview the built site locally
```

## Project layout

```
src/
  content/
    thoughts/      Activity & Thoughts  (session recaps, interesting hands, reflections)
    bidding/       Bidding System       (opening bids, responses & rebids, competitive, conventions, slams)
    articles/      Technique Articles   (declarer play, defense & carding, table judgment)
    agreements/    Partnership Agreements (partner agreement sheet / convention card checklist)
  content.config.ts   Collection schemas (frontmatter fields)
  pages/              Routes; one index + one detail page per section
  layouts/            Site header, navigation and footer
  styles/global.css   Colors, typography, tables, hand diagram
astro.config.mjs      Static output + suit-symbol and auction-table styling
public/               Favicon and other static files
```

## Adding or editing content

Each Markdown file starts with a **frontmatter** block between `---` lines, followed by the page text.

| Folder | URL | Frontmatter fields |
| --- | --- | --- |
| `src/content/thoughts/` | `/thoughts/<file-name>/` | `title`, `description`, `date` (YYYY-MM-DD), `category`, `tags` (list), `draft` |
| `src/content/bidding/` | `/bidding/<file-name>/` | `title`, `description`, `order` (number, controls menu order), `draft` |
| `src/content/articles/` | `/articles/<file-name>/` | `title`, `description`, `topic` (groups articles on the index), `date`, `order`, `draft` |
| `src/content/agreements/` | `/agreements/<file-name>/` | `title`, `description`, `partner`, `updated` (YYYY-MM-DD), `order`, `draft` |

**To add a post or page:**

1. Copy an existing template in the right folder, e.g. `src/content/thoughts/session-recap-template.md` → `src/content/thoughts/2027-01-club-game.md`.
2. Edit the frontmatter (title, date, etc.) and write the content.
3. Save. In `npm run dev` the page updates immediately. The file name becomes the URL slug.

**To hide a page** without deleting it, set `draft: true` in its frontmatter. **To remove a template**, delete its file.

File names should be lowercase with hyphens (no spaces).

### Writing bridge content in Markdown

- **Suit symbols:** type ♠ ♥ ♦ ♣ directly. Hearts and diamonds are automatically shown in red, spades and clubs in dark.
- **Auctions and bidding tables:** use a normal Markdown table. If the header row starts with a seat (West / North / East / South), the table is styled as a centered auction:

  ```markdown
  | West | North | East | South |
  | --- | --- | --- | --- |
  | — | 1♠ | Pass | 2♥ |
  | Pass | 4♥ | Pass | Pass |
  ```

- **Hand diagrams:** copy the `<div class="hand-diagram">…</div>` block from `src/content/thoughts/interesting-hand-template.md` and replace the cards. Use `—` for a void. On phones the four hands stack into a 2×2 grid.
- **Checklists:** `- [ ] item` renders as a checkbox; use `- [x]` for checked.
- Standard Markdown also works: headings, **bold**, *italics*, lists, links, images, blockquotes (`> note`) and code.

## Deploying to Cloudflare Pages

### Option A: connect the GitHub repository (recommended, auto-deploys on every push)

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git** (in newer dashboards: **Import a repository**).
2. Authorize GitHub and select the `bridge-site` repository.
3. Build settings:
   - **Framework preset:** Astro (optional)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/` (leave default)
4. If the build complains about the Node.js version, add an environment variable **`NODE_VERSION` = `22`** under *Settings → Environment variables* (the repo's `.nvmrc` also requests Node 22).
5. Click **Save and Deploy**. Every push to `main` redeploys the site; other branches get preview URLs.

### Option B: direct upload

```bash
npm run build
npx wrangler pages deploy dist --project-name bridge-site
```

## Customizing the look

- Site name and tagline: `src/lib/sections.ts` (`SITE`).
- Section names and descriptions: `SECTIONS` in the same file.
- Colors and fonts: the `:root` variables at the top of `src/styles/global.css`.
