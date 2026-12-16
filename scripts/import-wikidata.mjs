#!/usr/bin/env node
// Imports thousands of dated people and events from Wikidata (CC0 data) into
// public/data/wikidata-items.json. Runs in GitHub Actions (weekly and on deploy).
//
// Each group is one SPARQL query: a class or occupation, a category on the timeline,
// and a minimum number of Wikipedia language editions ("sitelinks") so only notable
// things come in. If a query fails, the previous rows for that group are kept.
//
//   node scripts/import-wikidata.mjs            # all groups
//   node scripts/import-wikidata.mjs wars arts  # only groups whose id starts with these

import { readFile, writeFile, mkdir } from 'node:fs/promises';

const OUT = new URL('../public/data/wikidata-items.json', import.meta.url);
const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'TimelineOfEverything/0.2 (https://github.com/CVBS245/timeline-of-everything; build script)';

// ---- what to import ----------------------------------------------------------
// People: [id, category, occupation QID, min sitelinks, max rows]
const PEOPLE = [
  ['leaders-politician', 'leaders', 'Q82955', 60, 900, { subquery: true }],
  ['leaders-monarch', 'leaders', 'Q116', 45, 500],
  ['leaders-military', 'leaders', 'Q189290', 50, 200],
  ['leaders-diplomat', 'leaders', 'Q193391', 60, 150],
  ['leaders-revolutionary', 'leaders', 'Q3242115', 45, 200],
  ['religion-philosopher', 'religion', 'Q4964182', 40, 500],
  ['religion-theologian', 'religion', 'Q1234713', 40, 200],
  ['religion-priest', 'religion', 'Q250867', 60, 150],
  ['science-physicist', 'science', 'Q169470', 40, 300],
  ['science-chemist', 'science', 'Q593644', 40, 250],
  ['science-mathematician', 'science', 'Q170790', 40, 300],
  ['science-astronomer', 'science', 'Q11063', 35, 200],
  ['science-biologist', 'science', 'Q864503', 35, 200],
  ['science-physician', 'science', 'Q39631', 55, 200],
  ['science-inventor', 'science', 'Q205375', 35, 250],
  ['science-engineer', 'science', 'Q81096', 50, 150],
  ['science-economist', 'science', 'Q188094', 45, 150],
  ['science-computer', 'science', 'Q82594', 35, 120],
  ['science-psychologist', 'science', 'Q212980', 40, 100],
  ['exploration-explorer', 'exploration', 'Q11900058', 30, 250],
  ['exploration-astronaut', 'exploration', 'Q11631', 35, 120],
  ['exploration-aviator', 'exploration', 'Q2095549', 35, 100],
  ['arts-painter', 'arts', 'Q1028181', 50, 500],
  ['arts-sculptor', 'arts', 'Q1281618', 40, 150],
  ['arts-architect', 'arts', 'Q42973', 40, 150],
  ['arts-writer', 'arts', 'Q36180', 70, 700, { subquery: true }],
  ['arts-poet', 'arts', 'Q49757', 60, 300],
  ['arts-playwright', 'arts', 'Q214917', 55, 200],
  ['arts-composer', 'arts', 'Q36834', 50, 400],
  ['arts-singer', 'arts', 'Q177220', 90, 300],
  ['arts-actor', 'arts', 'Q10800557', 100, 300],
  ['arts-director', 'arts', 'Q2526255', 70, 200],
  ['arts-photographer', 'arts', 'Q33231', 40, 80],
  ['sports-football', 'sports', 'Q937857', 70, 400],
  ['sports-basketball', 'sports', 'Q3665646', 50, 150],
  ['sports-tennis', 'sports', 'Q10833314', 45, 150],
  ['sports-athletics', 'sports', 'Q11513337', 45, 200],
  ['sports-boxer', 'sports', 'Q11338576', 40, 100],
  ['sports-racing', 'sports', 'Q10841764', 45, 150],
  ['sports-chess', 'sports', 'Q10873124', 40, 100],
  ['sports-swimmer', 'sports', 'Q10843402', 40, 100],
  ['sports-cyclist', 'sports', 'Q2309784', 40, 100],
  ['sports-baseball', 'sports', 'Q10871364', 35, 100],
  ['sports-amfootball', 'sports', 'Q19204627', 35, 80],
  ['sports-cricket', 'sports', 'Q12299841', 35, 100],
  ['sports-golf', 'sports', 'Q11303721', 35, 60],
  ['sports-icehockey', 'sports', 'Q11774891', 45, 80],
];

