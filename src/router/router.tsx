import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useT } from "../i18n/index.ts";

type Listener = () => void;

const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

export type NavigateOptions = {
  /** Replace the current history entry instead of adding one (used by guards). */
  readonly replace?: boolean;
};

/**
 * Changes the path through the History API and re-renders the router. A new
 * path starts at the top: without this it would keep the scroll of the page
 * before, and hide what stands above its heading. Back and forward keep the
 * browser's own scroll restoration.
 */
export function navigate(to: string, options: NavigateOptions = {}): void {
  const from = currentPath();
  if (options.replace) {
    window.history.replaceState(null, "", to);
  } else {
    window.history.pushState(null, "", to);
  }
  if (currentPath() !== from) document.documentElement.scrollTop = 0;
  notify();
}

function currentPath(): string {
  const path = window.location.pathname;
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

type RouteState = {
  readonly path: string;
  /** False until the first navigation; the initial page load keeps focus where the browser put it. */
  readonly navigated: boolean;
};

const RouteContext = createContext<RouteState | null>(null);

export type RouterProviderProps = {
  readonly children?: ReactNode;
};

/** Tracks `location.pathname` and re-renders on `navigate` and on back/forward. */
export function RouterProvider({ children }: RouterProviderProps) {
  const [state, setState] = useState<RouteState>(() => ({ path: currentPath(), navigated: false }));

  // A layout effect subscribes before any child's passive effect (such as
  // <Redirect>) can call navigate.
  useLayoutEffect(() => {
    const update = () => setState({ path: currentPath(), navigated: true });
    listeners.add(update);
    window.addEventListener("popstate", update);
    return () => {
      listeners.delete(update);
      window.removeEventListener("popstate", update);
    };
  }, []);

  return <RouteContext.Provider value={state}>{children}</RouteContext.Provider>;
}

export function useRoute(): RouteState {
  const value = useContext(RouteContext);
  if (value === null) {
    throw new Error("useRoute must be used inside <RouterProvider>");
  }
  return value;
}

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  readonly to: string;
};

/** An ordinary anchor that navigates in place on a plain left click. */
export function Link({ to, onClick, children, ...rest }: LinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  }
  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

/** Navigates once after render; used for guard redirects. */
export function Redirect({ to }: { readonly to: string }) {
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to]);
  return null;
}

/**
 * Sets `document.title` and moves focus to the screen heading. Focus moves
 * after a navigation and whenever `focusKey` changes (for example the next
 * test item), but not on the initial page load.
 *
 * With `scrollTargetRef`, a change of `focusKey` on the same path focuses the
 * heading without scrolling to it and then brings the target into view (the
 * nearest edge, no animation), so the next item shows from its figure's top
 * whatever the heading's position. A navigation always uses the plain focus.
 */
export function useFocusAndTitle(
  headingRef: RefObject<HTMLElement | null>,
  title: string,
  focusKey?: string | number,
  scrollTargetRef?: RefObject<HTMLElement | null>,
): void {
  const t = useT();
  const { path, navigated } = useRoute();
  const firstRun = useRef(true);
  const last = useRef<{ readonly path: string; readonly focusKey: string | number | undefined }>({ path, focusKey });

  useEffect(() => {
    document.title = t("app.documentTitle", { page: title });
  }, [t, title]);

  useEffect(() => {
    const isFirst = firstRun.current;
    firstRun.current = false;
    const sameItem = last.current.path === path && last.current.focusKey === focusKey;
    const nextItem = !isFirst && last.current.path === path && !sameItem;
    last.current = { path, focusKey };
    if (isFirst && !navigated) return;
    const heading = headingRef.current;
    if (!heading) return;
    const target = scrollTargetRef?.current ?? null;
    if (nextItem && target) {
      heading.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
      return;
    }
    heading.focus();
  }, [headingRef, scrollTargetRef, path, focusKey, navigated]);
}
