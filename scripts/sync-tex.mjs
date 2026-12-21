#!/usr/bin/env node
// Sync Ethan's LaTeX system notes into Markdown subpages under src/content/bidding/,
// and copy each system's PDF when one exists.
//
//   transfer-walsh  <- xw_swedish.tex + its \include files
//   precision       <- arrecision.tex (summary) + its \include files
//
//   npm run sync-tex                          # source: ../bridge/sysnotes
//   npm run sync-tex -- --source <path>       # different source folder
//   npm run sync-tex -- --compile             # run pdflatex first, then copy xw_swedish.pdf -> xws.pdf

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
let source = path.resolve(ROOT, '../bridge/sysnotes');
let compile = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--source') source = path.resolve(process.cwd(), args[++i]);
  else if (args[i].startsWith('--source=')) source = path.resolve(process.cwd(), args[i].slice(9));
  else if (args[i] === '--compile') compile = true;
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: npm run sync-tex -- [--source <dir>] [--compile]');
    process.exit(0);
  } else {
    console.error('Unknown argument: ' + args[i]);
    process.exit(1);
  }
}

// Systems to sync. Each main .tex is read for its \include/\input list.
// indexFrom: 'include' = the include mapped to index.md becomes the overview;
//            'main'    = the body of the main file itself (before/around the includes) becomes the overview.
const SYSTEMS = [
  {
    slug: 'transfer-walsh',
    main: 'xw_swedish.tex',
    title: 'Transfer Walsh with Scandinavian Majors',
    summary: 'Strong notrumps and 2-over-1 game force, with transfer responses over the 1\u2663 opening. Overview of opening bids, keycard asking, doubles and cuebids.',
    order: 1,
    indexFrom: 'include',
    pdfNames: ['xws.pdf', 'xw_swedish.pdf'],
    compiledPdf: 'xw_swedish.pdf',
    copyCompiledTo: 'xws.pdf',
    files: {
      xw_swedish_summary: { out: 'index.md', order: 1 },
      xw_minor: { out: 'minor-openings.md', title: 'Minor Openings', order: 1 },
      major_swedish: { out: 'major-openings.md', title: 'Major Openings', order: 2 },
      notrump_swedish: { out: 'notrump.md', title: 'Notrump Openings', order: 3 },
      other_swedish: { out: 'other-openings.md', title: 'Other Openings', order: 4 },
      xw_defense: { out: 'defense.md', title: 'Defense: Leads, Carding & Defensive Bidding', order: 5 },
    },
  },
  {
    slug: 'precision',
    main: 'arrecision.tex',
    title: 'Precision',
    summary: 'Precision system notes: strong 1\u2663, 1\u2666, major, notrump and weak openings, slam methods and defensive bidding.',
    order: 2,
    indexFrom: 'main',
    pdfNames: ['arrecision.pdf'],
    compiledPdf: 'arrecision.pdf',
    files: {
      arrecision_1C: { out: 'strong-one-club.md', title: 'Strong One Club', order: 1 },
      arrecision_1D: { out: 'one-diamond.md', title: 'One Diamond', order: 2 },
      arrecision_1M: { out: 'one-major.md', title: 'One Major', order: 3 },
      arrecision_1N: { out: 'one-notrump.md', title: 'One Notrump', order: 4 },
      arrecision_2N: { out: 'two-notrump.md', title: 'Two Notrump', order: 5 },
      arrecision_2X: { out: 'other-opens.md', title: 'Other Opens', order: 6 },
      arrecision_slam: { out: 'slam-methods.md', title: 'Slam Methods', order: 7 },
      arrecision_def: { out: 'defensive-bidding.md', title: 'Defensive Bidding', order: 8 },
    },
  },
];

const warnings = [];
const warn = (m) => { warnings.push(m); };

const SUIT = { clb: '\u2663', dmd: '\u2666', hrt: '\u2665', spd: '\u2660' };

