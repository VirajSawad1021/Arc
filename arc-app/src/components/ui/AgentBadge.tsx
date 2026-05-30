'use client';
import { getAgentInfo } from '@/lib/utils';

interface AgentBadgeProps {
  agentId: string;
  size?: 'sm' | 'md';
  showName?: boolean;
}

export default function AgentBadge({ agentId, size = 'sm', showName = false }: AgentBadgeProps) {
  const agent = getAgentInfo(agentId);
  const isSm = size === 'sm';

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full font-medium"
      style={{
        backgroundColor: agent.bg,
        color: agent.color,
        fontSize: isSm ? '11px' : '12px',
        padding: isSm ? '2px 7px' : '3px 9px',
      }}
    >
      <span style={{ fontSize: isSm ? '10px' : '12px' }}>{agent.emoji}</span>
      {showName && <span>{agent.name}</span>}
    </span>
  );
}
