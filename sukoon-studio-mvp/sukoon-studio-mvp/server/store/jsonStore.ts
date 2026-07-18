import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';

async function ensureDir() { await fs.mkdir(config.dataDir, { recursive: true }); }

export async function readCollection<T>(name: string): Promise<T[]> {
  await ensureDir();
  const file = path.join(config.dataDir, `${name}.json`);
  try { return JSON.parse(await fs.readFile(file, 'utf8')) as T[]; }
  catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []; throw e; }
}

export async function writeCollection<T>(name: string, rows: T[]): Promise<void> {
  await ensureDir();
  await fs.writeFile(path.join(config.dataDir, `${name}.json`), JSON.stringify(rows, null, 2), 'utf8');
}

export async function insertRecord<T extends object>(name: string, record: T): Promise<T & { id: string }> {
  const rows = await readCollection<T & { id: string }>(name);
  const saved = { ...record, id: crypto.randomUUID() };
  rows.unshift(saved);
  await writeCollection(name, rows);
  return saved;
}

export async function findRecord<T extends { id: string }>(name: string, id: string): Promise<T | undefined> {
  return (await readCollection<T>(name)).find(row => row.id === id);
}

export async function upsertRecord<T extends { id: string }>(name: string, record: T): Promise<void> {
  const rows = await readCollection<T>(name);
  const index = rows.findIndex(row => row.id === record.id);
  if (index >= 0) rows[index] = record; else rows.unshift(record);
  await writeCollection(name, rows);
}