function stripComments(tex) {
  return tex
    .split(/\r?\n/)
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '%') {
          let bs = 0;
          for (let k = i - 1; k >= 0 && line[k] === '\\'; k--) bs++;
          if (bs % 2 === 0) return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

function readGroup(s, i) {
  if (s[i] !== '{') return [null, i];
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{' && s[j - 1] !== '\\') depth++;
    else if (s[j] === '}' && s[j - 1] !== '\\') {
      depth--;
      if (depth === 0) return [s.slice(i + 1, j), j + 1];
    }
  }
  return [s.slice(i + 1), s.length];
}

function skipSpaces(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++;
  return i;
}

const SUP = { '*': '\u2217', '+': '\u207A', '-': '\u207B', '\u2212': '\u207B', '=': '\u207C', '(': '\u207D', ')': '\u207E' };
const SUPDIG = '\u2070\u00B9\u00B2\u00B3\u2074\u2075\u2076\u2077\u2078\u2079';

function superscript(inner) {
  const t = inner.replace(/\$/g, '').replace(/\\-/g, '\u2212').trim();
  if (t && [...t].every((c) => c in SUP || /\d/.test(c))) {
    return [...t].map((c) => SUP[c] ?? SUPDIG[+c]).join('');
  }
  return '<sup>' + t + '</sup>';
}

function mathToText(m) {
  let t = m.trim();
  t = t.replace(/\\Rightarrow/g, '\u21D2').replace(/\\rightarrow/g, '\u2192').replace(/\\to\b/g, '\u2192');
  t = t.replace(/\\leq?(?![a-zA-Z])/g, '\u2264').replace(/\\geq?(?![a-zA-Z])/g, '\u2265').replace(/\\approx\b/g, '\u2248');
  t = t.replace(/\\neq?(?![a-zA-Z])/g, '\u2260').replace(/\\times\b/g, '\u00D7').replace(/\\pm\b/g, '\u00B1');
  t = t.replace(/\\--/g, '\u2013').replace(/\\-/g, '');
  t = t.replace(/\\ /g, ' ');
  if (/\\[a-zA-Z]+/.test(t)) warn('unknown math: $' + m + '$');
  return t;
}

// Cross-references within a system: label -> { href, text }
let REFS = {};
function anchorId(label) {
  return 'ref-' + label.trim().replace(/[^A-Za-z0-9_-]+/g, '-');
}
function refLink(label, text) {
  const t = REFS[label];
  const shown = (text ?? '').trim() || t?.text || label;
  if (!t) { warn('unresolved reference: ' + label); return shown; }
  return '[' + shown + '](' + t.href + '#' + anchorId(label) + ')';
}

function inline(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      if (s[i + 1] === '\\') {
        let j = i + 2;
        if (s[j] === '*') j++;
        if (s[j] === '[') j = s.indexOf(']', j) + 1;
        out += '<br>';
        i = j;
        continue;
      }
      const m = s.slice(i + 1).match(/^[a-zA-Z]+\*?/);
      if (!m) {
        const nx = s[i + 1];
        if (nx === '&' || nx === '%' || nx === '_' || nx === '#' || nx === '$' || nx === '{' || nx === '}') out += nx;
        else if (nx === '-') out += '';
        else if (nx === ' ' || nx === ',' || nx === ';' || nx === ':') out += ' ';
        else out += nx ?? '';
        i += 2;
        continue;
      }
      const cmd = m[0];
      let j = i + 1 + cmd.length;
      if (SUIT[cmd]) { out += SUIT[cmd]; i = j; continue; }
      switch (cmd) {
        case 'nt': out += '<strong>N</strong>'; i = j; continue;
        case 'Rightarrow': out += '\u21D2'; i = j; continue;
        case 'rightarrow': case 'to': out += '\u2192'; i = j; continue;
        case 'le': case 'leq': out += '\u2264'; i = j; continue;
        case 'ge': case 'geq': out += '\u2265'; i = j; continue;
        case 'approx': out += '\u2248'; i = j; continue;
        case 'ne': case 'neq': out += '\u2260'; i = j; continue;
        case 'times': out += '\u00D7'; i = j; continue;
        case 'nobreakdash':
          if (s[j] === '-' && s[j + 1] === '-') { out += '\u2013'; j += 2; }
          else if (s[j] === '-') { j += 1; out += '-'; }
          i = j; continue;
        case 'ldots': case 'dots': out += '\u2026'; i = j; continue;
        case 'textsuperscript': {
          j = skipSpaces(s, j);
          if (s[j] === '{') {
            const [g, k] = readGroup(s, j);
            out += superscript(inline(g));
            i = k;
          } else {
            out += superscript(s[j] ?? '');
            i = j + 1;
          }
          continue;
        }
        case 'textbf': case 'textit': case 'emph': case 'textrm': case 'textsf': case 'texttt': case 'textsc': {
          j = skipSpaces(s, j);
          const [g, k] = readGroup(s, j);
          const inner = inline(g ?? '').trim();
          if (cmd === 'textbf') out += '<strong>' + inner + '</strong>';
          else if (cmd === 'textit' || cmd === 'emph') out += '<em>' + inner + '</em>';
          else out += inner;
          i = k;
          continue;
        }
        case 'label': {
          const [g, k] = readGroup(s, skipSpaces(s, j));
          out += '<span id="' + anchorId(g ?? '') + '"></span>';
          i = k;
          continue;
        }
        case 'vspace': case 'hspace': case 'index': {
          j = skipSpaces(s, j);
          if (s[j] === '[') j = s.indexOf(']', j) + 1;
          const [, k] = readGroup(s, j);
          i = k;
          continue;
        }
        case 'href': {
          const [u, k1] = readGroup(s, skipSpaces(s, j));
          const [t, k2] = readGroup(s, skipSpaces(s, k1));
          out += '[' + inline(t ?? '') + '](' + u + ')';
          i = k2;
          continue;
        }
        case 'url': {
          const [u, k] = readGroup(s, skipSpaces(s, j));
          out += '<' + u + '>';
          i = k;
          continue;
        }
        case 'newline': out += '<br>'; i = j; continue;
        case 'textbullet': out += '\u2022'; i = j; continue;
        case 'bf': case 'textbf': {
          let k0 = skipSpaces(s, j);
          if (s[k0] === '{') {
            const [g, k] = readGroup(s, k0);
            out += '<strong>' + inline(g ?? '').trim() + '</strong>';
            i = k;
          } else { i = j; }
          continue;
        }
        case 'it': case 'em': {
          let k0 = skipSpaces(s, j);
          if (s[k0] === '{') {
            const [g, k] = readGroup(s, k0);
            out += '<em>' + inline(g ?? '').trim() + '</em>';
            i = k;
          } else { i = j; }
          continue;
        }
        case 'textcolor': case 'color': {
          j = skipSpaces(s, j);
          if (s[j] === '[') j = s.indexOf(']', j) + 1;
          const [col, k1] = readGroup(s, skipSpaces(s, j));
          if (cmd === 'color') { i = k1; continue; }
          const [g, k2] = readGroup(s, skipSpaces(s, k1));
          const inner = inline(g ?? '');
          const cls = 'tc-' + String(col ?? '').replace(/[^a-zA-Z]/g, '').toLowerCase();
          out += inner.trim() ? '<span class="' + cls + '">' + inner + '</span>' : inner;
          i = k2;
          continue;
        }
        case 'hyperref': {
          j = skipSpaces(s, j);
          let label = null;
          if (s[j] === '[') { const e = s.indexOf(']', j); label = s.slice(j + 1, e).trim(); j = e + 1; }
          const [g, k] = readGroup(s, skipSpaces(s, j));
          const text = inline(g ?? '');
          out += label ? refLink(label, text) : text;
          i = k;
          continue;
        }
        case 'ref': case 'autoref': case 'pageref': {
          const [g, k] = readGroup(s, skipSpaces(s, j));
          out += refLink((g ?? '').trim(), null);
          i = k;
          continue;
        }
        case 'caption': {
          const [g, k] = readGroup(s, skipSpaces(s, j));
          const text = tidy(inline(g ?? ''));
          if (text) out += '\n\n<em class="caption">' + text + '</em>\n\n';
          i = k;
          continue;
        }
        case 'maketitle': case 'tableofcontents': case 'printindex':
          i = j; continue;
        case 'newpage': case 'clearpage': case 'noindent': case 'centering': case 'hfill': case 'par':
        case 'smallskip': case 'medskip': case 'bigskip': case 'protect':
          i = j; continue;
        default:
          warn('unknown command \\' + cmd);
          out += '\\' + cmd;
          i = j;
          continue;
      }
    }
    if (c === '$') {
      const end = s.indexOf('$', i + 1);
      if (end === -1) { i++; continue; }
      out += mathToText(s.slice(i + 1, end));
      i = end + 1;
      continue;
    }
    if (c === '{') {
      const [g, k] = readGroup(s, i);
      const fm = g.match(/^\s*\\(bf|it|em|sc|tt|sf|rm|sl)(?![a-zA-Z])\s?/);
      if (fm) {
        const rest = g.slice(fm[0].length);
        const inner = inline(rest).trim();
        if (!inner) { i = k; continue; }
        const lead = /^\s/.test(rest) || /\s$/.test(out) || out === '' ? '' : '';
        if (fm[1] === 'bf') out += '<strong>' + inner + '</strong>';
        else if (fm[1] === 'it' || fm[1] === 'em' || fm[1] === 'sl') out += '<em>' + inner + '</em>';
        else out += inner;
        void lead;
      } else {
        out += inline(g);
      }
      i = k;
      continue;
    }
    if (c === '}') { i++; continue; }
    if (c === '~') { out += ' '; i++; continue; }
    out += c;
    i++;
  }
  out = out.replace(/``/g, '\u201C').replace(/''/g, '\u201D');
  // straight double quotes -> curly, but never inside generated HTML tags/attributes
  out = out.split(/(<[^>]*>)/).map((part) => (part.startsWith('<') ? part : part.replace(/"/g, '\u201D'))).join('');
  return out;
}

function tidy(s) {
  let t = s.replace(/[ \t]+/g, ' ');
  t = t.replace(/ *<br> */g, '<br>');
  t = t.replace(/(<br>)+$/g, '').replace(/^(<br>)+/g, '');
  return t.trim();
}

function cell(s) {
  return tidy(s).replace(/\|/g, '\\|');
}

function splitRows(body) {
  const rows = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '{') depth++;
    if (c === '}') depth--;
    if (c === '\\' && body[i + 1] === '\\' && depth === 0) {
      rows.push(cur);
      cur = '';
      i++;
      continue;
    }
    cur += c;
  }
  if (cur.trim()) rows.push(cur);
  return rows;
}

