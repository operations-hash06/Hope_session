import { useEffect, useRef, useState } from 'react';

/** Re-renders every `ms` so countdowns stay live. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Calls `fn` every `ms` while `enabled`, skipping a tick if the previous call is still running. */
export function usePolling(fn, ms, enabled = true) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!enabled) return undefined;
    let busy = false;
    let stopped = false;
    const tick = async () => {
      if (busy || stopped || document.hidden) return;
      busy = true;
      try {
        await fnRef.current();
      } catch {
        // transient errors are ignored; next tick retries
      } finally {
        busy = false;
      }
    };
    const t = setInterval(tick, ms);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms, enabled]);
}

/** Debounced callback that can also be flushed immediately. */
export function useDebounced(fn, ms) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef(null);
  const pendingArgs = useRef(null);
  const api = useRef(null);
  if (!api.current) {
    api.current = {
      call: (...args) => {
        pendingArgs.current = args;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          const a = pendingArgs.current;
          pendingArgs.current = null;
          if (a) fnRef.current(...a);
        }, ms);
      },
      flush: () => {
        clearTimeout(timer.current);
        const a = pendingArgs.current;
        pendingArgs.current = null;
        if (a) return fnRef.current(...a);
        return undefined;
      },
      pending: () => pendingArgs.current != null
    };
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  return api.current;
}

export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso, now = Date.now()) {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}
