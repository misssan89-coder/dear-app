// dear; — the family tree as a board you can drag, pinch and zoom, so it stays readable with 5 people or 150.
'use strict';

const TREE = { W: 136, H: 60, GAP: 16, ROW: 120 };
const GEN_OF = { 'Great-grandparents': -3, 'Aunts & uncles': -1, Cousins: 0, 'Nieces & nephews': 1, 'Great-grandchildren': 3, Grandparents: -2, Parents: -1, 'Parents-in-law': -1, 'Brothers & sisters-in-law': 0, 'Children-in-law': 1, Partner: 0, 'Brothers & sisters': 0, Children: 1, Grandchildren: 2 };
const GEN_NAME = { '-3': 'Great-grandparents', '-2': 'Grandparents', '-1': 'Parents', '0': 'Your generation', '1': 'Children', '2': 'Grandchildren', '3': 'Great-grandchildren' };

// Works out who sits where. Generations come from "who they are to you", or from the parents set on a person.
// Which side of the family someone is on, from words like "mum's side", "maternal", "ngoại" (mum's side) or "nội" (dad's side).
const sideOf = (rel) => /mum|mom|mother|maternal|ngoại|ngoai/i.test(rel || '') ? 'mum' : /dad|father|paternal|nội|noi/i.test(rel || '') ? 'dad' : '';
// Birth order: the number set on the person ("1" = eldest), or one typed after a slash in "who they are" (e.g. "Uncle /05"), else their birthday.
function birthKey(n) {
  if (n.me) return { o: S.myBirthOrder ? +S.myBirthOrder : null, b: S.myBirthday || '' };
  const p = personById(n.id) || {};
  const typed = /(?:\/|#)\s*0*(\d{1,2})\b/.exec(p.relation || '');
  return { o: p.birthOrder ? +p.birthOrder : typed ? +typed[1] : null, b: p.birthday || (p.birthYear ? p.birthYear + '-07-01' : '') };
}
function byBirth(a, b) {
  const ka = birthKey(a), kb = birthKey(b);
  if (ka.o != null && kb.o != null && ka.o !== kb.o) return ka.o - kb.o;
  if (ka.b && kb.b && ka.b !== kb.b) return ka.b < kb.b ? -1 : 1;
  if (ka.o != null && kb.o == null && kb.b === '') return -1;
  if (kb.o != null && ka.o == null && ka.b === '') return 1;
  return a.x - b.x;
}

// A neat final layout: each family is a block, children sit side by side under their own parents, eldest on the left,
// and parents are centred over their children. Couples (and former partners) stay together in the order worked out above.
function tidyTree(placed, couples, nodes, gens) {
  const step = TREE.W + TREE.GAP;
  const rowOf = new Map(placed.map(n => [n.id, n]));
  // Units: everyone joined by marriage in the same row, in their current left-to-right order.
  const unitOf = new Map(), units = [];
  for (const n of [...placed].sort((a, b) => a.gen - b.gen || a.x - b.x)) {
    if (unitOf.has(n.id)) continue;
    const comp = [n], seen = new Set([n.id]);
    for (let i = 0; i < comp.length; i++) for (const [a, b] of couples) {
      const o = a.id === comp[i].id ? b : b.id === comp[i].id ? a : null;
      if (o && !seen.has(o.id) && rowOf.has(o.id) && o.gen === n.gen) { seen.add(o.id); comp.push(o); }
    }
    comp.sort((a, b) => a.x - b.x);
    const u = { members: comp, gen: n.gen, kids: [], parent: null };
    comp.forEach(m => unitOf.set(m.id, u)); units.push(u);
  }
  const marriedIn = (m) => /Partner|in-law/.test(m.group || '');
  const parentUnit = (m) => {
    const ps = m.parents.map(id => rowOf.get(id)).filter(p => p && p.gen < m.gen);
    if (!ps.length) return null;
    const count = new Map(); for (const p of ps) { const u = unitOf.get(p.id); count.set(u, (count.get(u) || 0) + 1); }
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].members[0].x - b[0].members[0].x)[0][0];
  };
  // Which of a couple the family hangs from: you first, then whoever was born into the family, then anyone with parents.
  for (const u of units) {
    const cands = u.members.filter(m => parentUnit(m));
    if (!cands.length) continue;
    const lead = cands.find(m => m.me) || cands.find(m => !marriedIn(m)) || cands[0];
    u.lead = lead; u.parent = parentUnit(lead); u.parent.kids.push(u);
  }
  // Brothers and sisters in birth order, half-brothers and sisters too, whichever mum or dad they share.
  // Only someone with no order or birthday given falls back to standing under their own parent.
  const known = (n) => { const k = birthKey(n); return k.o != null || !!k.b; };
  for (const u of units) {
    const side = (k) => { const ids = k.lead.parents; const idx = u.members.map((m, i) => ids.includes(m.id) ? i : null).filter(i => i !== null); return idx.length ? idx.reduce((s, i) => s + i, 0) / idx.length : 0; };
    u.kids.sort((a, b) => (known(a.lead) && known(b.lead) ? 0 : side(a) - side(b)) || byBirth(a.lead, b.lead));
  }
  // Width of a family block, in board units.
  const width = (u) => { const own = u.members.length * step; const ks = u.kids.reduce((s, k) => s + width(k), 0); return (u.w = Math.max(own, ks)); };
  const place = (u, left) => {
    let center;
    if (u.kids.length) {
      const span = u.kids.reduce((s, k) => s + k.w, 0);
      let x = left + (u.w - span) / 2;
      for (const k of u.kids) { place(k, x); x += k.w; }
      // Centre over the children who hang from this couple's middle.
      const leads = u.kids.map(k => k.lead.x);
      center = (Math.min(...leads) + Math.max(...leads)) / 2;
    } else center = left + u.w / 2;
    // The member the line comes down from stands over the centre: the couple's middle, or the lead parent.
    const m = u.members.length;
    u.members.forEach((n, i) => { n.x = center + (i - (m - 1) / 2) * step; });
    // A child unit lines up its lead (the one born into this family) over its own children's span; keep within the block.
    const lo = left + step / 2, hi = left + u.w - step / 2;
    const minX = Math.min(...u.members.map(n => n.x)), maxX = Math.max(...u.members.map(n => n.x));
    const fix = minX < lo ? lo - minX : maxX > hi ? hi - maxX : 0;
    u.members.forEach(n => n.x += fix);
  };
  const roots = units.filter(u => !u.parent).sort((a, b) => a.gen - b.gen || a.members[0].x - b.members[0].x);
  // Families that only join by marriage (a partner's parents) are laid out as their own block, then moved over their child.
  const tops = roots.filter(u => u.gen === gens[0] || u.kids.length);
  const loose = roots.filter(u => !tops.includes(u));
  // Your own family's block first. Another family joined by marriage (your mum's parents, your partner's parents) goes on the side
  // where their son or daughter stands in their couple, so the line up to them is as short as possible.
  tops.forEach(width);
  const meUnit = unitOf.get('me');
  const rootOf = (u) => { while (u && u.parent) u = u.parent; return u; };
  const main = rootOf(meUnit) && tops.includes(rootOf(meUnit)) ? rootOf(meUnit) : tops[0];
  let left = 0, leftEdge = 0;
  if (main) { place(main, 0); left = main.w + step * 0.5; }
  const linkOf = (T) => placed.find(c => c.gen > T.gen && unitOf.get(c.id) && unitOf.get(c.id).parent !== T && T.members.some(m => c.parents.includes(m.id)) && rootOf(unitOf.get(c.id)) !== T);
  const rest = tops.filter(u => u !== main);
  const placedSet = new Set([main]);
  // Keep going until every family is placed: one whose child already stands somewhere goes next to that side.
  for (let guard = 0; rest.length && guard < 200; guard++) {
    let k = rest.findIndex(T => { const c = linkOf(T); return c && placedSet.has(rootOf(unitOf.get(c.id))); });
    if (k < 0) k = 0;
    const T = rest.splice(k, 1)[0], c = linkOf(T);
    const cu = c && unitOf.get(c.id);
    const onLeft = cu && cu.members.length > 1 && cu.members[0] === c;
    if (onLeft) { leftEdge -= T.w + step * 0.5; place(T, leftEdge); } else { place(T, left); left += T.w + step * 0.5; }
    placedSet.add(T);
  }
  for (const u of loose) {
    width(u);
    const kids = placed.filter(c => u.members.some(m => c.parents.includes(m.id)) && c.gen > u.gen);
    if (kids.length) { const xs = kids.map(c => c.x); const c = (Math.min(...xs) + Math.max(...xs)) / 2; place(u, c - u.w / 2); }
    else { place(u, left); left += u.w + step * 0.5; }
  }
  // Nothing may overlap in a row: push apart, keeping the order.
  for (const g of gens) {
    const row = placed.filter(n => n.gen === g).sort((a, b) => a.x - b.x);
    for (let i = 1; i < row.length; i++) if (row[i].x < row[i - 1].x + step) {
      const d = row[i - 1].x + step - row[i].x;
      // Move the whole rest of the row and everything hanging below it, so children stay under their parents.
      const moved = new Set();
      const shiftDown = (u) => { if (moved.has(u)) return; moved.add(u); u.members.forEach(n => n.x += d); u.kids.forEach(shiftDown); };
      for (let j = i; j < row.length; j++) shiftDown(unitOf.get(row[j].id));
    }
  }
}