function splitCells(row) {
  const cells = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (c === '{') depth++;
    if (c === '}') depth--;
    if (c === '&' && depth === 0 && row[i - 1] !== '\\') { cells.push(cur); cur = ''; continue; }
    cur += c;
  }
  cells.push(cur);
  return cells;
}

function convertTabular(spec, body) {
  const cols = (spec.match(/[lcr]/g) || []).length || 1;
  const rows = splitRows(body)
    .map((r) => r.replace(/\\hline/g, '').replace(/\\cline\{[^}]*\}/g, ''))
    .filter((r) => r.replace(/&/g, '').trim() !== '')
    .map((r) => {
      const cs = splitCells(r.replace(/\s*\n\s*/g, ' ')).map((x) => cell(inline(x)));
      while (cs.length < cols) cs.push('');
      return cs;
    });
  if (!rows.length) return '';
  const lines = [];
  lines.push('| ' + Array(cols).fill(' ').join(' | ') + ' |');
  lines.push('| ' + Array(cols).fill('---').join(' | ') + ' |');
  for (const r of rows) lines.push('| ' + r.join(' | ') + ' |');
  return lines.join('\n');
}

function findEnv(s, env, from = 0) {
  const b = '\\begin{' + env + '}';
  const e = '\\end{' + env + '}';
  const start = s.indexOf(b, from);
  if (start === -1) return null;
  let depth = 0;
  let i = start;
  while (i < s.length) {
    const nb = s.indexOf(b, i);
    const ne = s.indexOf(e, i);
    if (ne === -1) return null;
    if (nb !== -1 && nb < ne) { depth++; i = nb + b.length; }
    else {
      depth--;
      if (depth === 0) return { start, bodyStart: start + b.length, bodyEnd: ne, end: ne + e.length };
      i = ne + e.length;
    }
  }
  return null;
}

