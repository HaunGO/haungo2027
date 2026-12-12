import { useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, ScrollRestoration, useLocation, useNavigation } from 'react-router';
import { holdPreloader, releasePreloader } from './preloader';

/** Opening or closing the info dialog changes the URL but not the page. */
function pageOf(pathname: string): string {
  return pathname.replace(/\/info\/?$/, '');
}

/**
 * After a page change, keep focus on a control rail button that was used and announce the new
 * title; otherwise move focus to the new page's heading. Returns the live region's ref.
 */
function useRouteFocus() {
  const { pathname } = useLocation();
  const previousPage = useRef<string | undefined>(undefined);
  const announcer = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const page = pageOf(pathname);
    const previous = previousPage.current;
    previousPage.current = page;
    if (previous === undefined || previous === page) return;

    const heading = document.querySelector<HTMLElement>('[data-route-focus]');
    if (document.activeElement?.closest('[data-rail]')) {
      const region = announcer.current;
      if (region) region.textContent = heading?.textContent ?? document.title;
    } else {
      heading?.focus({ preventScroll: true });
    }
  }, [pathname]);

  return announcer;
}

export function RootLayout({ onReady }: { onReady?: () => void }) {
  const navigation = useNavigation();
  const announcer = useRouteFocus();

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  // A layout effect, because React defers passive effects until a view transition finishes.
  useLayoutEffect(() => {
    if (navigation.state === 'idle') releasePreloader();
    else holdPreloader();
  }, [navigation.state]);

  return (
    <>
      <Outlet />
      <p ref={announcer} role="status" className="sr-only" />
      <ScrollRestoration />
    </>
  );
}
