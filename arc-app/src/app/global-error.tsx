'use client';
import { useEffect } from 'react';

/**
 * Global error boundary — catches errors in the root layout itself.
 * Must include its own <html> and <body> tags (Next.js requirement).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[ARC Global Error]', error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#FAFAF8' }}>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: '#FEE2E2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 24,
              fontSize: 28,
            }}
          >
            ⚠️
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1917', marginBottom: 8 }}>
            ARC encountered a critical error
          </h1>
          <p style={{ fontSize: 14, color: '#9B9994', maxWidth: 360, lineHeight: 1.6, marginBottom: 24 }}>
            The application failed to load. Please refresh or try again in a moment.
          </p>
          {error?.digest && (
            <p style={{ fontSize: 11, color: '#D4D0C8', fontFamily: 'monospace', marginBottom: 24 }}>
              Error ID: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            style={{
              padding: '10px 24px',
              background: '#5B4EFF',
              color: 'white',
              border: 'none',
              borderRadius: 12,
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reload ARC
          </button>
        </div>
      </body>
    </html>
  );
}