function treeLayout(only) {
  const nodes = new Map();
  nodes.set('me', { id: 'me', name: S.name || 'You', relation: 'You', gen: 0, parents: [], me: true });
  const others = [];
  for (const p of S.people) {
    if (only && !only.has(p.id)) continue;
    const g = groupOf(p);
    const n = { id: p.id, name: p.name, relation: p.relation || (p.spouseId && personById(p.spouseId) ? 'Married to ' + personById(p.spouseId).name : (p.exSpouseIds || []).map(personById).filter(Boolean).map(x => 'Was married to ' + x.name)[0] || ''), color: p.color, gen: GEN_OF[g] ?? null, parents: (p.parentIds || []).filter(id => id !== p.id && (id === 'me' || personById(id)) && (!only || id === 'me' || only.has(id))), group: g };
    n.manual = n.parents.length > 0;
    n.sub = p.deathYear ? ['d. ' + p.deathYear, n.relation].filter(Boolean).join(' · ') : n.relation;
    nodes.set(p.id, n);
  }
  const ofGroup = (g) => [...nodes.values()].filter(n => n.group === g);
  const parentsGroup = ofGroup('Parents').map(n => n.id);
  const partners = ofGroup('Partner').map(n => n.id);
  const inlaws = ofGroup('Parents-in-law').map(n => n.id);
  // Sensible links when none are set: your parents above you and your brothers and sisters, your children below you and your partner.
  const me = nodes.get('me');
  me.parents = parentsGroup.slice();
  for (const n of nodes.values()) {
    if (n.me || n.parents.length) continue;
    if (n.group === 'Brothers & sisters') n.parents = parentsGroup.slice();
    if (n.group === 'Children') n.parents = ['me', ...partners];
    // Your partner's side: their mum and dad sit above them, and their brothers and sisters share those parents.
    // (Someone who married into the family, like your sister-in-law's husband, keeps no parents here.)
    const sp = personById(n.id) && personById(n.id).spouseId && nodes.get(personById(n.id).spouseId);
    if (n.group === 'Brothers & sisters-in-law' && sp && sp.manual) continue;
    if (n.group === 'Partner' || n.group === 'Brothers & sisters-in-law') n.parents = inlaws.slice();
  }
  // Grandparents sit above your mum or dad. Their side comes from the words you used ("Grandma, mum's side"); with only one parent added there's no need.
  const mumN = parentsGroup.map(id => nodes.get(id)).find(n => /mum|mom|mother|^m[aẹe]$/i.test(n.relation)), dadN = parentsGroup.map(id => nodes.get(id)).find(n => /dad|father|^b[aố]$|^cha$/i.test(n.relation));
  const sideParent = (rel) => { const s = sideOf(rel); if (s === 'mum' && mumN) return mumN; if (s === 'dad' && dadN) return dadN; return parentsGroup.length === 1 ? nodes.get(parentsGroup[0]) : null; };
  for (const g of ofGroup('Grandparents')) { const t = sideParent(g.relation); if (t && !t.manual && !t.parents.includes(g.id)) t.parents.push(g.id); }
  // Aunts and uncles share those grandparents; nieces and nephews sit under your only brother or sister.
  // Only grandparents on the side the words name; without a side, only when there is just one side to choose from.
  const gpOn = (s) => ofGroup('Grandparents').filter(g => (s && sideOf(g.relation) === s) || (!sideOf(g.relation) && parentsGroup.length === 1)).map(g => g.id);
  for (const n of ofGroup('Aunts & uncles')) {
    if (n.parents.length) continue;
    // An aunt or uncle who married in (their husband or wife has parents set) has no grandparents of yours above them.
    const sp = personById(n.id) && personById(n.id).spouseId && nodes.get(personById(n.id).spouseId);
    if (sp && sp.manual) continue;
    n.parents = gpOn(sideOf(n.relation));
  }
  const sibs = ofGroup('Brothers & sisters');
  for (const n of ofGroup('Nieces & nephews')) if (!n.parents.length && sibs.length === 1) n.parents = [sibs[0].id];
  // Married couples: someone with no generation of their own takes their husband's or wife's, and children of one are children of both.
  const couples = [];
  for (const n of nodes.values()) { const p = !n.me && personById(n.id); if (!p) continue; const sp = p.spouseId && nodes.get(p.spouseId); if (sp && n.id < sp.id) couples.push([n, sp, false]); for (const xid of p.exSpouseIds || []) { const x = nodes.get(xid); if (x && n.id < x.id && !couples.some(c => c[0] === n && c[1] === x)) couples.push([n, x, true]); } }
  for (let k = 0; k < 2; k++) for (const [a, b] of couples) { if (a.gen === null && b.gen !== null) a.gen = b.gen; if (b.gen === null && a.gen !== null) b.gen = a.gen; }
  const hasEx = new Set(couples.filter(c => c[2]).flatMap(c => [c[0].id, c[1].id]));
  for (const n of nodes.values()) for (const [a, b, ex] of couples) { if (ex || hasEx.has(a.id) || hasEx.has(b.id)) continue; const ha = n.parents.includes(a.id), hb = n.parents.includes(b.id); if (ha && !hb) n.parents.push(b.id); else if (hb && !ha) n.parents.push(a.id); }
  // Someone with only one parent set: if that parent was married (now or before) to just one person, or to one of the family's own parents,
  // the child belongs to that couple too. So a half-brother whose dad was married to your mother-in-law still sits under her.
  const linksOf = (id) => couples.filter(c => c[0].id === id || c[1].id === id).map(c => (c[0].id === id ? c[1] : c[0]).id);
  const familyParents = (n) => n.group === 'Brothers & sisters' ? parentsGroup : (n.group === 'Partner' || n.group === 'Brothers & sisters-in-law') ? inlaws : n.me ? parentsGroup : [];
  for (const n of nodes.values()) {
    if (n.parents.length !== 1) continue;
    const x = n.parents[0], ls = linksOf(x); if (!ls.length) continue;
    const fam = familyParents(n).filter(y => ls.includes(y));
    const other = fam.length === 1 ? fam[0] : ls.length === 1 ? ls[0] : null;
    if (other && !n.parents.includes(other)) n.parents.push(other);
  }
  // A parent set by hand decides the generation (one below the parent), so a grandchild sits under the right child.
  for (let pass = 0; pass < 8; pass++) {
    for (const n of nodes.values()) {
      if (!n.manual) continue;
      const gs = n.parents.map(id => nodes.get(id)).filter(x => x && x.gen !== null).map(x => x.gen);
      if (gs.length) n.gen = Math.max(...gs) + 1;
    }
    // A husband or wife who married in takes their partner's row once that partner has one (like a cousin's wife).
    for (const [x, y] of couples) { if (x.gen === null && y.gen !== null && !x.manual) x.gen = y.gen; if (y.gen === null && x.gen !== null && !y.manual) y.gen = x.gen; }
  }
  for (const n of nodes.values()) if (n.gen === null) others.push(n);
  const placed = [...nodes.values()].filter(n => n.gen !== null);
  const gens = [...new Set(placed.map(n => n.gen))].sort((a, b) => a - b);
  const rows = new Map(gens.map(g => [g, placed.filter(n => n.gen === g)]));
  const step = TREE.W + TREE.GAP;
  const childrenOf = (id) => placed.filter(n => n.parents.includes(id));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  // Couples always stand together: a husband or wife beside them, former ones next along on the other side, so a child's line comes down between their own mum and dad.
  const keepCouplesTogether = (row) => {
    const inRow = new Set(row), links = new Map();
    for (const [a, b, ex] of couples) if (inRow.has(a) && inRow.has(b) && !a.me && !b.me) {
      if (!links.has(a)) links.set(a, []); if (!links.has(b)) links.set(b, []);
      links.get(a).push([b, ex]); links.get(b).push([a, ex]);
    }
    if (!links.size) return row;
    const out = [], done = new Set();
    for (const n of row) {
      if (done.has(n)) continue;
      if (!links.has(n)) { out.push(n); done.add(n); continue; }
      // Everyone joined to n by marriage, now or before.
      const comp = [], q = [n]; const seen = new Set([n]);
      while (q.length) { const x = q.shift(); comp.push(x); for (const [y] of links.get(x) || []) if (!seen.has(y)) { seen.add(y); q.push(y); } }
      const hub = comp.slice().sort((a, b) => links.get(b).length - links.get(a).length || row.indexOf(a) - row.indexOf(b))[0];
      // The former partner they share the most children with stands closest, so those children's lines are short and clear.
      const shared = (x) => placed.filter(c => c.parents.includes(hub.id) && c.parents.includes(x.id)).length;
      const cur = links.get(hub).filter(([, ex]) => !ex).map(([y]) => y), exs = links.get(hub).filter(([, ex]) => ex).map(([y]) => y).sort((a, b) => shared(b) - shared(a) || row.indexOf(a) - row.indexOf(b));
      const right = cur.length ? cur : exs.splice(0, 1);
      const order = [...exs.slice().reverse(), hub, ...right];
      for (const x of comp) if (!order.includes(x)) order.push(x);
      const at = order.indexOf(hub);
      order.forEach((x, i) => { x.want = hub.want + (i - at) * step; done.add(x); out.push(x); });
    }
    return out;
  };
  const resolve = (row) => {
    row.sort((a, b) => a.want - b.want || (a.me ? -1 : b.me ? 1 : 0) || a.name.localeCompare(b.name));
    const kept = keepCouplesTogether(row); row.splice(0, row.length, ...kept);
    for (let i = 0; i < row.length; i++) row[i].x = i ? Math.max(row[i].want, row[i - 1].x + step) : row[i].want;
    const shift = mean(row.map(n => n.want - n.x));
    row.forEach(n => n.x += shift);
  };
  placed.forEach(n => { n.x = 0; n.want = n.me ? 0 : partners.includes(n.id) ? 1 : 0; });
  const placeRow = (g, it) => {
      const row = rows.get(g);
      for (const n of row) {
        const ps = n.parents.map(id => nodes.get(id)).filter(x => x && x.gen !== null && x.gen < n.gen);
        if (ps.length) n.want = mean(ps.map(x => x.x)) + (partners.includes(n.id) ? 0.5 : 0);
        else if (it > 0) { const cs = childrenOf(n.id); if (cs.length) n.want = mean(cs.map(c => c.x)); }
        if (n.me) n.want = it ? n.want : 0;
        if (partners.includes(n.id) && it) n.want = me.x + 1;
        // Your own brothers and sisters stand on your side, your partner's on theirs.
        if (n.group === 'Brothers & sisters') n.want -= step * 0.6;
        if (n.group === 'Aunts & uncles') n.want += sideOf(n.relation) === 'dad' ? step * 0.6 : -step * 0.6;
      }
      // Keep couples together: your partner right beside you, their family to their right, your mum and dad side by side.
      const mine = row.filter(n => n.me)[0];
      if (mine) for (const n of row) if (partners.includes(n.id)) n.want = mine.want + step * 0.5;
      const pw = row.filter(n => partners.includes(n.id)).map(n => n.want);
      if (pw.length) for (const n of row) if (n.group === 'Brothers & sisters-in-law') { const ps = n.parents.map(id => nodes.get(id)).filter(x => x && x.gen !== null && x.gen < n.gen); n.want = Math.max(...pw) + step * 0.6 + (ps.length ? mean(ps.map(x => x.x)) * 0.001 : 0); } /* half-brothers and sisters line up under their own parents */
      if (row.some(n => n.group === 'Parents-in-law')) { const rest = row.filter(n => parentsGroup.includes(n.id) || n.group === 'Aunts & uncles' || n.group === 'Grandparents').map(n => n.want); /* only kept to the right of your own side, otherwise centred over their children */ if (rest.length) { const m = Math.max(...rest); for (const n of row) if (n.group === 'Parents-in-law') n.want = Math.max(n.want, m + step); } }
      // Married couples side by side: the one who married into the family stands next to the one born into it.
      for (const [a, b, ex] of couples) if (!ex && a.gen === g && b.gen === g && !a.me && !b.me) { const [stay, move] = b.parents.filter(id => !a.parents.includes(id)).length > a.parents.filter(id => !b.parents.includes(id)).length ? [b, a] : [a, b]; move.want = stay.want + step * 0.5; }
      if (mumN && dadN && g === -1 && !mumN.manual && !dadN.manual) { const mid = (mumN.want + dadN.want) / 2; mumN.want = Math.min(mumN.want, mid - 0.01); dadN.want = Math.max(dadN.want, mid + 0.01); }
      // Former husbands or wives stand on the far side, away from the current one, one further out each.
      const exSide = new Map();
      for (const [a, b, ex] of couples) if (ex && a.gen === g && b.gen === g && !a.me && !b.me) {
        const outs = (n) => couples.filter(c => c[2] && (c[0] === n || c[1] === n)).length;
        const [stay, move] = outs(a) >= outs(b) ? [a, b] : [b, a];
        const cur = couples.find(c => !c[2] && (c[0] === stay || c[1] === stay)), sp = cur && (cur[0] === stay ? cur[1] : cur[0]);
        const dir = sp && sp.gen === g && sp.want > stay.want ? -1 : 1;
        const k = (exSide.get(stay.id) || 0) + 1; exSide.set(stay.id, k); move.want = stay.want + dir * step * (0.5 + 0.01 * k);
      }
      resolve(row);
  };
  for (let it = 0; it < 3; it++) for (const g of gens) placeRow(g, it);
  // One last pass for everyone above the bottom row, so parents end up centred over where their children finally stand.
  for (const g of gens.slice(0, -1).reverse()) placeRow(g, 3);
  tidyTree(placed, [...couples, ...partners.map(id => nodes.get(id)).filter(p => p && p.gen === 0).map(p => [me, p, false])], nodes, gens);
  const top = gens[0];
  placed.forEach(n => n.y = (n.gen - top) * TREE.ROW);
  // Friends and others: a row of their own at the bottom.
  const bottom = placed.length ? Math.max(...placed.map(n => n.y)) + TREE.ROW + 30 : 0;
  const xs = placed.map(n => n.x);
  const mid = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0;
  const perRow = Math.max(4, Math.ceil(Math.sqrt(others.length * 2)));
  others.sort((a, b) => a.name.localeCompare(b.name)).forEach((n, i) => {
    const r = Math.floor(i / perRow), c = i % perRow, inRow = Math.min(perRow, others.length - r * perRow);
    n.x = mid + (c - (inRow - 1) / 2) * step; n.y = bottom + r * (TREE.H + 24); n.other = true;
  });
  const all = [...placed, ...others];
  const labels = gens.map(g => ({ y: (g - top) * TREE.ROW, text: GEN_NAME[g] || '' }));
  if (others.length) labels.push({ y: bottom, text: 'Friends & others' });
  return { all, nodes, labels, partners, couples: couples.map(([a, b, ex]) => [a.id, b.id, ex]) };
}

