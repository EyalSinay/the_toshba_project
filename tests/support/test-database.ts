import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';

/**
 * The database the tests may empty. It is named in its own variable and must end
 * with `_test`, so a run can never touch a database that holds real data.
 */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url)
    throw new Error('Set TEST_DATABASE_URL to an empty database whose name ends with _test');
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('The database in TEST_DATABASE_URL must have a name that ends with _test');
  }
  return url;
}

/** Applies the migrations and empties every table but the ones they fill. */
export async function prepareTestDatabase(): Promise<void> {
  const url = testDatabaseUrl();
  execFileSync(
    process.execPath,
    [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'],
    { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' },
  );
  await emptyTestDatabase();
}

export async function emptyTestDatabase(): Promise<void> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables
       WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'Dataset')`,
    );
    const tables = rows.map(({ tablename }) => `"${tablename}"`).join(', ');
    await client.query(`TRUNCATE ${tables} CASCADE`);
  } finally {
    await client.end();
  }
}
