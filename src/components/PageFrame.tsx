import { ViewTransition, type ReactNode } from 'react';
import { useDocumentTitle } from '../app/head';
import { ShellChrome } from './ShellChrome';
import { CONTENT_ID, SkipLink } from './SkipLink';

export interface PageFrameProps {
  title: string;
  /** Short line under the title. */
  intro?: ReactNode;
  /** A small title, tight margins and the full page width, so the content comes first. */
  compact?: boolean;
  /** One action beside the title. */
  action?: ReactNode;
  children?: ReactNode;
}

/** Layout for the pages around the pieces: Gallery, Archive, Lab, about, styleguide and not found. */
export function PageFrame({ title, intro, compact = false, action, children }: PageFrameProps) {
  useDocumentTitle(title);

  return (
    <ViewTransition update="none">
      <div className="hg-page">
        <SkipLink />
        <ShellChrome localPlacement="page" />
        <main
          id={CONTENT_ID}
          tabIndex={-1}
          className={`hg-page__main ${compact ? 'hg-page__main--compact' : ''}`}
        >
          <div className="flex items-center justify-between gap-s">
            <h1
              tabIndex={-1}
              data-route-focus
              className={`font-display text-ink ${compact ? 'text-title' : 'text-display'}`}
            >
              {title}
            </h1>
            {action}
          </div>
          {intro && <div className="mt-s max-w-[40rem] text-title text-muted">{intro}</div>}
          {children}
        </main>
      </div>
    </ViewTransition>
  );
}
