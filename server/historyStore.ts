import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AngleMode } from '../shared/mathEngine';

export interface HistoryEntry {
  id: string;
  expression: string;
  result: string;
  angleMode: AngleMode;
  timestamp: string;
}

const MAX_HISTORY_ENTRIES = 50;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const HISTORY_FILE = path.resolve(DATA_DIR, 'history.json');

// Verify resolved path stays strictly confined within DATA_DIR
if (!HISTORY_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid history storage path configuration.');
}

// Serialize disk writes to prevent concurrent race conditions
let writeQueue: Promise<void> = Promise.resolve();

async function ensureStorage(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(HISTORY_FILE);
  } catch {
    await fs.writeFile(HISTORY_FILE, '[]', 'utf8');
  }
}

async function readAllEntries(): Promise<HistoryEntry[]> {
  await ensureStorage();
  try {
    const raw = await fs.readFile(HISTORY_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is HistoryEntry =>
          item &&
          typeof item.id === 'string' &&
          typeof item.expression === 'string' &&
          typeof item.result === 'string' &&
          typeof item.timestamp === 'string'
      )
      .slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

async function writeEntries(entries: HistoryEntry[]): Promise<void> {
  await ensureStorage();
  const trimmed = entries.slice(0, MAX_HISTORY_ENTRIES);
  const tmpFile = path.resolve(DATA_DIR, `history.${randomUUID()}.tmp`);
  await fs.writeFile(tmpFile, JSON.stringify(trimmed, null, 2), 'utf8');
  await fs.rename(tmpFile, HISTORY_FILE);
}

export async function getHistory(): Promise<HistoryEntry[]> {
  return readAllEntries();
}

export async function addHistoryEntry(input: {
  expression: string;
  result: string;
  angleMode?: AngleMode;
  timestamp?: string;
}): Promise<HistoryEntry> {
  const entry: HistoryEntry = {
    id: randomUUID(),
    expression: input.expression,
    result: input.result,
    angleMode: input.angleMode ?? 'DEG',
    timestamp: input.timestamp ?? new Date().toISOString(),
  };

  const task = writeQueue.then(async () => {
    const existing = await readAllEntries();
    await writeEntries([entry, ...existing]);
  });
  writeQueue = task.catch(() => {});
  await task;

  return entry;
}

export async function clearHistory(): Promise<void> {
  const task = writeQueue.then(async () => {
    await writeEntries([]);
  });
  writeQueue = task.catch(() => {});
  await task;
}
