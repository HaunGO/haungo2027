import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { ErrorState } from '../components/ErrorState';
import { PageFrame } from '../components/PageFrame';
import { NotFoundPage } from '../pages/NotFoundPage';
import { releasePreloader } from './preloader';
import { keepExperimentOnNextReload } from './reload';

function reload() {
  window.location.reload();
}

function retryExperiment() {
  keepExperimentOnNextReload();
  window.location.reload();
}

/** A failed experiment load, or a slug that matches nothing. */
export function ExperimentError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return (
    <PageFrame title="Couldn’t load">
      <div className="mt-l">
        <ErrorState
          title="This experiment didn’t arrive"
          message="The connection may have dropped, or the site was just updated. Retrying usually fixes it."
        >
          <button type="button" className="hg-button" onClick={retryExperiment}>
            Retry
          </button>
          <Link to="/archive" className="hg-button">
            Browse the archive
          </Link>
        </ErrorState>
      </div>
    </PageFrame>
  );
}

/** Last resort when the shell itself fails; it replaces the root layout. */
export function RootError() {
  useEffect(() => {
    releasePreloader();
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center p-m">
      <ErrorState
        headingLevel="h1"
        title="Something went wrong"
        message="HaunGo.net hit an unexpected error. Reloading usually fixes it."
      >
        <button type="button" className="hg-button" onClick={reload}>
          Reload
        </button>
        <a href="/archive" className="hg-button">
          Browse the archive
        </a>
      </ErrorState>
    </main>
  );
}