function convertBlocks(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const m = s.slice(i).match(/\\begin\{([a-zA-Z*]+)\}/);
    if (!m) { out += convertText(s.slice(i)); break; }
    const envStart = i + m.index;
    out += convertText(s.slice(i, envStart));
    const env = m[1];
    const found = findEnv(s, env, envStart);
    if (!found) { out += convertText(s.slice(envStart)); break; }
    let body = s.slice(found.bodyStart, found.bodyEnd);
    if (env === 'table' || env === 'center' || env === 'quote' || env === 'quotation') {
      // drop optional [!htbp]
      body = body.replace(/^\s*\[[^\]]*\]/, '');
      out += '\n\n' + convertBlocks(body) + '\n\n';
    } else if (env === 'tabular' || env === 'tabular*') {
      let k = skipSpaces(body, 0);
      if (env === 'tabular*') { const [, kk] = readGroup(body, k); k = skipSpaces(body, kk); }
      if (body[k] === '[') k = body.indexOf(']', k) + 1;
      const [spec, after] = readGroup(body, k);
      out += '\n\n' + convertTabular(spec ?? 'l', body.slice(after)) + '\n\n';
    } else if (env === 'itemize' || env === 'enumerate') {
      out += '\n\n' + convertList(body, env === 'enumerate') + '\n\n';
    } else {
      warn('unknown environment ' + env);
      out += '\n\n' + convertBlocks(body) + '\n\n';
    }
    i = found.end;
  }
  return out;
}

