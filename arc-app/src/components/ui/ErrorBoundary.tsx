'use client';
/**
 * ErrorBoundary — catches unhandled render errors in any child subtree.
 *
 * Usage:
 *   <ErrorBoundary>
 *     <SomePage />
 *   </ErrorBoundary>
 *
 * Or with a custom fallback:
 *   <ErrorBoundary fallback={<p>Oops, something went wrong.</p>}>
 *     <SomePage />
 *   </ErrorBoundary>
 */
import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Props {
  children: ReactNode;
  /**
   * Optional custom fallback UI.  If omitted the built-in ARC-styled error
   * panel is shown.
   */
  fallback?: ReactNode;
  /**
   * Called whenever an error is caught.  Useful for sending errors to a
   * logging service (e.g. Sentry).
   */
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (this.props.onError) {
      this.props.onError(error, info);
    }
    // Log to console in development
    if (process.env.NODE_ENV !== 'production') {
      console.error('[ErrorBoundary]', error, info.componentStack);
    }
  }

  private reset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-[320px] p-8 gap-4">
        {/* Icon */}
        <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] flex items-center justify-center">
          <AlertTriangle size={26} className="text-[#EF4444]" />
        </div>

        {/* Heading */}
        <div className="text-center">
          <h2 className="text-base font-semibold text-[#1A1917] mb-1">
            Something went wrong
          </h2>
          <p className="text-sm text-[#6B6860] max-w-xs leading-relaxed">
            An unexpected error occurred in this section of ARC. The rest of
            the app should still work normally.
          </p>
        </div>

        {/* Error detail (dev only) */}
        {process.env.NODE_ENV !== 'production' && this.state.error && (
          <pre className="w-full max-w-md text-[11px] bg-[#F3F1ED] rounded-xl p-3 overflow-x-auto text-[#EF4444] whitespace-pre-wrap break-all">
            {this.state.error.message}
          </pre>
        )}

        {/* Retry */}
        <button
          onClick={this.reset}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[#5B4EFF] text-white hover:bg-[#4840D4] transition-colors"
        >
          <RefreshCw size={14} />
          Try again
        </button>
      </div>
    );
  }
}