// Things: [id, category, class QIDs, min sitelinks, max rows, options]
//   options.ongoing: no end date means it still exists (countries)
//   options.where: extra SPARQL instead of "instance of class"
const THINGS = [
  ['wars-war', 'wars', ['Q198', 'Q8465', 'Q103495'], 25, 900],
  ['wars-revolution', 'wars', ['Q10931', 'Q124734', 'Q2223653'], 22, 300],
  ['wars-battle', 'wars', ['Q178561', 'Q188055'], 30, 900],
  ['wars-genocide', 'wars', ['Q41397'], 25, 60],
  ['wars-coup', 'wars', ['Q45382'], 30, 80],
  ['empires-historical', 'empires', ['Q3024240', 'Q48349', 'Q417175', 'Q1250464'], 30, 900, { requireEnd: true, earliest: true }],
  ['empires-dynasty', 'empires', ['Q164950'], 30, 300, { earliest: true }],
  ['empires-state', 'empires', ['Q3624078'], 80, 250, { ongoing: true, earliest: true }],
  ['empires-treaty', 'empires', ['Q131569'], 30, 250],
  ['exploration-expedition', 'exploration', ['Q2401485'], 20, 150],
  ['exploration-spaceflight', 'exploration', ['Q752783', 'Q5916', 'Q2133344', 'Q26529', 'Q40218'], 30, 250],
  ['science-element', 'science', ['Q11344'], 0, 150],
  ['arts-painting', 'arts', ['Q3305213'], 30, 300],
  ['arts-literary', 'arts', ['Q7725634', 'Q8261'], 60, 400],
  ['arts-film', 'arts', ['Q11424'], 60, 300],
  ['arts-opera', 'arts', ['Q1344'], 25, 120],
  ['arts-album', 'arts', ['Q482994'], 40, 120],
  ['arts-building', 'arts', ['Q839954', 'Q16560', 'Q44539', 'Q16970', 'Q2977', 'Q33506', 'Q4989906', 'Q12518'], 60, 300],
  ['sports-olympics', 'sports', [], 25, 80, { where: 'VALUES ?cls { wd:Q159821 wd:Q82414 wd:Q5389 } ?item wdt:P31/wdt:P279? ?cls .' }],
  ['sports-worldcup', 'sports', [], 30, 40, { where: '?item wdt:P3450 wd:Q19317 .' }],
  ['disasters-earthquake', 'disasters', ['Q7944'], 30, 250],
  ['disasters-eruption', 'disasters', ['Q7692360'], 20, 100],
  ['disasters-cyclone', 'disasters', ['Q8092', 'Q2331851', 'Q15058929'], 30, 120],
  ['disasters-epidemic', 'disasters', ['Q44512', 'Q12184'], 20, 150],
  ['disasters-famine', 'disasters', ['Q168247'], 20, 100],
  ['disasters-tsunami', 'disasters', ['Q8070'], 25, 50],
  ['disasters-aviation', 'disasters', ['Q744913'], 40, 120],
];

// ---- queries ----------------------------------------------------------------
const tv = (prop, v) => `OPTIONAL { ?item p:${prop}/psv:${prop} [ wikibase:timeValue ?${v} ; wikibase:timePrecision ?${v}p ] . }`;

