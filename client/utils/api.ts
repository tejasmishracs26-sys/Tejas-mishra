import type { AngleMode, HistoryItem } from '../types';

export class ServerUnreachableError extends Error {
  constructor(message = 'Backend server is unreachable.') {
    super(message);
    this.name = 'ServerUnreachableError';
  }
}

export class CalculationApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalculationApiError';
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    throw new ServerUnreachableError(
      err instanceof Error ? err.message : 'Unable to connect to calculation server.'
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetchWithTimeout('/api/health', { method: 'GET' }, 3000);
    return res.ok;
  } catch {
    return false;
  }
}

export async function calculateRemote(
  expression: string,
  angleMode: AngleMode,
  ans: number
): Promise<{ result: number; formatted: string }> {
  const res = await fetchWithTimeout('/api/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expression, angleMode, ans }),
  });

  if (res.status >= 500) {
    throw new ServerUnreachableError('Calculation server returned an internal error.');
  }

  let data: { result?: number; formatted?: string; error?: string } = {};
  try {
    data = await res.json();
  } catch {
    throw new ServerUnreachableError('Invalid response received from server.');
  }

  if (!res.ok) {
    throw new CalculationApiError(data.error || 'Invalid calculation expression.');
  }

  if (typeof data.result !== 'number' || typeof data.formatted !== 'string') {
    throw new ServerUnreachableError('Malformed response from calculation server.');
  }

  return { result: data.result, formatted: data.formatted };
}

export async function fetchHistory(): Promise<HistoryItem[]> {
  const res = await fetchWithTimeout('/api/history', { method: 'GET' });
  if (!res.ok) {
    throw new ServerUnreachableError('Unable to load calculation history.');
  }
  const data = (await res.json()) as { history?: HistoryItem[] };
  return Array.isArray(data.history) ? data.history : [];
}

export async function saveHistoryEntry(entry: {
  expression: string;
  result: string;
  angleMode: AngleMode;
  timestamp: string;
}): Promise<HistoryItem> {
  const res = await fetchWithTimeout('/api/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });
  if (!res.ok) {
    throw new ServerUnreachableError('Unable to persist calculation history.');
  }
  const data = (await res.json()) as { entry: HistoryItem };
  return data.entry;
}

export async function clearRemoteHistory(): Promise<void> {
  const res = await fetchWithTimeout('/api/history', { method: 'DELETE' });
  if (!res.ok) {
    throw new ServerUnreachableError('Unable to clear remote history.');
  }
}
