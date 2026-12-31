import { useEffect, useRef } from 'react';
/** Re-runs refresh on a timer, so pages stay current even without a socket server. */
export function useLive(refresh: () => unknown, ms = 5000) {
  const ref = useRef(refresh);
  ref.current = refresh;
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) ref.current(); }, ms);
    return () => clearInterval(t);
  }, [ms]);
}