function peopleQuery(occ, minSl, limit, opts = {}) {
  // Most occupations are quick to query directly. For huge ones (politicians, writers) a
  // sub-query that only reads sitelinks runs first, so the rest only touches notable people.
  const pick = opts.subquery
    ? `{ SELECT ?item ?sl WHERE { ?item wdt:P106 wd:${occ} ; wikibase:sitelinks ?sl . FILTER(?sl >= ${minSl}) } }
  ?item wdt:P31 wd:Q5 .`
    : `?item wdt:P106 wd:${occ} ; wdt:P31 wd:Q5 ; wikibase:sitelinks ?sl .
  FILTER(?sl >= ${minSl})`;
  return `SELECT ?item ?itemLabel ?itemDescription ?article ?sl ?b ?bp ?d ?dp WHERE {
  ${pick}
  ?item p:P569/psv:P569 [ wikibase:timeValue ?b ; wikibase:timePrecision ?bp ] .
  ${tv('P570', 'd')}
  ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY DESC(?sl)
LIMIT ${limit * 3}`;
}

function thingsQuery(classes, minSl, limit, where) {
  const match = where ?? `VALUES ?cls { ${classes.map((c) => `wd:${c}`).join(' ')} } ?item wdt:P31 ?cls .`;
  return `SELECT ?item ?itemLabel ?itemDescription ?article ?sl ?s1 ?s1p ?s2 ?s2p ?s3 ?s3p ?s4 ?s4p ?s5 ?s5p ?e1 ?e1p ?e2 ?e2p WHERE {
  ${match}
  ?item wikibase:sitelinks ?sl .
  FILTER(?sl >= ${minSl})
  ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  ${tv('P580', 's1')}
  ${tv('P585', 's2')}
  ${tv('P571', 's3')}
  ${tv('P577', 's4')}
  ${tv('P575', 's5')}
  ${tv('P582', 'e1')}
  ${tv('P576', 'e2')}
  FILTER(BOUND(?s1) || BOUND(?s2) || BOUND(?s3) || BOUND(?s4) || BOUND(?s5))
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY DESC(?sl)
LIMIT ${limit * 4}`;
}

