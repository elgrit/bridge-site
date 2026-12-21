#!/usr/bin/env node
// Sync Ethan's LaTeX system notes (xw_swedish.tex + \include files) into Markdown
// subpages under src/content/bidding/transfer-walsh/, and copy the PDF.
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

const MAIN = 'xw_swedish.tex';
const SYSTEM_SLUG = 'transfer-walsh';
const SYSTEM_TITLE = 'Transfer Walsh with Viking Style Majors';
const PDF_URL = '/pdfs/transfer-walsh.pdf';
const OUT_DIR = path.join(ROOT, 'src/content/bidding', SYSTEM_SLUG);
const PDF_OUT = path.join(ROOT, 'public/pdfs/transfer-walsh.pdf');

const FILE_MAP = {
  xw_swedish_summary: { out: 'index.md', order: 1 },
  xw_minor: { out: 'minor-openings.md', title: 'Minor Openings', order: 1 },
  major_swedish: { out: 'major-openings.md', title: 'Major Openings', order: 2 },
  notrump_swedish: { out: 'notrump.md', title: 'Notrump Openings', order: 3 },
  other_swedish: { out: 'other-openings.md', title: 'Other Openings', order: 4 },
  xw_defense: { out: 'defense.md', title: 'Defense: Leads, Carding & Defensive Bidding', order: 5 },
};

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

const SUP = { '+': '\u207A', '-': '\u207B', '\u2212': '\u207B', '=': '\u207C', '(': '\u207D', ')': '\u207E' };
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
        case 'label': case 'vspace': case 'hspace': case 'index': {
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
  out = out.replace(/"/g, '\u201D');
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
    let t = p.replace(/^\s*\[[^\]]*\]/, '');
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

function main() {
  if (!fs.existsSync(source)) {
    console.error('Source folder not found: ' + source + '\nUse --source <dir> to point at the folder containing ' + MAIN + '.');
    process.exit(1);
  }
  const mainPath = path.join(source, MAIN);
  if (!fs.existsSync(mainPath)) {
    console.error('Not found: ' + mainPath);
    process.exit(1);
  }

  if (compile) {
    const probe = spawnSync('pdflatex', ['--version'], { encoding: 'utf8' });
    if (probe.error) {
      console.warn('pdflatex not found; skipping --compile and using the existing PDF.');
    } else {
      console.log('Compiling ' + MAIN + ' with pdflatex\u2026');
      for (let pass = 1; pass <= 2; pass++) {
        const r = spawnSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', MAIN], { cwd: source, encoding: 'utf8' });
        if (r.status !== 0) {
          console.error(r.stdout?.split('\n').slice(-30).join('\n'));
          console.error('pdflatex failed (pass ' + pass + ').');
          process.exit(1);
        }
      }
      const built = path.join(source, 'xw_swedish.pdf');
      if (fs.existsSync(built)) {
        fs.copyFileSync(built, path.join(source, 'xws.pdf'));
        console.log('Copied xw_swedish.pdf -> xws.pdf');
      }
    }
  }

  const mainTex = stripComments(fs.readFileSync(mainPath, 'utf8'));
  const includes = [...mainTex.matchAll(/\\(?:include|input)\{([^}]+)\}/g)].map((m) => m[1].replace(/\.tex$/, ''));
  if (!includes.length) {
    console.error('No \\include{...} found in ' + MAIN);
    process.exit(1);
  }

  console.log('Syncing from ' + source);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const written = new Set();
  let orderFallback = 10;
  for (const name of includes) {
    const texPath = path.join(source, name + '.tex');
    if (!fs.existsSync(texPath)) { warn('missing include: ' + texPath); continue; }
    const tex = fs.readFileSync(texPath, 'utf8');
    const map = FILE_MAP[name] ?? { out: name.replace(/_/g, '-') + '.md', order: orderFallback++ };
    const isIndex = map.out === 'index.md';
    const body = latexToMarkdown(tex);
    let fm;
    if (isIndex) {
      const summary = 'Strong notrumps and 2-over-1 game force, with transfer responses over the 1\u2663 opening. Overview of opening bids, keycard asking, doubles and cuebids.';
      fm = [
        '---',
        'title: ' + JSON.stringify(SYSTEM_TITLE),
        'summary: ' + JSON.stringify(summary),
        'order: ' + map.order,
        'pdf: ' + JSON.stringify(PDF_URL),
        'draft: false',
        '---',
      ];
    } else {
      const title = map.title ?? firstSubsectionTitle(tex) ?? name;
      fm = ['---', 'title: ' + JSON.stringify(title), 'order: ' + map.order, 'draft: false', '---'];
    }
    const content = fm.join('\n') + '\n\n' + '<!-- Generated by npm run sync-tex from ' + name + '.tex. Edit the .tex source, then re-run the sync. -->\n\n' + body;
    fs.writeFileSync(path.join(OUT_DIR, map.out), content);
    written.add(map.out);
    console.log('  ' + name + '.tex -> src/content/bidding/' + SYSTEM_SLUG + '/' + map.out);
  }
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith('.md') && !written.has(f)) {
      const c = fs.readFileSync(path.join(OUT_DIR, f), 'utf8');
      if (c.includes('Generated by npm run sync-tex')) {
        fs.unlinkSync(path.join(OUT_DIR, f));
        console.log('  removed stale ' + f);
      }
    }
  }

  const pdfSrc = ['xws.pdf', 'xw_swedish.pdf'].map((f) => path.join(source, f)).find((p) => fs.existsSync(p));
  if (pdfSrc) {
    fs.mkdirSync(path.dirname(PDF_OUT), { recursive: true });
    fs.copyFileSync(pdfSrc, PDF_OUT);
    console.log('  ' + path.basename(pdfSrc) + ' -> public/pdfs/transfer-walsh.pdf');
  } else {
    warn('no xws.pdf or xw_swedish.pdf found in ' + source);
  }

  let leftovers = 0;
  for (const f of written) {
    const c = fs.readFileSync(path.join(OUT_DIR, f), 'utf8');
    const hits = c.match(/\\[a-zA-Z]+|\\[^a-zA-Z\s|]|\$/g);
    if (hits) {
      leftovers += hits.length;
      console.warn('  leftover LaTeX in ' + f + ': ' + [...new Set(hits)].join(' '));
    }
  }

  if (warnings.length) {
    console.warn('Warnings:');
    for (const w of [...new Set(warnings)]) console.warn('  - ' + w);
  }
  console.log(leftovers ? 'Done with ' + leftovers + ' leftover LaTeX token(s).' : 'Done. No leftover LaTeX commands.');
  if (leftovers) process.exitCode = 2;
}

main();
