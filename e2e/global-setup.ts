import bcrypt from 'bcryptjs';
import { Client } from 'pg';
import { prepareTestDatabase, testDatabaseUrl } from '../tests/support/test-database';
import { PASSWORD, USERS } from './helpers';

const VERSES = ['א', 'ב', 'ג'];

export default async function globalSetup() {
  await prepareTestDatabase();
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    const password = await bcrypt.hash(PASSWORD, 4);
    for (const { email, name, role, status } of Object.values(USERS)) {
      await client.query(
        `INSERT INTO "User" (id, email, name, password, role, status, "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, now())`,
        [email, email, name, password, role, status],
      );
    }
    for (const [index, verse] of VERSES.entries()) {
      await client.query(
        `INSERT INTO "Source" (id, book, label, path, "bookIndex", "sourceIndex")
         VALUES ($1, 'בראשית', $2, $3, 0, $4)`,
        [`genesis-${index}`, `בראשית א׳:${verse}׳`, `Genesis 1:${index + 1}`, index],
      );
    }
  } finally {
    await client.end();
  }
}
