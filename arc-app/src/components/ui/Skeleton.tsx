import { cn } from '@/lib/utils';
import type { CSSProperties } from 'react';

/**
 * Skeleton — animated shimmer placeholder for loading states.
 *
 * Usage:
 *   <Skeleton className="h-4 w-32 rounded-lg" />
 *   <Skeleton className="h-10 w-full rounded-xl" />
 */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      className={cn(
        'animate-pulse bg-gradient-to-r from-[#F0EEE8] via-[#E8E5DF] to-[#F0EEE8] bg-[length:200%_100%]',
        className
      )}
      style={{
        animation: 'skeleton-shimmer 1.6s ease-in-out infinite',
        ...style,
      }}
    />
  );
}

/**
 * SkeletonCard — a full card-shaped skeleton
 */
export function SkeletonCard({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div className={cn('bg-white border border-[#E8E5DF] rounded-2xl p-4 space-y-3', className)}>
      <Skeleton className="h-4 w-2/3 rounded-lg" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn('h-3 rounded-lg', i === rows - 1 ? 'w-1/2' : 'w-full')}
        />
      ))}
    </div>
  );
}

/**
 * SkeletonTable — skeleton rows for table-like views
 */
export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/3 rounded" />
            <Skeleton className="h-2.5 w-2/3 rounded" />
          </div>
          <Skeleton className="h-6 w-16 rounded-lg flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}

/**
 * SkeletonAvatar — circular avatar placeholder
 */
export function SkeletonAvatar({ size = 10 }: { size?: number }) {
  return (
    <Skeleton
      className="rounded-full flex-shrink-0"
      style={{ width: `${size * 4}px`, height: `${size * 4}px` } as React.CSSProperties}
    />
  );
}
