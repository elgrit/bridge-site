# Ethan's Bridge — personal bridge website

A clean, Markdown-driven website about bridge (the card game): notes and articles, bidding systems, and agreements in competition. Built with [Astro](https://astro.build), it outputs plain static files and is ready to host for free on **Cloudflare Pages**.

All content lives in easy-to-edit Markdown files under `src/content/`. Most pages that ship with the site are **generic templates**: fill them in with your own systems, hands and agreements. The Transfer Walsh system pages are generated from LaTeX notes (see below).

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
    notes/         Notes & Articles     (session recaps, interesting hands, reflections, technique articles)
    bidding/       Bidding Systems      (one folder per system)
      transfer-walsh/  Transfer Walsh with Scandinavian Majors (generated from LaTeX, see below)
      precision/       Precision (generated from LaTeX, see below)
    competition/   Agreement in Competition (guidelines and agreements for competitive situations, by category)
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
| `src/content/notes/` | `/notes/<file-name>/` | `title`, `description`, `kind` (`"Activity & Thoughts"` or `"Technique"`), `category` or `topic` (optional finer label), `date` (YYYY-MM-DD), `tags` (list), `draft` |
| `src/content/bidding/<system>/index.md` | `/bidding/<system>/` | `title` (system name), `summary`, `partners` (text or list), `order` (order on the Bidding Systems page), `draft` |
| `src/content/bidding/<system>/<section>.md` | `/bidding/<system>/<section>/` | `title`, `description`, `order` (order within the system), `draft` |
| `src/content/competition/` | `/competition/<file-name>/` | `title`, `description`, `category` (groups guides on `/competition/`), `order` (order of categories, guides and prev/next), `updated` (YYYY-MM-DD, optional), `draft` |

**To add a post or page:**

1. Copy an existing template in the right folder, e.g. `src/content/notes/session-recap-template.md` → `src/content/notes/2027-01-club-game.md`.
2. Edit the frontmatter (title, date, etc.) and write the content.
3. Save. In `npm run dev` the page updates immediately. The file name becomes the URL slug.

**To hide a page** without deleting it, set `draft: true` in its frontmatter. **To remove a template**, delete its file.

## Notes & Articles

`src/content/notes/` combines the former *Activity & Thoughts* and *Technique Articles* into one section.

- **`/notes/`** lists every entry newest first (by `date`; undated entries come last) with filter buttons at the top: **All**, **Activity & Thoughts** and **Technique**. The filter is remembered in the URL, e.g. `/notes/#technique`.
- **`/notes/<file-name>/`** shows one entry, with a `Notes & Articles / <Title>` breadcrumb.

| File | `kind` |
| --- | --- |
| `welcome.md`, `session-recap-template.md`, `interesting-hand-template.md` | `"Activity & Thoughts"` |
| `declarer-play-template.md`, `defense-and-carding-template.md`, `table-judgment-template.md` | `"Technique"` |

**To add a note or article**, copy the template closest to what you're writing, rename it, and set `kind` to `"Activity & Thoughts"` or `"Technique"` so it shows under the right filter. Add a `date` so it sorts correctly, and optionally a finer label with `category` (e.g. `Session Recap`) or `topic` (e.g. `Declarer Play`). If `kind` is omitted it defaults to `"Activity & Thoughts"`.

Old `/thoughts/` and `/articles/` URLs (and their subpages) redirect to `/notes/` through `public/_redirects`.

## Syncing bidding systems from the LaTeX notes

Two bidding systems are generated from the LaTeX system notes in `~/code/me/bridge/sysnotes/`. Those `.tex` files are the single source of truth: edit them there, then re-run the sync. Do not hand-edit the generated Markdown in `src/content/bidding/transfer-walsh/` or `src/content/bidding/precision/`, because the next sync overwrites it.

```bash
# 1. Convert the .tex files and copy any PDFs
npm run sync-tex

# 2. (optional) Recompile the PDFs first with pdflatex, then sync
npm run sync-tex -- --compile

# 3. Publish
git add -A && git commit -m "Sync bidding system notes" && git push
```

`npm run sync-tex` syncs every system below in one go.

### Transfer Walsh with Scandinavian Majors

- Reads `xw_swedish.tex` and follows its `\include{...}` list.
- Converts each included file to Markdown in `src/content/bidding/transfer-walsh/`:

  | LaTeX source | Markdown page | URL |
  | --- | --- | --- |
  | `xw_swedish_summary.tex` | `index.md` | `/bidding/transfer-walsh/` |
  | `xw_minor.tex` | `minor-openings.md` | `/bidding/transfer-walsh/minor-openings/` |
  | `major_swedish.tex` | `major-openings.md` | `/bidding/transfer-walsh/major-openings/` |
  | `notrump_swedish.tex` | `notrump.md` | `/bidding/transfer-walsh/notrump/` |
  | `other_swedish.tex` | `other-openings.md` | `/bidding/transfer-walsh/other-openings/` |
  | `xw_defense.tex` | `defense.md` | `/bidding/transfer-walsh/defense/` |

- Copies `xws.pdf` (or `xw_swedish.pdf` if `xws.pdf` is missing) to `public/pdfs/transfer-walsh.pdf`. The system page links to it with a **Download PDF** button, controlled by `pdf: "/pdfs/transfer-walsh.pdf"` in `index.md`.

### Precision

- Reads `arrecision.tex`. Its own body (the Summary table and NT ladder) becomes the overview page, and each `\include{...}` file becomes a section in `src/content/bidding/precision/`:

  | LaTeX source | Markdown page | URL |
  | --- | --- | --- |
  | `arrecision.tex` (summary) | `index.md` | `/bidding/precision/` |
  | `arrecision_1C.tex` | `strong-one-club.md` | `/bidding/precision/strong-one-club/` |
  | `arrecision_1D.tex` | `one-diamond.md` | `/bidding/precision/one-diamond/` |
  | `arrecision_1M.tex` | `one-major.md` | `/bidding/precision/one-major/` |
  | `arrecision_1N.tex` | `one-notrump.md` | `/bidding/precision/one-notrump/` |
  | `arrecision_2N.tex` | `two-notrump.md` | `/bidding/precision/two-notrump/` |
  | `arrecision_2X.tex` | `other-opens.md` | `/bidding/precision/other-opens/` |
  | `arrecision_slam.tex` | `slam-methods.md` | `/bidding/precision/slam-methods/` |
  | `arrecision_def.tex` | `defensive-bidding.md` | `/bidding/precision/defensive-bidding/` |

- If `arrecision.pdf` exists in the notes folder (or `--compile` builds it), it is copied to `public/pdfs/precision.pdf` and the Precision page shows a **Download PDF** button. Without that PDF, no button is shown.
- Text highlighted in cyan in the LaTeX (`\textcolor{cyan}{...}`) stays highlighted, table captions appear under their tables, and cross-references (`\ref`, `\hyperref`) become links between the Precision pages.

### Both systems

- Suit macros (`\clb`, `\dmd`, `\hrt`, `\spd`), `\nt`, superscripts, arrows, tables, lists, bold/italic and comments are converted automatically. The script warns about any LaTeX command it does not recognize and exits with an error if raw LaTeX is left in the output.
- The list of systems and the file-to-page mapping live in the `SYSTEMS` array at the top of `scripts/sync-tex.mjs`.

The default source folder is `../bridge/sysnotes`, next to this project. To use another folder:

```bash
npm run sync-tex -- --source /path/to/sysnotes
```

`--compile` runs `pdflatex` twice on each system's main file before syncing (`xw_swedish.pdf` is also copied to `xws.pdf`). If `pdflatex` is not installed, it is skipped and the existing PDFs are used.

Old `/bidding/system-a/` URLs redirect to `/bidding/transfer-walsh/`, and old `/bidding/system-b/` URLs redirect to `/bidding/precision/`, through `public/_redirects`.

## Managing multiple bidding systems

Each bidding system is a folder under `src/content/bidding/`. The folder name becomes the URL: `src/content/bidding/two-over-one/` is served at `/bidding/two-over-one/`.

```
src/content/bidding/
  transfer-walsh/
    index.md                 overview of the system (name, summary, pdf)
    minor-openings.md
    major-openings.md
    notrump.md
    other-openings.md
    defense.md
  precision/
    index.md                 overview of the system (summary table)
    strong-one-club.md
    one-diamond.md
    one-major.md
    one-notrump.md
    two-notrump.md
    other-opens.md
    slam-methods.md
    defensive-bidding.md
```

- **`/bidding/`** lists all systems, with each system's name, summary, partners tag, section count and quick links to its sections.
- **`/bidding/<system>/`** shows the system's `index.md` overview and an ordered list of its sections.
- **`/bidding/<system>/<section>/`** shows one section, with breadcrumbs (`Bidding Systems / <System> / <Section>`) and previous/next links within that system.

**To add a new bidding system**, copy an existing system folder and rename the copy:

```bash
cp -R src/content/bidding/precision src/content/bidding/my-new-system
```

Then edit `index.md` in the new folder (change `title`, `summary`, `partners` and `order`) and fill in or delete section files. Use lowercase folder names with hyphens and no spaces.

**To add a section** to a system, create a new Markdown file in that system's folder, e.g. `src/content/bidding/precision/notrump-structure.md`. It appears automatically; set `order` to control where it sits in the list.

**To hide a whole system**, set `draft: true` in its `index.md`. To hide one section, set `draft: true` in that section's file.

**To rename a system**, change `title` in its `index.md` (display name) and/or rename the folder (URL).

Keep every system's files inside its own folder; Markdown files placed directly in `src/content/bidding/` are ignored.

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

### Full deal diagrams (`bridge-deal`)

To show a whole deal (four hands, board, dealer, vulnerability, auction, contract and lead), add a fenced code block labelled `bridge-deal`. Each line is `field: value`; lines starting with `#` are comments.

````markdown
```bridge-deal
board: 7
dealer: South
vul: NS
scoring: Matchpoints
contract: 4♠
declarer: South
lead: ♥K

north: S: KQJ4  H: 852  D: A73   C: QJ6
east:  S: 7     H: KQJ  D: KQJ9  C: 98742
south: S: A986532  H: A  D: 65  C: AK5
west:  S: 10    H: 1097643  D: 10842  C: 103

auction:
  1♠ 2♥ 3♠ Pass
  4♠ Pass Pass Pass
```
````

| Field | Meaning |
| --- | --- |
| `board` | Board number shown in the centre compass. |
| `dealer` | `North`, `East`, `South`, `West` (or `N`/`E`/`S`/`W`). The dealer's side of the compass is outlined in gold, and the auction starts in the dealer's column. |
| `vul` | `None`, `NS`, `EW` or `Both`. Vulnerable sides get red bars on the compass; others are white. |
| `scoring` | Optional, e.g. `Matchpoints` or `IMPs`. |
| `contract`, `declarer`, `lead`, `result` | Optional summary bar above the diagram, e.g. `contract: 4♠`, `declarer: South`, `lead: ♥K`, `result: +1`. |
| `north`, `east`, `south`, `west` | The four hands (see formats below). |
| `hide` | Comma-separated hands to cover, e.g. `hide: north, east`. A **Reveal all hands** button appears under the diagram. |
| `hcp` | `hcp: off` hides the automatic high-card point count under each hand. |
| `title` | Optional caption above the diagram. |
| `auction` | Optional. List the calls in bidding order starting with the dealer, on one line or several. Separate calls with spaces, or use `|` between rounds. |

**Hand formats** (all equivalent):

- Suit letters: `S: KQJ4  H: 852  D: A73  C: QJ6`
- Suit symbols: `♠ KQJ4  ♥ 852  ♦ A73  ♣ QJ6`
- Dot-separated, spades first: `KQJ4.852.A73.QJ6`

Use `10` or `T` for the ten, and `-` or `—` for a void. HCP (A=4, K=3, Q=2, J=1) is calculated automatically.

**Auction calls:** `1♠`–`7NT` (suit symbols, or letters `1S`, `1H`, `1D`, `1C`, `1NT`), `Pass` (or `P`), `X`/`Dbl`, `XX`/`Rdbl`. Add `*` after a call to mark it as alerted, and optionally a note: `2♦*transfer`. Notes are listed under the auction.

**Checks:** the diagram warns (in a red box on the page) if a hand doesn't have 13 cards, a card appears twice, or a field isn't recognised.

A working example is in `src/content/notes/sample-deal-opening-lead.md`.

- **Hand diagrams:** copy the `<div class="hand-diagram">…</div>` block from `src/content/notes/interesting-hand-template.md` and replace the cards. Use `—` for a void. On phones the four hands stack into a 2×2 grid.
- **Checklists:** `- [ ] item` renders as a checkbox; use `- [x]` for checked.
- Standard Markdown also works: headings, **bold**, *italics*, lists, links, images, blockquotes (`> note`) and code.

## Agreement in Competition

`src/content/competition/` holds guidelines, principles and agreements for competitive situations. Competitive auctions are too numerous to list one by one, so the guides are grouped into categories, each built around sound philosophy, guiding principles and common tactics.

- **`/competition/`** explains this goal and lists the guides grouped by `category`.
- **`/competition/<file-name>/`** shows one guide, with breadcrumbs and previous/next links across the section (in `order`).

The starter guides are:

| File | Category | Order |
| --- | --- | --- |
| `guiding-principles.md` | Philosophy & Core Principles | 1 |
| `doubles-in-competition.md` | Doubles & Redoubles | 2 |
| `when-they-intervene.md` | After Our Opening | 3 |
| `balancing-and-reopening.md` | Balancing & Reopening | 4 |
| `high-level-decisions.md` | High-Level Competition | 5 |

Each template is laid out as **Philosophy / Guiding Principle**, **Default Rules**, **Common Situations** (with auction tables) and **Exceptions**.

**To add a guide**, copy an existing file in `src/content/competition/`, rename it (lowercase, hyphens), and set its frontmatter:

```bash
cp src/content/competition/doubles-in-competition.md src/content/competition/lebensohl-situations.md
```

- Set `category` to the category it belongs to. Use exactly the same spelling as an existing category to add it there.
- Set `order` to control where it appears. Categories are listed in the order of their lowest-numbered guide, so a new category gets its own heading automatically; give its first guide an `order` that places it where you want.

**To rename a category**, change `category` in every guide that uses it. **To hide a guide**, set `draft: true`.

Old `/agreements/` URLs redirect to `/competition/` through `public/_redirects`, which Cloudflare Pages reads automatically.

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