// Two parents with someone standing between them: each gets their own line down to the child, so it never looks like the child of the person in between.
// When the parents aren't side by side (someone married more than once), the child's line comes from the parent they don't share with the other children; the dotted arc above already joins that couple.
const linkCount = (L, id) => (L.couples || []).filter(c => c[0] === id || c[1] === id).length;
const dropFrom = (L, ps) => { if (!apart(L, ps)) return null; const m = Math.min(...ps.map(p => linkCount(L, p.id))); return [ps.find(p => linkCount(L, p.id) === m)]; };
const apart = (L, ps) => { if (ps.length < 2) return false; const xs = ps.map(p => p.x), lo = Math.min(...xs), hi = Math.max(...xs); return L.all.some(n => !n.other && n.y === ps[0].y && n.x > lo + 1 && n.x < hi - 1 && !ps.includes(n)); };
// Brothers and sisters share one crossbar; different families get their crossbars at slightly different heights so lines don't merge.
const lane = (n) => { const k = [...n.parents].sort().join(','); let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return n.me ? 0.5 : [0.5, 0.38, 0.62][h % 3]; };
function treeSvg(L) {
  const { W, H } = TREE;
  const at = new Map(L.all.map(n => [n.id, n]));
  let lines = '';
  for (const n of L.all) {
    if (n.other) continue;
    const ps = n.parents.map(id => at.get(id)).filter(p => p && !p.other && p.y < n.y);
    if (!ps.length) continue;
    const sameRow = ps.every(p => p.y === ps[0].y) && !apart(L, ps);
    const from = sameRow ? [{ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps[0].y }] : (dropFrom(L, ps) || ps);
    for (const f of from) {
      const y1 = f.y + H / 2 + (sameRow && ps.length > 1 ? -H / 2 : 0), y2 = n.y - H / 2, my = y1 + (y2 - y1) * lane(n);
      lines += `<path d="M${f.x} ${y1}V${my}H${n.x}V${y2}" />`;
    }
    if (sameRow && ps.length > 1) {
      const xs = ps.map(p => p.x).sort((a, b) => a - b);
      lines += `<path d="M${xs[0] + W / 2} ${ps[0].y}H${xs[xs.length - 1] - W / 2}" />`;
    }
  }
  // Partners hold hands with you.
  const me = at.get('me');
  for (const id of L.partners) { const p = at.get(id); if (p && me && p.y === me.y) { const [a, b] = [me, p].sort((x, y) => x.x - y.x); lines += `<path class="couple" d="M${a.x + W / 2} ${a.y}H${b.x - W / 2}" />`; } }
  for (const [ia, ib, ex] of L.couples || []) { const p = at.get(ia), q = at.get(ib); if (p && q && !p.other && p.y === q.y) { const [a, b] = [p, q].sort((x, y) => x.x - y.x); lines += ex ? `<path class="couple ex" d="M${a.x} ${a.y - H / 2}Q${(a.x + b.x) / 2} ${a.y - H / 2 - 44} ${b.x} ${b.y - H / 2}" fill="none" />` : `<path class="couple" d="M${a.x + W / 2} ${a.y}H${b.x - W / 2}" />`; } }
  const short = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const nodes = L.all.map(n => `<g class="tnode${n.me ? ' me' : ''}" data-pid="${n.id}" transform="translate(${n.x - W / 2} ${n.y - H / 2})" tabindex="0" role="button" aria-label="${esc(n.name)}${n.sub && !n.me ? ', ' + esc(n.sub) : ''}">
      <rect width="${W}" height="${H}" rx="14" />
      <circle cx="28" cy="${H / 2}" r="17" fill="${n.me ? '#F8F6F1' : (n.color || '#B5BDAC')}" />
      <text class="ini" x="28" y="${H / 2 + 7}" text-anchor="middle">${esc((n.name[0] || '?'))}</text>
      <text class="nm" x="52" y="${n.sub && !n.me ? H / 2 - 1 : H / 2 + 6}">${esc(short(n.name, 11))}</text>
      ${n.sub && !n.me ? `<text class="rl" x="52" y="${H / 2 + 15}">${esc(short(n.sub, 14))}</text>` : ''}
    </g>`).join('');
  const lx = Math.min(...L.all.map(n => n.x)) - W / 2;
  const labels = L.labels.map(l => `<text class="glbl" x="${lx}" y="${l.y - H / 2 - 12}">${esc(l.text.toUpperCase())}</text>`).join('');
  return { lines, nodes, labels };
}

