import { Component, type ReactNode } from 'react';
import { ErrorState } from '../components/ErrorState';

interface StageBoundaryProps {
  children: ReactNode;
  /** Remounts the piece; the parent changes this boundary's key. */
  onRestart: () => void;
}

interface StageBoundaryState {
  failed: boolean;
}

/** Contains a piece crash to the stage, so the dock stays usable. */
export class StageBoundary extends Component<StageBoundaryProps, StageBoundaryState> {
  override state: StageBoundaryState = { failed: false };

  static getDerivedStateFromError(): StageBoundaryState {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid h-full place-items-center bg-paper p-m">
        <ErrorState
          title="This piece stopped unexpectedly"
          message="Something inside the piece failed. Restart it, or move on with the controls below."
        >
          <button type="button" className="hg-button" onClick={this.props.onRestart}>
            Restart
          </button>
        </ErrorState>
      </div>
    );
  }
}
