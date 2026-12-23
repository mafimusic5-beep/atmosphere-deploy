// The immutable GeoNames catalogue and the forecast cache store original ranks.
// A sparse permutation controls publication only, including after a restart.
export function publicationPlan(db, ceiling, env = process.env) {
  const keep = Number(env.MF_INDEX_KEEP ?? 60);
  if (!Number.isSafeInteger(keep) || keep < 0) throw Error('Invalid MF_INDEX_KEEP');
  const list = value => [...new Set(value.split(',').map(s => s.trim()).filter(Boolean))];
  const markets = list((env.MF_INDEX_MARKETS ?? 'RU').toUpperCase());
  const ids = list(env.MF_INDEX_PRIORITY ?? '');
  if (markets.some(code => !/^[A-Z]{2}$/.test(code)) || ids.some(id => !/^[1-9]\d{0,11}$/.test(id)))
    throw Error('Use ISO country codes for MF_INDEX_MARKETS and GeoNames IDs for MF_INDEX_PRIORITY');

  const ranks = new Map(), slots = new Map();
  const rank = original => ranks.get(original) ?? original;
  const original = slot => slots.get(slot) ?? slot;
  let next = keep + 1;
  function promote(base) {
    const current = rank(base);
    if (current < next || next > ceiling) return;
    const displaced = original(next);
    ranks.set(base, next);
    slots.set(next, base);
    ranks.set(displaced, current);
    slots.set(current, displaced);
    next++;
  }
  const byId = db.prepare('SELECT rank FROM places WHERE id=? AND rank IS NOT NULL');
  for (const id of ids) {
    const row = byId.get(Number(id));
    if (!row) throw Error('Unknown or inactive MF_INDEX_PRIORITY ID ' + id);
    promote(row.rank);
  }

  // Bounded startup work even on a multi-million row catalogue. Explicit IDs
  // can target smaller towns anywhere in the catalogue. Alternate markets.
  if (markets.length && next <= ceiling) {
    const queues = new Map(markets.map(code => [code, []]));
    const candidates = db.prepare('SELECT rank,country,population FROM places WHERE rank BETWEEN ? AND ? ORDER BY rank');
    for (const row of candidates.iterate(keep + 1, keep + 50000)) {
      if (row.population > 0) queues.get(row.country)?.push(row);
    }
    const lists = [...queues.values()].map(queue => queue.sort((a,b) => b.population-a.population || a.rank-b.rank));
    for (let i=0; next<=ceiling && lists.some(rows => rows[i]); i++) {
      for (const rows of lists) if (rows[i]) promote(rows[i].rank);
    }
  }
  return {rank, original, ranks, keep, markets};
}

// TEMP objects are local to the SQLite connection. Reverting the release or
// changing markets never leaves remapped ranks in weather.sqlite.
export function publicationView(db, plan) {
  if (!plan?.ranks.size) {
    db.exec('CREATE TEMP VIEW published AS SELECT * FROM readiness');
    return;
  }
  db.exec('CREATE TEMP TABLE priority(base INTEGER PRIMARY KEY, slot INTEGER NOT NULL)');
  const put = db.prepare('INSERT INTO priority VALUES(?,?)');
  for (const [base,slot] of plan.ranks) put.run(base,slot);
  db.exec(`CREATE TEMP VIEW published AS
    SELECT r.id, coalesce(p.slot,r.rank) AS rank, r.country, r.expires
    FROM readiness r LEFT JOIN priority p ON p.base=r.rank`);
}
