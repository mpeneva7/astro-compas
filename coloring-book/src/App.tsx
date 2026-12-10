import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import Library from './screens/Library/Library';
import { findIllustration } from './config/illustrations';

// The coloring screen (and the drawing engine) is a separate chunk.
const Coloring = lazy(() => import('./screens/Coloring/Coloring'));

/**
 * Two screens only: Library ⇄ Coloring. History API entries make the Android
 * back gesture / browser back button return to the library.
 */
export default function App() {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    // A (re)launch is a new session: always start at the library, never at a stale history entry.
    if (window.history.state) window.history.replaceState(null, '');
    const onPop = (e: PopStateEvent) => {
      const id = (e.state as { ill?: string } | null)?.ill ?? null;
      setCurrent(id && findIllustration(id) ? id : null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const open = useCallback((id: string) => {
    window.history.pushState({ ill: id }, '');
    setCurrent(id);
  }, []);

  const back = useCallback(() => {
    if ((window.history.state as { ill?: string } | null)?.ill) window.history.back();
    else setCurrent(null);
  }, []);

  if (!current) return <Library onOpen={open} />;
  return (
    <Suspense fallback={null}>
      <Coloring key={current} illustrationId={current} onBack={back} />
    </Suspense>
  );
}
