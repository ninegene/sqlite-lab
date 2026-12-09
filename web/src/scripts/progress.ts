// Progress is kept in this browser only: the ids of the labs whose quiz was passed.
// Storage can be blocked (private mode, policy), so every call may report failure.
const KEY = 'sqlite-lab.progress.v1';

const validId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-z0-9-]{1,120}$/.test(id);

export function readCompleted(): Set<string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter(validId) : []);
  } catch {
    return new Set();
  }
}

function write(ids: Set<string>): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
    return true;
  } catch {
    return false;
  }
}

export function markCompleted(id: string): boolean {
  const ids = readCompleted();
  ids.add(id);
  return write(ids);
}

export function clearProgress(): boolean {
  try {
    localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
