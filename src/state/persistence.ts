/**
 * A small key-value layer: IndexedDB (idb-keyval) first, then localStorage,
 * then memory. Private mode or disabled storage must never crash the app, so
 * every call here swallows errors and the app keeps running in memory.
 */
import { get as idbGet, set as idbSet } from 'idb-keyval';

export interface Driver {
  name: 'idb' | 'local' | 'memory';
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });

const memoryStore = new Map<string, string>();

export const memoryDriver: Driver = {
  name: 'memory',
  async get(k) {
    const v = memoryStore.get(k);
    return v === undefined ? undefined : JSON.parse(v);
  },
  async set(k, v) {
    memoryStore.set(k, JSON.stringify(v));
  },
};

const idbDriver: Driver = {
  name: 'idb',
  get: (k) => idbGet(k),
  set: (k, v) => idbSet(k, v),
};

/** Safe localStorage access (the getter itself may throw). */
export const local = {
  get(k: string): unknown {
    try {
      const v = window.localStorage.getItem(k);
      return v ? JSON.parse(v) : undefined;
    } catch {
      return undefined;
    }
  },
  raw(k: string): string | null {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: unknown): boolean {
    try {
      window.localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};

const localDriver: Driver = {
  name: 'local',
  async get(k) {
    return local.get(k);
  },
  async set(k, v) {
    if (!local.set(k, v)) throw new Error('localStorage write failed');
  },
};

async function probe(d: Driver): Promise<boolean> {
  try {
    await withTimeout(d.set('np3_probe', 1), 1500);
    return (await withTimeout(d.get('np3_probe'), 1500)) === 1;
  } catch {
    return false;
  }
}

let chosen: Promise<Driver> | null = null;
let active: Driver = memoryDriver;

export function driver(): Promise<Driver> {
  if (!chosen) {
    chosen = (async () => {
      try {
        if (typeof indexedDB !== 'undefined' && (await probe(idbDriver))) return (active = idbDriver);
      } catch {
        /* indexedDB getter may throw */
      }
      if (await probe(localDriver)) return (active = localDriver);
      return (active = memoryDriver);
    })();
  }
  return chosen;
}

export async function kvGet(key: string): Promise<unknown> {
  try {
    const d = await driver();
    return await withTimeout(d.get(key), 3000);
  } catch {
    return memoryDriver.get(key);
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  try {
    const d = await driver();
    await withTimeout(d.set(key, value), 3000);
  } catch {
    // Fall back to memory for the rest of this session.
    active = memoryDriver;
    chosen = Promise.resolve(memoryDriver);
    await memoryDriver.set(key, value);
  }
}

export const activeDriver = () => active.name;

/** sessionStorage, never throwing. Used only for the owner-view flag. */
export const session = {
  get(k: string): string | null {
    try {
      return window.sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      window.sessionStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

export const KEYS = { cfg: 'np3_cfg', job: 'np3_job', basket: 'np3_basket', saved: 'np3_saved' } as const;
