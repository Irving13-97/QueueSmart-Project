import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { expect, it, vi } from 'vitest';

async function runSeed() {
  vi.resetModules();
  const { seedDefaultServices } = await import('../database/seed.js');
  const { default: db } = await import('../database/db.js');
  seedDefaultServices();
  db.close();
}

it('creates a persistent database and preserves services across repeated seeding', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'queuesmart-test-'));
  const filename = join(directory, 'queue.db');
  vi.stubEnv('DB_PATH', filename);
  try {
    vi.resetModules();
    await import('../database/setup.js');
    await runSeed();

    const first = new Database(filename);
    try {
      expect(first.prepare('SELECT COUNT(*) AS n FROM Service').get().n).toBe(3);
      first.prepare('UPDATE Service SET expected_duration = 42 WHERE service_name = ?').run('Express Oil Change');
    } finally {
      first.close();
    }

    await runSeed();
    const reopened = new Database(filename, { readonly: true });
    try {
      expect(reopened.prepare('SELECT service_name, expected_duration FROM Service ORDER BY service_id').all()).toEqual([
        { service_name: 'Express Oil Change', expected_duration: 42 },
        { service_name: 'Full Synthetic Service', expected_duration: 30 },
        { service_name: 'Tire Rotation & Inspection', expected_duration: 20 }
      ]);
    } finally {
      reopened.close();
    }
  } finally {
    vi.unstubAllEnvs();
    rmSync(directory, { recursive: true, force: true });
  }
});
