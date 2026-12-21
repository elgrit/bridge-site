// Remark plugin: turns fenced ```bridge-deal blocks into a full-deal diagram.
// See README.md ("Full deal diagrams") for the syntax.

const SEATS = ['W', 'N', 'E', 'S']; // bidding order
const SEAT_NAMES = { N: 'North', E: 'East', S: 'South', W: 'West' };
const SUITS = ['S', 'H', 'D', 'C'];
const SUIT_SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_CLASS = { S: 'spade', H: 'heart', D: 'diamond', C: 'club' };
const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
const HCP = { A: 4, K: 3, Q: 2, J: 1 };

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const suitSpan = (s) => '<span class="suit suit-' + SUIT_CLASS[s] + '">' + SUIT_SYMBOL[s] + '</span>';

/** Render text that may contain suit symbols or suit letters before bids, with colored suits. */
function richText(s) {
  let out = esc(s);
  out = out.replace(/♠/g, suitSpan('S')).replace(/♥/g, suitSpan('H')).replace(/♦/g, suitSpan('D')).replace(/♣/g, suitSpan('C'));
  return out;
}

function seatLetter(v) {
  if (!v) return null;
  const t = v.trim().toLowerCase();
  const map = { n: 'N', north: 'N', e: 'E', east: 'E', s: 'S', south: 'S', w: 'W', west: 'W' };
  return map[t] ?? null;
}

function parseVul(v) {
  if (!v) return null;
  const t = v.trim().toLowerCase().replace(/[\s-]/g, '');
  if (['none', 'love', 'nil', 'no', 'nobody', '-', '—'].includes(t)) return 'None';
  if (['both', 'all', 'everyone'].includes(t)) return 'Both';
  if (['ns', 'n/s', 'northsouth', 'n-s'].includes(t) || t === 'n/s') return 'NS';
  if (['ew', 'e/w', 'eastwest'].includes(t)) return 'EW';
  if (t === 'n/s') return 'NS';
  return undefined;
}

function normRank(r) {
  r = r.toUpperCase();
  if (r === '10') return 'T';
  return r;
}

