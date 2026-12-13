/** App state: React context + useReducer, persisted on every change. */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { DEF, SAMPLE } from '../engine/defaults';
import { clone } from '../engine/num';
import { compute } from '../engine/pricing';
import type { Basket, Config, Job, Result, SavedDoc } from '../engine/types';
import { loadAll } from './migrate';
import { KEYS, kvSet, session } from './persistence';

export interface State {
  hydrated: boolean;
  cfg: Config;
  job: Job;
  basket: Basket;
  saved: SavedDoc[];
  owner: boolean;
}

type Up<T> = T | ((prev: T) => T);
type Action =
  | { type: 'hydrate'; cfg: Config; job: Job; basket: Basket; saved: SavedDoc[] }
  | { type: 'cfg'; up: Up<Config> }
  | { type: 'job'; up: Up<Job> }
  | { type: 'basket'; up: Up<Basket> }
  | { type: 'saved'; up: Up<SavedDoc[]> }
  | { type: 'owner'; on: boolean };

const apply = <T,>(prev: T, up: Up<T>): T => (typeof up === 'function' ? (up as (p: T) => T)(prev) : up);

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'hydrate':
      return { ...s, hydrated: true, cfg: a.cfg, job: a.job, basket: a.basket, saved: a.saved };
    case 'cfg':
      return { ...s, cfg: apply(s.cfg, a.up) };
    case 'job':
      return { ...s, job: apply(s.job, a.up) };
    case 'basket':
      return { ...s, basket: apply(s.basket, a.up) };
    case 'saved':
      return { ...s, saved: apply(s.saved, a.up) };
    case 'owner':
      return { ...s, owner: a.on };
  }
}

interface Ctx {
  state: State;
  setCfg(up: Up<Config>): void;
  setJob(up: Up<Job>): void;
  setBasket(up: Up<Basket>): void;
  setSaved(up: Up<SavedDoc[]>): void;
  setOwner(on: boolean): void;
}

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    hydrated: false,
    cfg: clone(DEF),
    job: clone(SAMPLE),
    basket: { items: [] },
    saved: [],
    owner: session.get('np3_owner') === '1',
  }));

  useEffect(() => {
    let live = true;
    loadAll()
      .then((d) => live && dispatch({ type: 'hydrate', cfg: d.cfg, job: d.job, basket: d.basket, saved: d.saved }))
      .catch(
        () =>
          live && dispatch({ type: 'hydrate', cfg: clone(DEF), job: clone(SAMPLE), basket: { items: [] }, saved: [] }),
      );
    return () => {
      live = false;
    };
  }, []);

  // Persist each slice when it changes, but never before the stored data has been read.
  const first = useRef(true);
  useEffect(() => {
    if (!state.hydrated) return;
    if (first.current) {
      first.current = false;
      // write once after hydrate so migrated v2.1 data lands in np3_* keys
      void kvSet(KEYS.cfg, state.cfg);
      void kvSet(KEYS.job, state.job);
      void kvSet(KEYS.basket, state.basket);
      void kvSet(KEYS.saved, state.saved);
    }
  }, [state.hydrated, state.cfg, state.job, state.basket, state.saved]);
  useEffect(() => {
    if (state.hydrated && !first.current) void kvSet(KEYS.cfg, state.cfg);
  }, [state.hydrated, state.cfg]);
  useEffect(() => {
    if (state.hydrated && !first.current) void kvSet(KEYS.job, state.job);
  }, [state.hydrated, state.job]);
  useEffect(() => {
    if (state.hydrated && !first.current) void kvSet(KEYS.basket, state.basket);
  }, [state.hydrated, state.basket]);
  useEffect(() => {
    if (state.hydrated && !first.current) void kvSet(KEYS.saved, state.saved);
  }, [state.hydrated, state.saved]);

  const setCfg = useCallback((up: Up<Config>) => dispatch({ type: 'cfg', up }), []);
  const setJob = useCallback((up: Up<Job>) => dispatch({ type: 'job', up }), []);
  const setBasket = useCallback((up: Up<Basket>) => dispatch({ type: 'basket', up }), []);
  const setSaved = useCallback((up: Up<SavedDoc[]>) => dispatch({ type: 'saved', up }), []);
  const setOwner = useCallback((on: boolean) => {
    session.set('np3_owner', on ? '1' : '0');
    dispatch({ type: 'owner', on });
  }, []);

  const value = useMemo(
    () => ({ state, setCfg, setJob, setBasket, setSaved, setOwner }),
    [state, setCfg, setJob, setBasket, setSaved, setOwner],
  );
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside StoreProvider');
  return c;
}

/** Live price for the job in the form. */
export function useResult(): Result {
  const { state } = useStore();
  return useMemo(() => compute(state.job, state.cfg), [state.job, state.cfg]);
}
