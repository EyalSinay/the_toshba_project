// Temporary: removed before the merge.
import pg from 'pg';
const pool = new pg.Pool({
  host: 'localhost',
  user: 'postgres',
  password: 'postgres',
  database: 'measure_test',
  max: 20,
});
const COUNT = 5000;
const text = Array.from({ length: 20000 }, () =>
  String.fromCharCode(0x5d0 + Math.floor(Math.random() * 27)),
).join('');
const doc = (n) =>
  JSON.stringify({ type: 'doc', content: [{ type: 'text', text: n + text.slice(0, 10000) }] });

await pool.query(
  `INSERT INTO "User" (id, email, name, "updatedAt") VALUES ('u', 'u@example.com', 'u', now())`,
);
await pool.query(
  `INSERT INTO "ArticleSnapshot" (id) SELECT 's' || n FROM generate_series(1, ${COUNT}) n`,
);
await pool.query(
  `INSERT INTO "ArticleRevision" (id, title, content, "createdByUserId", "snapshotId", "updatedAt")
   SELECT 'r' || n, 't', $1::jsonb, 'u', 's' || n, now() FROM generate_series(1, ${COUNT}) n`,
  [doc(0)],
);

const TABLES = ['ArticleRevision', 'ArticleSnapshot'];
const triggers = async (state) => {
  for (const table of TABLES) await pool.query(`ALTER TABLE "${table}" ${state} TRIGGER USER`);
};

for (const table of [...TABLES, 'ExportChange']) {
  await pool.query(`ALTER TABLE "${table}" SET (autovacuum_enabled = false)`);
}
await pool.query("ALTER SYSTEM SET max_wal_size = '16GB'");
await pool.query("ALTER SYSTEM SET checkpoint_timeout = '30min'");
await pool.query('SELECT pg_reload_conf()');

async function save(n) {
  const client = await pool.connect();
  const start = performance.now();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM "ArticleRevision" WHERE id = $1 FOR UPDATE', ['r' + n]);
    await client.query(
      'UPDATE "ArticleSnapshot" SET "contentLength" = "contentLength" + 1 WHERE id = $1',
      ['s' + n],
    );
    await client.query(
      'UPDATE "ArticleRevision" SET content = $2::jsonb, "updatedAt" = now() WHERE id = $1',
      ['r' + n, doc(n)],
    );
    await client.query('COMMIT');
  } finally {
    client.release();
  }
  return performance.now() - start;
}

async function run(users, ms) {
  const end = performance.now() + ms;
  const times = [];
  await Promise.all(
    Array.from({ length: users }, async () => {
      while (performance.now() < end) times.push(await save(1 + Math.floor(Math.random() * COUNT)));
    }),
  );
  return times;
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const results = { DISABLE: { one: [], many: [] }, ENABLE: { one: [], many: [] } };
await run(20, 3000); // warm-up
const ROUNDS = 24;
for (let round = 0; round < ROUNDS; round++) {
  const order = round % 2 ? ['ENABLE', 'DISABLE'] : ['DISABLE', 'ENABLE'];
  for (const state of order) {
    await triggers(state);
    await run(20, 50); // the first saves plan their queries again
    results[state].one.push(median(await run(1, 400)));
    results[state].many.push((await run(20, 700)).length / 0.7);
  }
}
for (const [state, { one, many }] of Object.entries(results)) {
  console.log(
    state,
    'ms per save:',
    median(one).toFixed(2),
    '| saves per second:',
    Math.round(median(many)),
  );
}
const ratios = (key) =>
  results.ENABLE[key].map((x, n) => x / results.DISABLE[key][n]).sort((a, b) => a - b);
for (const key of ['one', 'many']) {
  const list = ratios(key);
  console.log(
    'ratio',
    key,
    'median',
    median(list).toFixed(3),
    'quartiles',
    list[6].toFixed(3),
    list[17].toFixed(3),
    'per save',
  );
}
await pool.end();
