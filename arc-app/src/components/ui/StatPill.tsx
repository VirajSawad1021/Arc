'use client';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface StatPillProps {
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'flat';
  trendValue?: string;
  color?: string;
  bg?: string;
}

export default function StatPill({ label, value, trend, trendValue, color = '#6366F1', bg = '#EEF2FF' }: StatPillProps) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-4 py-3 border border-[#E8E5DF] bg-white shadow-sm">
      <div>
        <p className="text-xs font-medium text-[#9B9994] uppercase tracking-wide mb-0.5">{label}</p>
        <div className="flex items-end gap-2">
          <span className="text-2xl font-bold text-[#1A1917]">{value}</span>
          {trend && (
            <span
              className="flex items-center gap-0.5 text-xs font-medium mb-0.5 rounded-full px-1.5 py-0.5"
              style={{
                color: trend === 'up' ? '#22C55E' : trend === 'down' ? '#EF4444' : '#9B9994',
                backgroundColor: trend === 'up' ? '#F0FDF4' : trend === 'down' ? '#FEF2F2' : '#F3F4F6',
              }}
            >
              {trend === 'up' ? <TrendingUp size={10} /> : trend === 'down' ? <TrendingDown size={10} /> : <Minus size={10} />}
              {trendValue}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