function convertList(body, ordered) {
  const parts = body.split(/\\item\b/);
  const items = parts.slice(1).map((p) => {
    let t = p;
    const lead = t.match(/^\s*\[/);
    if (lead) {
      let depth = 0;
      for (let q = lead[0].length - 1; q < t.length; q++) {
        if (t[q] === '[') depth++;
        else if (t[q] === ']') { depth--; if (depth === 0) { t = t.slice(q + 1); break; } }
      }
    }
    t = convertBlocks(t).trim().replace(/\s*\n\s*/g, ' ');
    return t;
  });
  return items.map((t, idx) => (ordered ? idx + 1 + '. ' : '- ') + t).join('\n');
}

function convertText(s) {
  const tokens = [];
  let i = 0;
  let buf = '';
  const flush = () => { if (buf) { tokens.push({ type: 'text', value: buf }); buf = ''; } };
  while (i < s.length) {
    const m = s[i] === '\\' ? s.slice(i).match(/^\\(subsection|section|subsubsection|paragraph|subparagraph)\*?/) : null;
    if (m) {
      let j = skipSpaces(s, i + m[0].length);
      if (s[j] === '{') {
        const [g, k] = readGroup(s, j);
        flush();
        tokens.push({ type: 'heading', level: m[1], value: g });
        i = k;
        continue;
      }
    }
    buf += s[i];
    i++;
  }
  flush();

  let out = '';
  for (const t of tokens) {
    if (t.type === 'text') {
      out += convertParagraphs(t.value);
    } else {
      const title = tidy(inline(t.value)).replace(/[:\s]+$/, '');
      if (t.level === 'section' || t.level === 'subsection') out += '\n\n## ' + title + '\n\n';
      else if (t.level === 'subsubsection' || t.level === 'paragraph') out += '\n\n### ' + title + '\n\n';
      else out += '\n\n<strong>' + title + '.</strong> ';
    }
  }
  return out;
}

function convertParagraphs(s) {
  // A \subparagraph heading is emitted inline ("**title.** "), so split paragraphs only on blank lines,
  // but keep run-in headings attached to the following paragraph.
  const paras = s.split(/\n\s*\n/);
  const res = [];
  for (const p of paras) {
    const joined = p.replace(/\s*\n\s*/g, ' ');
    const t = tidy(inline(joined));
    if (!t) continue;
    res.push(t);
  }
  return res.length ? '\n\n' + res.join('\n\n') + '\n\n' : '';
}

export function latexToMarkdown(tex) {
  let s = stripComments(tex);
  const bd = s.indexOf('\\begin{document}');
  if (bd !== -1) s = s.slice(bd + '\\begin{document}'.length);
  const ed = s.indexOf('\\end{document}');
  if (ed !== -1) s = s.slice(0, ed);
  let md = convertBlocks(s);
  // attach run-in subparagraph headings to the paragraph that follows
  md = md.replace(/(<\/strong>) \n\n+/g, '$1 ');
  md = md.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  return md;
}

function firstSubsectionTitle(tex) {
  const m = stripComments(tex).match(/\\subsection\*?\{([^}]*)\}/);
  return m ? tidy(inline(m[1])) : null;
}

function compileSystem(sys) {
  console.log('Compiling ' + sys.main + ' with pdflatex\u2026');
  for (let pass = 1; pass <= 2; pass++) {
    const r = spawnSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', sys.main], { cwd: source, encoding: 'utf8' });
    if (r.status !== 0) {
      console.error(r.stdout?.split('\n').slice(-30).join('\n'));
      console.error('pdflatex failed on ' + sys.main + ' (pass ' + pass + ').');
      process.exit(1);
    }
  }
  if (sys.copyCompiledTo) {
    const built = path.join(source, sys.compiledPdf);
    if (fs.existsSync(built)) {
      fs.copyFileSync(built, path.join(source, sys.copyCompiledTo));
      console.log('Copied ' + sys.compiledPdf + ' -> ' + sys.copyCompiledTo);
    }
  }
}

