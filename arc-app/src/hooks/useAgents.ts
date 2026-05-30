'use client';
import { useState, useEffect, useCallback } from 'react';

export type AgentStatus = 'active' | 'running' | 'idle' | 'paused' | 'error';

export type Agent = {
  id: string;
  name: string;
  emoji: string;
  status: AgentStatus;
  description: string;
  lastRun?: string;
};

const DEFAULT_AGENTS: Agent[] = [
  { id: 'study',       name: 'Study Agent',       emoji: '📚', status: 'active',  description: 'Nightly flashcard + session planning' },
  { id: 'flow',        name: 'Flow Agent',         emoji: '🗓️', status: 'running', description: 'Daily planner writer' },
  { id: 'wellness',    name: 'Wellness Agent',     emoji: '🧘', status: 'running', description: 'Hourly cognitive load monitor' },
  { id: 'opportunity', name: 'Opportunity Agent',  emoji: '💡', status: 'active',  description: 'Weekly opportunity scrape + match scoring' },
  { id: 'research',    name: 'Research Agent',     emoji: '🔬', status: 'idle',    description: 'Paper discovery + RAG' },
  { id: 'skill',       name: 'Skill Gap Agent',    emoji: '📈', status: 'active',  description: 'Gap detection + learning path' },
  { id: 'match',       name: 'Match Agent',        emoji: '🎯', status: 'running', description: 'ARC MATCH profile broadcast' },
  { id: 'goal',        name: 'Goal Agent',         emoji: '🏆', status: 'active',  description: 'Milestone tracking + progress updates' },
];

/**
 * useAgents — fetches the list of agents and their live statuses.
 * Falls back to DEFAULT_AGENTS in demo mode.
 */
export function useAgents() {
  const [agents, setAgents] = useState<Agent[]>(DEFAULT_AGENTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAgents = useCallback(async () => {
    try {
      const res = await fetch('/api/agents');
      const json = await res.json();
      if (json?.data && Array.isArray(json.data) && json.data.length > 0) {
        setAgents(json.data);
      }
    } catch (e) {
      setError('Failed to fetch agent status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAgents();
    // Refresh every 30 s to stay in sync with real backend
    const interval = setInterval(fetchAgents, 30_000);
    return () => clearInterval(interval);
  }, [fetchAgents]);

  const toggle = useCallback(async (id: string) => {
    const agent = agents.find(a => a.id === id);
    if (!agent) return;
    const newStatus: AgentStatus = (agent.status === 'idle' || agent.status === 'paused') ? 'active' : 'paused';
    setAgents(prev => prev.map(a => a.id === id ? { ...a, status: newStatus } : a));
    await fetch(`/api/agents/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    }).catch(() => {});
  }, [agents]);

  const activeCount = agents.filter(a => a.status === 'active' || a.status === 'running').length;

  return { agents, loading, error, toggle, activeCount, refresh: fetchAgents };
}