/** Parse a hand written as "S: AKQ3  H: J94  D: 852  C: K76", "AKQ3.J94.852.K76" or "♠ AKQ3 ♥ J94 ♦ 852 ♣ K76". */
function parseHand(raw) {
  const warnings = [];
  const suits = { S: [], H: [], D: [], C: [] };
  let text = raw.trim().replace(/10/g, 'T');
  const sym = { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' };
  if (/[♠♥♦♣]/.test(text)) {
    const parts = text.split(/([♠♥♦♣])/).slice(1);
    for (let i = 0; i < parts.length; i += 2) {
      const s = sym[parts[i]];
      const cards = (parts[i + 1] || '').replace(/[\s,]/g, '');
      addCards(suits, s, cards, warnings);
    }
  } else if (/[SHDC]\s*[:=]/i.test(text)) {
    const re = /([SHDC])\s*[:=]\s*([AKQJT2-9\s\-—x]*)/gi;
    let m;
    while ((m = re.exec(text))) addCards(suits, m[1].toUpperCase(), m[2].replace(/\s/g, ''), warnings);
  } else if (text.includes('.')) {
    const parts = text.split('.');
    if (parts.length !== 4) warnings.push('dot-separated hands need 4 suits (♠.♥.♦.♣), found ' + parts.length);
    parts.slice(0, 4).forEach((p, i) => addCards(suits, SUITS[i], p.replace(/\s/g, ''), warnings));
  } else {
    warnings.push('could not read hand "' + raw + '"');
  }
  return { suits, warnings };
}

function addCards(suits, s, cards, warnings) {
  if (/^[\-—]$/.test(cards)) return; // void
  for (const ch of cards.toUpperCase()) {
    if (ch === '-' || ch === '—') continue; // void marker
    const r = normRank(ch);
    if (!RANKS.includes(r)) { warnings.push('unknown card "' + ch + '" in ' + SUIT_SYMBOL[s]); continue; }
    suits[s].push(r);
  }
  suits[s].sort((a, b) => RANKS.indexOf(a) - RANKS.indexOf(b));
}

function handCount(h) { return SUITS.reduce((n, s) => n + h.suits[s].length, 0); }
function handHcp(h) { return SUITS.reduce((n, s) => n + h.suits[s].reduce((m, r) => m + (HCP[r] || 0), 0), 0); }

/** Parse one auction call; returns { html, alert } */
function renderCall(tokRaw, notes) {
  let tok = tokRaw.trim();
  let alert = false;
  let note = '';
  const star = tok.match(/^(.+?)\*(.*)$/);
  if (star) { tok = star[1]; alert = true; note = star[2]; }
  const bang = tok.match(/^(.+?)!$/);
  if (bang) tok = bang[1];
  const low = tok.toLowerCase();
  let html;
  if (['pass', 'p', '-', '—'].includes(low)) html = '<span class="bd-pass">Pass</span>';
  else if (['x', 'dbl', 'double'].includes(low)) html = 'Dbl';
  else if (['xx', 'rdbl', 'redouble'].includes(low)) html = 'Rdbl';
  else if (['ap', 'allpass', 'all-pass'].includes(low)) html = '<span class="bd-pass">All pass</span>';
  else if (tok === '?') html = '?';
  else {
    const m = tok.match(/^([1-7])\s*(NT|N|S|H|D|C|♠|♥|♦|♣)$/i);
    if (!m) return { html: richText(tokRaw), alert: false };
    const lvl = m[1];
    let su = m[2].toUpperCase();
    su = { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C', N: 'NT' }[su] ?? su;
    html = lvl + (su === 'NT' ? '<span class="bd-nt">NT</span>' : suitSpan(su));
  }
  if (alert) {
    const label = note || '';
    html += '<sup class="bd-alert" title="' + esc(label || 'Alerted') + '">*</sup>';
    if (label) notes.push(label);
  }
  return { html, alert };
}

function parseDeal(src) {
  const d = { hands: {}, auction: [], warnings: [], opts: {} };
  const lines = src.split(/\r?\n/);
  let mode = null;
  for (let raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const kv = line.match(/^\s*([A-Za-z][A-Za-z _-]*?)\s*:\s*(.*)$/);
    const key = kv ? kv[1].trim().toLowerCase().replace(/[\s_-]+/g, '') : null;
    if (kv && key === 'auction') {
      mode = 'auction';
      if (kv[2].trim()) d.auction.push(...splitCalls(kv[2]));
      continue;
    }
    if (mode === 'auction' && !kv) {
      d.auction.push(...splitCalls(line));
      continue;
    }
    if (!kv) { d.warnings.push('ignored line "' + line.trim() + '"'); continue; }
    mode = null;
    const val = kv[2].trim();
    const seat = seatLetter(key);
    if (seat) {
      const h = parseHand(val);
      d.hands[seat] = h;
      h.warnings.forEach((w) => d.warnings.push(SEAT_NAMES[seat] + ': ' + w));
      continue;
    }
    switch (key) {
      case 'board': d.board = val; break;
      case 'dealer': d.dealer = seatLetter(val); if (!d.dealer) d.warnings.push('unknown dealer "' + val + '"'); break;
      case 'vul': case 'vulnerability': case 'vulnerable': {
        const v = parseVul(val);
        if (v === undefined) d.warnings.push('unknown vulnerability "' + val + '" (use None, NS, EW or Both)');
        else d.vul = v;
        break;
      }
      case 'scoring': d.scoring = val; break;
      case 'contract': d.contract = val; break;
      case 'declarer': case 'by': d.declarer = val; break;
      case 'lead': case 'openinglead': d.lead = val; break;
      case 'result': case 'tricks': d.result = val; break;
      case 'hide': case 'hidden':
        d.hide = val.split(/[,\s]+/).map(seatLetter).filter(Boolean);
        break;
      case 'hcp': d.opts.hcp = !/^(off|no|false|hide)$/i.test(val); break;
      case 'title': case 'caption': d.title = val; break;
      default:
        if (mode !== 'auction') d.warnings.push('unknown field "' + kv[1].trim() + '"');
    }
  }
  return d;
}

function splitCalls(line) {
  // Allow table-style rows like "| 1♠ | Pass |" and "—" placeholders before the dealer.
  return line
    .replace(/\|/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t && !/^:?-+:?$/.test(t) && !/^(west|north|east|south)$/i.test(t));
}

function validateDeal(d) {
  const seen = new Map();
  for (const seat of ['N', 'E', 'S', 'W']) {
    const h = d.hands[seat];
    if (!h) { d.warnings.push(SEAT_NAMES[seat] + ' hand is missing'); continue; }
    const n = handCount(h);
    if (n !== 13) d.warnings.push(SEAT_NAMES[seat] + ' has ' + n + ' cards (expected 13)');
    for (const s of SUITS) for (const r of h.suits[s]) {
      const id = s + r;
      if (seen.has(id)) d.warnings.push(SUIT_SYMBOL[s] + (r === 'T' ? '10' : r) + ' appears in both ' + SEAT_NAMES[seen.get(id)] + ' and ' + SEAT_NAMES[seat]);
      else seen.set(id, seat);
    }
    for (const s of SUITS) {
      const rs = h.suits[s];
      if (new Set(rs).size !== rs.length) d.warnings.push(SEAT_NAMES[seat] + ' has a repeated card in ' + SUIT_SYMBOL[s]);
    }
  }
}

function renderHand(seat, h, hidden, showHcp) {
  const cls = 'bd-hand bd-' + SEAT_NAMES[seat].toLowerCase() + (hidden ? ' bd-hidden' : '');
  let rows = '';
  if (!h) {
    rows = '<div class="bd-missing">?</div>';
  } else {
    rows = SUITS.map((s) => {
      const cards = h.suits[s].map((r) => (r === 'T' ? '10' : r)).join(' ');
      return '<div class="bd-suit">' + suitSpan(s) + '<span class="bd-cards">' + (cards || '<span class="bd-void">—</span>') + '</span></div>';
    }).join('');
  }
  const meta = h && showHcp ? '<div class="bd-hcp">' + handHcp(h) + ' HCP</div>' : '';
  const body = '<div class="bd-hand-body">' + rows + meta + '</div>';
  const cover = hidden ? '<div class="bd-cover" aria-hidden="true"><span>?</span></div>' : '';
  return '<div class="' + cls + '"' + (hidden ? ' data-hidden="true"' : '') + '><div class="bd-seat">' + SEAT_NAMES[seat] + '</div>' + body + cover + '</div>';
}

function renderCenter(d) {
  const vul = d.vul ?? null;
  const nsV = vul === 'NS' || vul === 'Both';
  const ewV = vul === 'EW' || vul === 'Both';
  const dealer = d.dealer;
  const side = (s, isVul) =>
    '<span class="bd-bar bd-bar-' + s.toLowerCase() + (isVul ? ' is-vul' : '') + (dealer === s ? ' is-dealer' : '') + '">' +
    '<span class="bd-compass-letter">' + s + '</span></span>';
  const vulText = vul === null ? '' : vul === 'None' ? 'None vul' : vul === 'Both' ? 'Both vul' : vul === 'NS' ? 'NS vul' : 'EW vul';
  return (
    '<div class="bd-center" role="img" aria-label="' + esc(
      (d.board ? 'Board ' + d.board + '. ' : '') + (dealer ? SEAT_NAMES[dealer] + ' deals. ' : '') + vulText
    ) + '">' +
    side('N', nsV) + side('W', ewV) + side('E', ewV) + side('S', nsV) +
    '<span class="bd-board">' +
    (d.board ? '<span class="bd-board-no">' + esc(d.board) + '</span>' : '') +
    (dealer ? '<span class="bd-dealer">' + dealer + ' deals</span>' : '') +
    '</span>' +
    '</div>' +
    (vulText ? '<div class="bd-vul-label bd-vul-' + vul.toLowerCase() + '">' + vulText + '</div>' : '')
  );
}

function renderAuction(d) {
  if (!d.auction.length) return '';
  const dealer = d.dealer ?? 'N';
  const start = SEATS.indexOf(dealer);
  let calls = d.auction.slice();
  // Drop leading placeholders ("—") that stand for seats before the dealer.
  // Leading "—" cells stand for the seats before the dealer (table-style auctions).
  let placeholders = 0;
  while (placeholders < start && calls.length && /^[—\-]$/.test(calls[0])) { calls.shift(); placeholders++; }
  const notes = [];
  const cells = [...Array(start).fill(null), ...calls];
  const rows = Math.max(1, Math.ceil(cells.length / 4));
  let body = '';
  for (let r = 0; r < rows; r++) {
    body += '<tr>' + SEATS.map((_, c) => {
      const tok = cells[r * 4 + c];
      return '<td>' + (tok ? renderCall(tok, notes).html : '') + '</td>';
    }).join('') + '</tr>';
  }
  return (
    '<div class="bd-auction"><table class="bd-auction-table"><thead><tr>' +
    SEATS.map((s) => '<th scope="col">' + SEAT_NAMES[s] + '</th>').join('') +
    '</tr></thead><tbody>' + body + '</tbody></table>' +
    (notes.length ? '<p class="bd-notes"><sup>*</sup> ' + notes.map(richText).join('; ') + '</p>' : '') +
    '</div>'
  );
}

function renderSummary(d) {
  const items = [];
  const bid = (s) => richText(s.replace(/(\d)\s*(NT|N)\b/gi, '$1NT'));
  if (d.contract) items.push(['Contract', bid(d.contract) + (d.declarer ? ' by ' + esc(d.declarer) : '')]);
  else if (d.declarer) items.push(['Declarer', esc(d.declarer)]);
  if (d.lead) items.push(['Opening lead', richText(d.lead)]);
  if (d.result) items.push(['Result', richText(d.result)]);
  if (d.scoring) items.push(['Scoring', esc(d.scoring)]);
  if (!items.length) return '';
  return '<div class="bd-summary">' + items.map(([k, v]) => '<span class="bd-summary-item"><span class="bd-summary-key">' + k + '</span> ' + v + '</span>').join('') + '</div>';
}

export function renderDeal(src) {
  const d = parseDeal(src);
  validateDeal(d);
  const hide = new Set(d.hide ?? []);
  const showHcp = d.opts.hcp !== false;
  const html =
    '<figure class="bridge-deal' + (hide.size ? ' has-hidden' : '') + '">' +
    (d.title ? '<figcaption class="bd-title">' + richText(d.title) + '</figcaption>' : '') +
    renderSummary(d) +
    '<div class="bd-layout">' +
    '<div class="bd-diagram-wrap"><div class="bd-diagram">' +
    renderHand('N', d.hands.N, hide.has('N'), showHcp) +
    renderHand('W', d.hands.W, hide.has('W'), showHcp) +
    '<div class="bd-center-cell">' + renderCenter(d) + '</div>' +
    renderHand('E', d.hands.E, hide.has('E'), showHcp) +
    renderHand('S', d.hands.S, hide.has('S'), showHcp) +
    '</div>' +
    (hide.size
      ? '<button type="button" class="bd-reveal" aria-pressed="false" data-show="Reveal all hands" data-hide="Hide hands again">Reveal all hands</button>'
      : '') +
    '</div>' +
    renderAuction(d) +
    '</div>' +
    (d.warnings.length ? '<ul class="bd-warnings">' + d.warnings.map((w) => '<li>⚠ ' + esc(w) + '</li>').join('') + '</ul>' : '') +
    '</figure>';
  return { html, warnings: d.warnings };
}

export default function remarkBridgeDeal() {
  return (tree, file) => {
    const visit = (node) => {
      if (!Array.isArray(node.children)) return;
      node.children = node.children.map((child) => {
        if (child.type === 'code' && (child.lang === 'bridge-deal' || child.lang === 'bridgedeal')) {
          const { html, warnings } = renderDeal(child.value);
          if (warnings.length && file && file.message) {
            for (const w of warnings) file.message('bridge-deal: ' + w, child.position);
          }
          return { type: 'html', value: html };
        }
        visit(child);
        return child;
      });
    };
    visit(tree);
  };
}
