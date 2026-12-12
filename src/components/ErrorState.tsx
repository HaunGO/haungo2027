import type { ReactNode } from 'react';

export interface ErrorStateProps {
  title: string;
  message: string;
  /** Pages already have an h1, so the default heading is an h2. */
  headingLevel?: 'h1' | 'h2' | 'h3';
  /** Retry and escape routes, such as buttons or links styled with `hg-button`. */
  children?: ReactNode;
}

export function ErrorState({
  title,
  message,
  headingLevel: Heading = 'h2',
  children,
}: ErrorStateProps) {
  return (
    <div className="max-w-[34rem]">
      <Heading className="font-display text-title text-ink">{title}</Heading>
      <p className="mt-xs text-muted">{message}</p>
      {children && <div className="mt-m flex flex-wrap gap-xs">{children}</div>}
    </div>
  );
}