/** Body of a main file with its \include/\input lines removed (used when the main file holds the overview). */
function mainBodyWithoutIncludes(tex) {
  return tex.replace(/^[ \t]*\\(?:include|input)\{[^}]+\}.*$/gm, '');
}

function pageHref(sys, out) {
  return out === 'index.md' ? '/bidding/' + sys.slug + '/' : '/bidding/' + sys.slug + '/' + out.replace(/\.md$/, '') + '/';
}

/** Map every \label in the system to the page that contains it and a readable name (nearest caption or heading). */
function collectRefs(sys, pages) {
  REFS = {};
  for (const pg of pages) {
    const tex = stripComments(pg.tex);
    const marks = [];
    for (const m of tex.matchAll(/\\caption\{((?:[^{}]|\{[^{}]*\})*)\}/g)) marks.push({ i: m.index, text: m[1] });
    for (const m of tex.matchAll(/\\(?:section|subsection|subsubsection|paragraph)\*?\{((?:[^{}]|\{[^{}]*\})*)\}/g)) marks.push({ i: m.index, text: m[1] });
    marks.sort((a, b) => a.i - b.i);
    for (const m of tex.matchAll(/\\label\{([^}]+)\}/g)) {
      const label = m[1].trim();
      let best = null;
      for (const mk of marks) {
        if (mk.i < m.index + 200 && (!best || Math.abs(mk.i - m.index) < Math.abs(best.i - m.index))) best = mk;
      }
      // prefer a caption that follows closely (labels of tables come right after \caption or before it)
      const capAfter = marks.find((mk) => mk.i >= m.index - 200 && mk.i <= m.index + 200 && /^/.test(mk.text));
      void capAfter;
      const text = best ? tidy(inline(best.text)).replace(/[:\s]+$/, '') : pg.title;
      REFS[label] = { href: pg.href, text };
    }
  }
}

