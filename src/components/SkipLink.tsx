export const CONTENT_ID = 'content';

/** First tab stop on every page. Visible only while focused. */
export function SkipLink() {
  return (
    <a href={`#${CONTENT_ID}`} className="hg-skip">
      Skip to content
    </a>
  );
}