async function sparql(query) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'User-Agent': UA,
        Accept: 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ query }),
      signal: AbortSignal.timeout(70_000),
    }).catch((e) => ({ ok: false, status: 0, statusText: String(e), headers: new Headers() }));
    if (res.ok) return (await res.json()).results.bindings;
    const wait = Number(res.headers.get('retry-after') ?? 0) * 1000 || attempt * 15_000;
    console.warn(`  attempt ${attempt} failed: ${res.status} ${res.statusText ?? ''}; waiting ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error('query failed twice');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- dates ------------------------------------------------------------------
const NOW_YEAR = new Date().getUTCFullYear() + new Date().getUTCMonth() / 12;
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
function ymd(y, m, d) {
  const doy = CUM[m - 1] + d + (m > 2 && isLeap(y) ? 1 : 0);
  return y + (doy - 1) / (isLeap(y) ? 366 : 365);
}

/** RDF time (XSD 1.1, year 0 = 1 BCE) + precision -> [decimal year, precision name] */
function parseTime(value, precision) {
  const m = /^(-?)(\d+)-(\d\d)-(\d\d)/.exec(value);
  if (!m) return null;
  const y = (m[1] ? -1 : 1) * Number(m[2]);
  const p = Number(precision);
  const mo = Math.min(12, Math.max(1, Number(m[3])));
  const d = Math.min(28 + 3, Math.max(1, Number(m[4])));
  let t;
  let name;
  if (p >= 11) { t = ymd(y, mo, Math.min(d, [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1])); name = 'day'; }
  else if (p === 10) { t = ymd(y, mo, 1); name = 'month'; }
  else if (p === 9) { t = y; name = 'year'; }
  else if (p === 8) { t = y; name = 'decade'; }
  else if (p >= 6) { t = y; name = 'century'; }
  else { t = y; name = NOW_YEAR - y > 1e6 ? 'mya' : 'ka'; }
  return [round(t), name, p];
}
const round = (t) => Math.round(t * 1e5) / 1e5;

/** Pick the best of several values: highest precision, then earliest. */
function best(cands, earliest = false) {
  const c = cands.filter(Boolean);
  if (earliest) return c.sort((a, b) => a[0] - b[0])[0] ?? null;
  return c.sort((a, b) => b[2] - a[2] || a[0] - b[0])[0] ?? null;
}

// People are filed under the category that matches the first role named in their
// Wikidata description ("English footballer", "43rd president of the United States"),
// because occupation lists are long (Leonardo da Vinci is also listed as a diplomat).
const ROLE_WORDS = [
  ['leaders', /\b(president|prime minister|chancellor|king|queen|emperor|empress|monarch|pharaoh|sultan|tsar|czar|shah|khan|caliph|ruler|statesman|stateswoman|politician|dictator|general|admiral|military|governor|prince|princess|duke|regent|revolutionary|activist|leader|vice president|senator)\b/],
  ['religion', /\b(philosopher|theologian|pope|saint|prophet|religious|priest|rabbi|bishop|archbishop|cardinal|monk|nun|imam|preacher|missionary|reformer|mystic|guru)\b/],
  ['science', /\b(physicist|chemist|mathematician|astronomer|biologist|scientist|physician|inventor|engineer|economist|computer|psychologist|psychoanalyst|naturalist|geologist|polymath|botanist|zoologist|geneticist|neurologist|surgeon|entrepreneur|businessman|businesswoman|programmer|logician|sociologist|anthropologist|historian|linguist)\b/],
  ['exploration', /\b(explorer|astronaut|cosmonaut|aviator|aviatrix|navigator|mountaineer|pilot)\b/],
  ['arts', /\b(writer|novelist|poet|playwright|dramatist|painter|sculptor|architect|composer|singer|musician|actor|actress|film|director|artist|author|songwriter|rapper|photographer|comedian|pianist|violinist|guitarist|conductor|dancer|filmmaker|screenwriter|television|band|cartoonist|designer|essayist|journalist)\b/],
  ['sports', /\b(footballer|soccer|player|athlete|boxer|racing|swimmer|cyclist|tennis|chess|golfer|sprinter|olympic|wrestler|skater|skier|gymnast|runner|jockey|cricketer|basketball|baseball|hockey|coach|motorcyclist|driver|martial)\b/],
];
function roleCategory(desc, fallback) {
  const d = (desc || '').toLowerCase();
  let bestCat = fallback;
  let bestPos = Infinity;
  for (const [cat, re] of ROLE_WORDS) {
    const m = re.exec(d);
    if (m && m.index < bestPos) {
      bestPos = m.index;
      bestCat = cat;
    }
  }
  return bestCat;
}

const val = (b, k) => b[k]?.value;
const titleFromArticle = (url) => decodeURIComponent(url.split('/wiki/')[1] ?? '');

// ---- run --------------------------------------------------------------------
async function runGroup(kind, spec) {
  const [id, category, what, minSl, limit, opts = {}] = spec;
  const q = kind === 'people' ? peopleQuery(what, minSl, limit, opts) : thingsQuery(what, minSl, limit, opts.where);
  const bindings = await sparql(q);

  // Group statement rows per item
  const byItem = new Map();
  for (const b of bindings) {
    const qid = val(b, 'item').split('/').pop();
    let e = byItem.get(qid);
    if (!e) {
      e = {
        qid,
        label: val(b, 'itemLabel'),
        desc: val(b, 'itemDescription') ?? '',
        wiki: titleFromArticle(val(b, 'article')),
        sl: Number(val(b, 'sl')),
        starts: [[], [], [], [], []],
        ends: [[], []],
      };
      byItem.set(qid, e);
    }
    if (kind === 'people') {
      if (b.b) e.starts[0].push(parseTime(val(b, 'b'), val(b, 'bp')));
      if (b.d) e.ends[0].push(parseTime(val(b, 'd'), val(b, 'dp')));
    } else {
      for (let i = 0; i < 5; i++) if (b[`s${i + 1}`]) e.starts[i].push(parseTime(val(b, `s${i + 1}`), val(b, `s${i + 1}p`)));
      for (let i = 0; i < 2; i++) if (b[`e${i + 1}`]) e.ends[i].push(parseTime(val(b, `e${i + 1}`), val(b, `e${i + 1}p`)));
    }
  }

  const rows = [];
  for (const e of byItem.values()) {
    if (!e.label || /^Q\d+$/.test(e.label)) continue; // no English name
    // First property (in priority order) that has a value
    const start = e.starts.map((c) => best(c, opts.earliest)).find(Boolean);
    if (!start) continue;
    const end = e.ends.map((c) => best(c)).find(Boolean) ?? null;
    if (opts.requireEnd && !end) continue;
    if (start[0] < -7_500_000 || start[0] > NOW_YEAR + 0.1) continue;
    let itemKind;
    let endT = end && end[0] > start[0] ? end : null;
    if (kind === 'people') {
      itemKind = 'person';
      if (endT && endT[0] - start[0] > 125) continue; // implausible lifespan
    } else if (endT) {
      itemKind = 'period';
    } else if (opts.ongoing) {
      itemKind = 'period';
    } else {
      itemKind = 'event';
    }
    if (endT && endT[0] > NOW_YEAR + 0.1) endT = null;
    const cat = kind === 'people' ? roleCategory(e.desc, category) : category;
    rows.push([e.qid, e.label, e.wiki, cat, itemKind, start[0], start[1], endT ? endT[0] : null, endT ? endT[1] : null, e.sl, e.desc.slice(0, 160)]);
    if (rows.length >= limit) break;
  }
  return rows;
}

async function main() {
  const only = process.argv.slice(2);
  let previous = { groups: {} };
  try {
    previous = JSON.parse(await readFile(OUT, 'utf8'));
  } catch { /* first run */ }

  const all = [...PEOPLE.map((s) => ['people', s]), ...THINGS.map((s) => ['things', s])];
  // Keep previous rows only for groups that still exist.
  const groups = {};
  for (const [, spec] of all) if (previous.groups?.[spec[0]]) groups[spec[0]] = previous.groups[spec[0]];
  let ok = 0;
  let failed = 0;
  for (const [kind, spec] of all) {
    const id = spec[0];
    if (only.length && !only.some((o) => id.startsWith(o))) continue;
    const t = Date.now();
    try {
      const rows = await runGroup(kind, spec);
      groups[id] = rows;
      ok++;
      const sample = rows.slice(0, 4).map((r) => `${r[1]} (${r[5]})`).join('; ');
      console.log(`✓ ${id}: ${rows.length} rows in ${((Date.now() - t) / 1000).toFixed(1)}s — ${sample}`);
    } catch (err) {
      failed++;
      console.warn(`✗ ${id}: ${err.message} (keeping ${groups[id]?.length ?? 0} previous rows)`);
    }
    await sleep(1500);
  }

  // Drop the same item appearing in several groups (keep the first).
  const seen = new Set();
  for (const id of Object.keys(groups)) {
    groups[id] = groups[id].filter((r) => (seen.has(r[0]) ? false : (seen.add(r[0]), true)));
  }
  const total = Object.values(groups).reduce((n, g) => n + g.length, 0);
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({
    generated: new Date().toISOString(),
    source: 'Wikidata (CC0), https://www.wikidata.org',
    groups,
  }));
  console.log(`\n${ok} groups updated, ${failed} failed. ${total} items written.`);
  if (ok === 0 && failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
