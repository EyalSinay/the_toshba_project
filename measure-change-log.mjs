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

const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const results = { DISABLE: { one: [], many: [] }, ENABLE: { one: [], many: [] } };
await run(20, 3000); // warm-up
for (let round = 0; round < 4; round++) {
  const order = round % 2 ? ['ENABLE', 'DISABLE'] : ['DISABLE', 'ENABLE'];
  for (const state of order) {
    await triggers(state);
    results[state].one.push(average(await run(1, 3000)));
    results[state].many.push((await run(20, 4000)).length / 4);
  }
}
const marked = await pool.query('SELECT count(*)::int AS n FROM "ExportChange"');
for (const [state, { one, many }] of Object.entries(results)) {
  console.log(
    state,
    'ms per save:',
    average(one).toFixed(2),
    one.map((x) => x.toFixed(2)).join(' '),
    '| saves per second:',
    Math.round(average(many)),
    many.map(Math.round).join(' '),
  );
}
console.log('items in the log:', marked.rows[0].n);
await pool.end();
