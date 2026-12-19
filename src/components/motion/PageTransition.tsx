import { ViewTransition, type ReactNode } from "react";

/** Wrap a page's content so navigations fade the old page out and raise the new one in. Put it in each page, not a layout. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}

/** Wraps a Suspense fallback so it fades away when content arrives. */
export function SkeletonOut({ children }: { children: ReactNode }) {
  return <ViewTransition exit="skeleton-out" default="none">{children}</ViewTransition>;
}

/** Wraps streamed-in content so it rises into place. */
export function ContentIn({ children }: { children: ReactNode }) {
  return <ViewTransition enter="content-in" default="none">{children}</ViewTransition>;
}
