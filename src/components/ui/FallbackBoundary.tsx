import { Component, type ReactNode } from "react";

export type FallbackBoundaryProps = {
  /** Shown in place of the children once one of them has failed to load or render. */
  readonly fallback: ReactNode;
  readonly children?: ReactNode;
};

/** Shows `fallback` once anything below it throws, such as a part that could not be loaded. */
export class FallbackBoundary extends Component<FallbackBoundaryProps, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
