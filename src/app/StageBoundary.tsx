import { Component, type ReactNode } from 'react';
import { ErrorState } from '../components/ErrorState';

interface StageBoundaryProps {
  children: ReactNode;
  /** Remounts the experiment; the parent changes this boundary's key. */
  onRestart: () => void;
}

interface StageBoundaryState {
  failed: boolean;
}

/** Contains an experiment crash to the stage, so the control rail stays usable. */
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
          title="This world stopped unexpectedly"
          message="Something inside the experiment failed. Restart it, or move on with the controls below."
        >
          <button type="button" className="hg-button" onClick={this.props.onRestart}>
            Restart
          </button>
        </ErrorState>
      </div>
    );
  }
}
