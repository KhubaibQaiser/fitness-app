'use client';

import { Component, type ReactNode } from 'react';
import { TargetsPacesFailed } from './targets-paces-failed';

type Props = {
  children: ReactNode;
  retry: (onSuccess: () => void) => void;
};

export class TargetsPacesBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <TargetsPacesFailed
          onRetry={() => this.props.retry(() => this.setState({ failed: false }))}
        />
      );
    }
    return this.props.children;
  }
}
