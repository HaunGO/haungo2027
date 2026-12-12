import { Link } from 'react-router';
import { useNoIndex } from '../app/head';
import { PageFrame } from '../components/PageFrame';

export function NotFoundPage() {
  useNoIndex();
  return (
    <PageFrame title="Nothing here" intro="This page doesn’t exist, or it has moved.">
      <div className="mt-l flex flex-wrap gap-xs">
        <Link to="/" className="hg-button">
          Show me something
        </Link>
        <Link to="/archive" className="hg-button">
          Browse the archive
        </Link>
      </div>
    </PageFrame>
  );
}