// The whole tree as a picture, drawn straight onto a canvas so the app's own fonts come along.
async function treeImage(only, sub) {
  const L = treeLayout(only), { W, H } = TREE;
  const pad = 60, top = 120, xs = L.all.map(n => n.x), ys = L.all.map(n => n.y);
  const x0 = Math.min(...xs) - W / 2 - pad - 40, x1 = Math.max(...xs) + W / 2 + pad, y0 = Math.min(...ys) - H / 2 - top, y1 = Math.max(...ys) + H / 2 + pad + 30;
  const w = x1 - x0, h = y1 - y0, k = Math.min(3, 8000 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'); g.scale(k, k); g.translate(-x0, -y0);
  try { await document.fonts.ready; } catch (_) {}
  const ink = '#30312D', rice = '#F8F6F1', linen = '#E3DBCE', stone = '#A99B8F', muted = '#6F6A63';
  g.fillStyle = rice; g.fillRect(x0, y0, w, h);
  g.fillStyle = ink; g.textAlign = 'center'; g.font = "italic 44px 'Instrument Serif', Georgia, serif";
  g.fillText(sub || 'The family', (x0 + x1) / 2, y0 + 70);
  g.font = "12px Inter, system-ui, sans-serif"; g.fillStyle = muted; g.fillText(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), (x0 + x1) / 2, y0 + 96);
  const at = new Map(L.all.map(n => [n.id, n]));
  g.strokeStyle = stone; g.lineWidth = 1.5;
  for (const n of L.all) {
    if (n.other) continue;
    const ps = n.parents.map(id => at.get(id)).filter(p => p && !p.other && p.y < n.y); if (!ps.length) continue;
    const same = ps.every(p => p.y === ps[0].y) && !apart(L, ps), from = same ? [{ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps[0].y }] : (dropFrom(L, ps) || ps);
    for (const f of from) { const ya = f.y + H / 2 + (same && ps.length > 1 ? -H / 2 : 0), yb = n.y - H / 2, my = ya + (yb - ya) * lane(n); g.beginPath(); g.moveTo(f.x, ya); g.lineTo(f.x, my); g.lineTo(n.x, my); g.lineTo(n.x, yb); g.stroke(); }
    if (same && ps.length > 1) { const sx = ps.map(p => p.x).sort((a, b) => a - b); g.beginPath(); g.moveTo(sx[0] + W / 2, ps[0].y); g.lineTo(sx[sx.length - 1] - W / 2, ps[0].y); g.stroke(); }
  }
  const me = at.get('me');
  g.setLineDash([3, 4]); g.strokeStyle = ink;
  for (const id of L.partners) { const p = at.get(id); if (p && me && p.y === me.y) { const [a, b] = [me, p].sort((x, y) => x.x - y.x); g.beginPath(); g.moveTo(a.x + W / 2, a.y); g.lineTo(b.x - W / 2, b.y); g.stroke(); } }
  for (const [ia, ib, ex] of L.couples || []) { const p = at.get(ia), q = at.get(ib); if (p && q && !p.other && p.y === q.y) { const [a, b] = [p, q].sort((x, y) => x.x - y.x); g.save(); if (ex) { g.setLineDash([1, 5]); g.globalAlpha = 0.5; } g.beginPath(); if (ex) { g.moveTo(a.x, a.y - H / 2); g.quadraticCurveTo((a.x + b.x) / 2, a.y - H / 2 - 44, b.x, b.y - H / 2); } else { g.moveTo(a.x + W / 2, a.y); g.lineTo(b.x - W / 2, b.y); } g.stroke(); g.restore(); } }
  g.setLineDash([]);
  g.textAlign = 'left'; g.font = "11px Inter, system-ui, sans-serif"; g.fillStyle = muted;
  const lx = Math.min(...xs) - W / 2;
  for (const l of L.labels.filter(l => l.text === 'Friends & others')) g.fillText(l.text.toUpperCase().split('').join(String.fromCharCode(8202)), lx, l.y - H / 2 - 12);
  const fit = (t, max, font) => { g.font = font; if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
  const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
  for (const n of L.all) {
    const x = n.x - W / 2, y = n.y - H / 2;
    rr(x, y, W, H, 14); g.fillStyle = n.me ? ink : '#FFFFFF'; g.fill(); g.strokeStyle = n.me ? ink : linen; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.arc(x + 28, y + H / 2, 17, 0, Math.PI * 2); g.fillStyle = n.me ? rice : (n.color || '#B5BDAC'); g.fill();
    g.fillStyle = ink; g.textAlign = 'center'; g.font = "italic 19px 'Instrument Serif', Georgia, serif"; g.fillText(n.name[0] || '?', x + 28, y + H / 2 + 7);
    g.textAlign = 'left'; g.fillStyle = n.me ? rice : ink;
    const nf = "italic 18px 'Instrument Serif', Georgia, serif";
    g.fillText(fit(n.name, W - 60, nf), x + 52, y + (n.sub && !n.me ? H / 2 - 1 : H / 2 + 6));
    if (n.sub && !n.me) { const rf = "11px Inter, system-ui, sans-serif"; g.fillStyle = muted; g.fillText(fit(n.sub, W - 60, rf), x + 52, y + H / 2 + 15); }
  }
  g.textAlign = 'center'; g.fillStyle = stone; g.font = "13px Inter, system-ui, sans-serif"; g.fillText('dear;', (x0 + x1) / 2, y1 - 26);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
async function saveTreeImage(only, sub) {
  toast('Making the picture…');
  const blob = await treeImage(only, sub); if (!blob) { toast('Couldn’t make the picture'); return; }
  await shareOrDownload(blob, `the family ${today()}.png`);
}

// Branches of a big family: who is related through one person (their ancestors, everyone descended from those, and you).
let treeBranch = 'all';
function treeBranches(focus) {
  const full = treeLayout(), N = full.nodes, kids = new Map();
  for (const n of N.values()) for (const p of n.parents) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(n.id); }
  const up = (id, acc = new Set()) => { for (const p of (N.get(id) || { parents: [] }).parents) if (!acc.has(p)) { acc.add(p); up(p, acc); } return acc; };
  const down = (id, acc = new Set()) => { for (const c of kids.get(id) || []) if (!acc.has(c)) { acc.add(c); down(c, acc); } return acc; };
  const withSpouses = (s) => { for (const [a, b] of full.couples) { if (s.has(a)) s.add(b); if (s.has(b)) s.add(a); } return s; };
  const sibsOf = (root) => [...N.values()].filter(n => (full.partners.includes(root) ? n.group === 'Brothers & sisters-in-law' : me.parents.includes(root) ? n.group === 'Brothers & sisters' : false)).map(n => n.id);
  const branch = (root) => { const s = new Set([root, 'me']); for (const a of up(root)) { s.add(a); for (const d of down(a)) s.add(d); } for (const d of down(root)) s.add(d); for (const b of sibsOf(root)) { s.add(b); for (const d of down(b)) s.add(d); for (const a of (N.get(b) || { parents: [] }).parents) s.add(a); } return withSpouses(s); };
  const me = N.get('me'), out = [];
  const close = new Set(['me', ...me.parents, ...full.partners, ...down('me')]); for (const p of me.parents) for (const d of down(p)) close.add(d);
  for (const id of full.partners) for (const d of down(id)) close.add(d);
  out.push({ k: 'close', t: 'Close family', ids: withSpouses(close) });
  for (const p of me.parents) { const n = N.get(p); out.push({ k: p, t: `${n.name}’s side`, ids: branch(p) }); }
  for (const p of full.partners) { const n = N.get(p); if (n.parents.length) out.push({ k: p, t: `${n.name}’s side`, ids: branch(p) }); }
  // One person's own family, from the big tree: their parents and grandparents, brothers and sisters, husband or wife, children and grandchildren.
  // Everyone gets one, even someone who also has a "side" chip. Someone who married in (no parents of their own here)
  // gets their husband's or wife's family, so they never open on an almost empty board.
  if (focus && N.get(focus)) {
    const fam = (id, s) => {
      s.add(id);
      for (const a of up(id)) s.add(a);
      for (const p of N.get(id).parents) for (const c of kids.get(p) || []) { s.add(c); for (const d of down(c)) s.add(d); }
      for (const d of down(id)) s.add(d);
      return s;
    };
    const s = fam(focus, new Set());
    if (!N.get(focus).parents.length) for (const [a, b] of full.couples) { const o = a === focus ? b : b === focus ? a : null; if (o && N.get(o) && N.get(o).parents.length) fam(o, s); }
    out.push({ k: 'f:' + focus, t: `${N.get(focus).name}’s family`, ids: withSpouses(withSpouses(s)), focus: true });
  }
  return out;
}
let treeFocus = null;
function drawTree(host) {
  const branches = S.people.length >= 10 || treeFocus ? treeBranches(treeFocus) : [];
  if (!branches.some(b => b.k === treeBranch)) treeBranch = 'all';
  const pick = branches.find(b => b.k === treeBranch);
  const L = treeLayout(pick ? new Set([...pick.ids].filter(id => id !== 'me')) : null);
  const { W, H } = TREE;
  const xs = L.all.map(n => n.x), ys = L.all.map(n => n.y);
  const box = { x0: Math.min(...xs) - W / 2 - 24, x1: Math.max(...xs) + W / 2 + 24, y0: Math.min(...ys) - H / 2 - 44, y1: Math.max(...ys) + H / 2 + 24 };
  const parts = treeSvg(L);
  host.innerHTML = `${branches.length ? `<div class="chips jmore" id="tbr" style="margin-bottom:10px"><button class="chip" data-br="all" aria-pressed="${treeBranch === 'all'}">Everyone</button>${branches.map(b => `<button class="chip" data-br="${b.k}" aria-pressed="${treeBranch === b.k}">${esc(b.t)}</button>`).join('')}</div>` : ''}<div class="tree" id="tw">
      <svg id="tsvg" xmlns="http://www.w3.org/2000/svg"><g id="tg"><g class="tlines">${parts.lines}</g><g class="tlabels">${parts.labels}</g>${parts.nodes}</g></svg>
      <div class="tctl"><button class="iconbtn" data-z="in" aria-label="Zoom in">${icon('plus', 20)}</button><button class="iconbtn" data-z="out" aria-label="Zoom out"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg></button><button class="iconbtn" data-z="fit" aria-label="Show everyone"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><button class="iconbtn" data-z="me" aria-label="Back to you"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/></svg></button></div>
    </div>
    <div class="row" style="margin-top:10px"><label class="sr" for="tfind">Find someone in the tree</label><input id="tfind" class="search" type="search" placeholder="Find someone" autocomplete="off" style="margin:0"></div>
    <div class="chips" id="tfound" style="margin-top:8px"></div>
    <button class="btn ghost block" id="tsave" style="margin-top:10px">Save the tree as a picture</button>
    <p class="small muted" style="margin:10px 0 0">Drag to move around, pinch or use + and − to zoom. Tap someone to open them. To put someone under the right branch, edit them and choose their parents.</p>`;
  const wrap = host.querySelector('#tw'), g = host.querySelector('#tg');
  let k = 1, tx = 0, ty = 0;
  const apply = (smooth) => { g.style.transition = smooth ? 'transform .3s ease' : 'none'; g.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; };
  const size = () => wrap.getBoundingClientRect();
  const clampK = (v) => Math.min(2.5, Math.max(0.15, v));
  const zoomAt = (nk, cx, cy, smooth) => { nk = clampK(nk); tx = cx - (cx - tx) * nk / k; ty = cy - (cy - ty) * nk / k; k = nk; apply(smooth); };
  const centerOn = (n, nk, smooth) => { const r = size(); k = clampK(nk); tx = r.width / 2 - n.x * k; ty = r.height / 2 - n.y * k; apply(smooth); };
  const fit = (smooth) => {
    const r = size(), bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    k = clampK(Math.min(r.width / bw, r.height / bh, 1.1));
    tx = (r.width - bw * k) / 2 - box.x0 * k; ty = (r.height - bh * k) / 2 - box.y0 * k; apply(smooth);
  };
  const meNode = L.all.find(n => n.me);
  // A big family would be tiny when it all fits, so start on you at a readable size instead.
  const start = () => { fit(false); if (k < 0.6) centerOn(meNode, 0.85, false); };
  requestAnimationFrame(start);

  const pts = new Map();
  let downAt = null, moved = 0, pinch = null;
  wrap.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.tctl')) return;
    wrap.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { downAt = { x: e.clientX, y: e.clientY, node: e.target.closest('[data-pid]') }; moved = 0; }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k }; moved = 99; }
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId), cur = { x: e.clientX, y: e.clientY };
    pts.set(e.pointerId, cur);
    if (pts.size === 1) { tx += cur.x - prev.x; ty += cur.y - prev.y; moved += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y); apply(false); }
    else if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()], r = size();
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
      // Move with the fingers' midpoint as well as zooming around it.
      const pcx = cx - (cur.x - prev.x) / 2, pcy = cy - (cur.y - prev.y) / 2;
      tx += cx - pcx; ty += cy - pcy;
      zoomAt(pinch.k * d / pinch.d, cx, cy, false);
    }
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size && downAt && moved < 8 && downAt.node) openNode(downAt.node.dataset.pid);
    if (!pts.size) downAt = null;
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; downAt = null; });
  wrap.addEventListener('wheel', (e) => { e.preventDefault(); const r = size(); zoomAt(k * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top, false); }, { passive: false });
  wrap.addEventListener('keydown', (e) => { const n = e.target.closest('[data-pid]'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openNode(n.dataset.pid); } });
  host.querySelector('.tctl').onclick = (e) => {
    const b = e.target.closest('[data-z]'); if (!b) return;
    const r = size();
    if (b.dataset.z === 'in') zoomAt(k * 1.35, r.width / 2, r.height / 2, true);
    if (b.dataset.z === 'out') zoomAt(k / 1.35, r.width / 2, r.height / 2, true);
    if (b.dataset.z === 'fit') fit(true);
    if (b.dataset.z === 'me') centerOn(meNode, Math.max(k, 0.85), true);
  };
  const flash = (id) => { const el = g.querySelector(`[data-pid="${CSS.escape(id)}"]`); if (!el) return; el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 1600); };
  host.querySelector('#tsave').onclick = () => saveTreeImage(pick ? new Set([...pick.ids].filter(id => id !== 'me')) : null, pick ? pick.t : '');
  const tbr = host.querySelector('#tbr'); tbr && (tbr.onclick = (e) => { const c = e.target.closest('[data-br]'); if (!c) return; treeBranch = c.dataset.br; if (treeBranch !== 'f:' + treeFocus) treeFocus = null; drawTree(host); });
  const on = tbr && tbr.querySelector('[aria-pressed="true"]'); if (on && treeBranch !== 'all') tbr.scrollLeft = on.offsetLeft - 16;
  const found = host.querySelector('#tfound');
  host.querySelector('#tfind').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    const hits = q ? L.all.filter(n => !n.me && (n.name.toLowerCase().includes(q) || n.relation.toLowerCase().includes(q))).slice(0, 6) : [];
    found.innerHTML = hits.map(n => `<button class="chip" data-f="${n.id}"><span class="serif">${esc(n.name)}</span>${n.relation ? ` <span class="small muted">${esc(n.relation)}</span>` : ''}</button>`).join('') || (q ? '<span class="small muted">No one by that name.</span>' : '');
    if (hits.length === 1) { centerOn(hits[0], Math.max(k, 1), true); flash(hits[0].id); }
  };
  found.onclick = (e) => { const c = e.target.closest('[data-f]'); if (!c) return; const n = L.all.find(x => x.id === c.dataset.f); centerOn(n, Math.max(k, 1), true); flash(n.id); };
}
function openNode(id) {
  // On a big tree, a tap offers to zoom into that person's own family first, like stepping into one part of a web.
  const host = document.querySelector('#treehost') || document.getElementById('tw')?.parentElement;
  if (S.people.length < 10 || !host) return go(id === 'me' ? '#/settings' : '#/person/' + id);
  if (id === 'me') return sheet(`<h2>${H(S.name || 'You')}</h2>
    <button class="btn block" data-fam style="margin-top:10px">Show your close family</button>
    <button class="btn ghost block" data-page style="margin-top:10px">Open your settings</button>`, (el, close) => {
    el.querySelector('[data-fam]').onclick = () => { close(); treeFocus = null; treeBranch = 'close'; drawTree(host); };
    el.querySelector('[data-page]').onclick = () => { close(); go('#/settings'); };
  });
  const p = personById(id);
  if (!p) return;
  sheet(`<h2>${H(p.name)}</h2>${p.relation ? `<p class="muted" style="margin-top:-6px">${esc(p.relation)}</p>` : ''}
    <button class="btn block" data-fam style="margin-top:10px">Show ${esc(p.name)}’s family</button>
    <button class="btn ghost block" data-page style="margin-top:10px">Open their page</button>`, (el, close) => {
    el.querySelector('[data-fam]').onclick = () => { close(); treeFocus = id; treeBranch = 'f:' + id; drawTree(host); };
    el.querySelector('[data-page]').onclick = () => { close(); go('#/person/' + id); };
  });
}
