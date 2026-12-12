import { useId, useLayoutEffect, useRef } from 'react';
import { Icon } from './Icon';

export interface InfoDialogProps {
  number: string;
  title: string;
  date: string;
  summary: string;
  /** Trusted HTML compiled from the experiment's info.md at build time. */
  html: string;
  /** Called after the user closes the dialog with Esc, the close button or the backdrop. */
  onClose: () => void;
}

const dateFormat = new Intl.DateTimeFormat('en', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

export function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

export function InfoDialog({ number, title, date, summary, html, onClose }: InfoDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const headingId = useId();

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let unmounting = false;
    const handleClose = () => {
      // A close from an earlier cleanup can arrive after StrictMode reopens the dialog.
      if (!unmounting && !dialog.open) onCloseRef.current();
    };
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) dialog.close();
    };
    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('click', closeOnBackdrop);
    if (!dialog.open) dialog.showModal();
    return () => {
      unmounting = true;
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', closeOnBackdrop);
      // Closing before React removes the node lets the browser return focus to the opener.
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby={headingId} className="hg-dialog">
      <div className="hg-dialog__inner">
        <header className="flex items-start justify-between gap-s">
          <div>
            <p className="font-mono text-small text-muted">
              {number} · <time dateTime={date}>{formatDate(date)}</time>
            </p>
            <h2 id={headingId} className="mt-2xs font-display text-title">
              {title}
            </h2>
          </div>
          <button
            type="button"
            className="hg-icon-button -me-xs -mt-xs"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
          >
            <Icon name="close" />
          </button>
        </header>
        <p className="mt-s text-ink">{summary}</p>
        <div className="hg-prose mt-m" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </dialog>
  );
}