function syncSystem(sys, pdflatexAvailable) {
  const mainPath = path.join(source, sys.main);
  if (!fs.existsSync(mainPath)) {
    console.warn('Skipping ' + sys.slug + ': ' + sys.main + ' not found in ' + source);
    return 0;
  }
  if (compile && pdflatexAvailable) compileSystem(sys);

  const mainRaw = fs.readFileSync(mainPath, 'utf8');
  const mainTex = stripComments(mainRaw);
  const includes = [...mainTex.matchAll(/\\(?:include|input)\{([^}]+)\}/g)].map((m) => m[1].replace(/\.tex$/, ''));
  if (!includes.length) {
    console.error('No \\include{...} found in ' + sys.main);
    process.exit(1);
  }

  const outDir = path.join(ROOT, 'src/content/bidding', sys.slug);
  const pdfOut = path.join(ROOT, 'public/pdfs', sys.slug + '.pdf');
  const pdfUrl = '/pdfs/' + sys.slug + '.pdf';

  // pages: overview + one per include, ordered strictly by \include order in the main .tex
  const pages = [];
  let sectionOrder = 1;
  if (sys.indexFrom === 'main') {
    pages.push({ name: sys.main.replace(/\.tex$/, ''), tex: mainBodyWithoutIncludes(mainRaw), out: 'index.md', order: sys.order, isIndex: true });
  }
  for (const name of includes) {
    const texPath = path.join(source, name + '.tex');
    if (!fs.existsSync(texPath)) { warn('missing include: ' + texPath); continue; }
    const map = sys.files[name] ?? { out: name.replace(/_/g, '-') + '.md' };
    if (sys.indexFrom !== 'main' && map.out === 'index.md') {
      pages.push({ name, tex: fs.readFileSync(texPath, 'utf8'), out: 'index.md', order: sys.order, isIndex: true });
    } else {
      pages.push({ name, tex: fs.readFileSync(texPath, 'utf8'), out: map.out, order: sectionOrder++, title: map.title, isIndex: false });
    }
  }
  for (const pg of pages) {
    pg.href = pageHref(sys, pg.out);
    if (!pg.title) pg.title = pg.isIndex ? sys.title : (firstSectionTitle(pg.tex) ?? pg.name);
  }
  collectRefs(sys, pages);

  // PDF
  const pdfSrc = sys.pdfNames.map((f) => path.join(source, f)).find((pth) => fs.existsSync(pth));
  if (pdfSrc) {
    fs.mkdirSync(path.dirname(pdfOut), { recursive: true });
    fs.copyFileSync(pdfSrc, pdfOut);
  }
  const hasPdf = !!pdfSrc || fs.existsSync(pdfOut);

  console.log('\n[' + sys.slug + '] from ' + sys.main);
  fs.mkdirSync(outDir, { recursive: true });
  const written = new Set();
  let leftovers = 0;
  for (const pg of pages) {
    let body = latexToMarkdown(pg.tex);
    // Drop a leading heading that just repeats the page title (e.g. \section{Strong One Club}).
    if (!pg.isIndex) {
      const h = body.match(/^## (.+)\n/);
      if (h && h[1].replace(/<[^>]+>/g, '').trim().toLowerCase() === pg.title.toLowerCase()) body = body.slice(h[0].length).replace(/^\n+/, '');
    }
    let fm;
    if (pg.isIndex) {
      fm = ['---', 'title: ' + JSON.stringify(sys.title), 'summary: ' + JSON.stringify(sys.summary), 'order: ' + sys.order];
      if (hasPdf) fm.push('pdf: ' + JSON.stringify(pdfUrl));
      fm.push('draft: false', '---');
    } else {
      fm = ['---', 'title: ' + JSON.stringify(pg.title), 'order: ' + pg.order, 'draft: false', '---'];
    }
    const content = fm.join('\n') + '\n\n' + '<!-- Generated by npm run sync-tex from ' + pg.name + '.tex. Edit the .tex source, then re-run the sync. -->\n\n' + body;
    fs.writeFileSync(path.join(outDir, pg.out), content);
    written.add(pg.out);
    console.log('  ' + pg.name + '.tex -> src/content/bidding/' + sys.slug + '/' + pg.out);
  }
  for (const f of fs.readdirSync(outDir)) {
    if (f.endsWith('.md') && !written.has(f)) {
      const c = fs.readFileSync(path.join(outDir, f), 'utf8');
      if (c.includes('Generated by npm run sync-tex')) {
        fs.unlinkSync(path.join(outDir, f));
        console.log('  removed stale ' + f);
      }
    }
  }
  if (pdfSrc) console.log('  ' + path.basename(pdfSrc) + ' -> public/pdfs/' + sys.slug + '.pdf');
  else console.log('  no PDF (' + sys.pdfNames.join(' / ') + ') found; ' + (hasPdf ? 'keeping existing public/pdfs/' + sys.slug + '.pdf' : 'no PDF download link'));

  for (const f of written) {
    const c = fs.readFileSync(path.join(outDir, f), 'utf8');
    const hits = c.match(/\\[a-zA-Z]+|\\[^a-zA-Z\s|]|\$/g);
    if (hits) {
      leftovers += hits.length;
      console.warn('  leftover LaTeX in ' + sys.slug + '/' + f + ': ' + [...new Set(hits)].join(' '));
    }
  }
  return leftovers;
}

function firstSectionTitle(tex) {
  const m = stripComments(tex).match(/\\(?:section|subsection)\*?\{((?:[^{}]|\{[^{}]*\})*)\}/);
  return m ? tidy(inline(m[1].replace(/\\centering/, ''))) : null;
}

function main() {
  if (!fs.existsSync(source)) {
    console.error('Source folder not found: ' + source + '\nUse --source <dir> to point at the folder containing the .tex files.');
    process.exit(1);
  }
  let pdflatexAvailable = false;
  if (compile) {
    pdflatexAvailable = !spawnSync('pdflatex', ['--version'], { encoding: 'utf8' }).error;
    if (!pdflatexAvailable) console.warn('pdflatex not found; skipping --compile and using the existing PDFs.');
  }
  console.log('Syncing from ' + source);
  let leftovers = 0;
  for (const sys of SYSTEMS) leftovers += syncSystem(sys, pdflatexAvailable);

  if (warnings.length) {
    console.warn('Warnings:');
    for (const w of [...new Set(warnings)]) console.warn('  - ' + w);
  }
  console.log(leftovers ? '\nDone with ' + leftovers + ' leftover LaTeX token(s).' : '\nDone. No leftover LaTeX commands.');
  if (leftovers) process.exitCode = 2;
}

main();
