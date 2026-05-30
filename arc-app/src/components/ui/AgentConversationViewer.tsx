/**
 * AgentConversationViewer
 *
 * Polls GET /agents/conversations?user_id={userId}&limit=50 and renders
 * a real-time timeline of inter-agent messages.
 */
'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getAgentInfo } from '@/lib/utils';

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8000';
const POLL_MS  = 30_000; // 30 seconds

interface ConversationEntry {
  id: string;
  from_agent: string;
  to_agent?: string;
  message: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

interface Props {
  userId?: string;
}

export default function AgentConversationViewer({ userId }: Props) {
  const [entries, setEntries]   = useState<ConversationEntry[]>([]);
  const [loading, setLoading]   = useState(false);
  const bottomRef               = useRef<HTMLDivElement>(null);

  const fetchConversations = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res  = await fetch(`${BACKEND}/agents/conversations?user_id=${userId}&limit=50`);
      const json = await res.json();
      if (Array.isArray(json?.data)) {
        setEntries(json.data);
      }
    } catch { /* silently ignore — best-effort */ }
    finally { setLoading(false); }
  };

  // Load on mount + periodically
  useEffect(() => {
    fetchConversations();
    const timer = setInterval(fetchConversations, POLL_MS);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Scroll to bottom when new entries arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries.length]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E5DF] flex-shrink-0">
        <div>
          <h3 className="font-semibold text-xs text-[#1A1917]">Agent Conversations</h3>
          <p className="text-[9px] text-[#9B9994] mt-0.5">Background inter-agent messages</p>
        </div>
        <button
          onClick={fetchConversations}
          disabled={loading || !userId}
          className="text-[#9B9994] hover:text-[#5B4EFF] transition-colors disabled:opacity-30"
          title="Refresh"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Timeline */}
      <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-3">
        {!userId && (
          <p className="text-[10px] text-[#9B9994] text-center py-4">Sign in to view agent conversations.</p>
        )}
        {userId && entries.length === 0 && !loading && (
          <p className="text-[10px] text-[#9B9994] text-center py-4">
            No inter-agent conversations yet.<br />
            <span className="text-[9px]">Background agents will communicate here as they coordinate.</span>
          </p>
        )}

        {entries.map((entry) => {
          const from  = getAgentInfo(entry.from_agent);
          const to    = entry.to_agent ? getAgentInfo(entry.to_agent) : null;
          const ts    = (() => {
            try {
              return new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            } catch { return entry.timestamp; }
          })();

          return (
            <div key={entry.id} className="flex gap-2.5 animate-fade-in-up">
              {/* From-agent bubble */}
              <div
                className="w-6 h-6 rounded-lg flex items-center justify-center text-xs flex-shrink-0 mt-0.5"
                style={{ backgroundColor: from.bg }}
                title={from.name}
              >
                {from.emoji}
              </div>

              <div className="flex-1 min-w-0">
                {/* Agent names header */}
                <div className="flex items-center gap-1 mb-0.5 flex-wrap">
                  <span className="text-[9px] font-semibold" style={{ color: from.color }}>{from.name}</span>
                  {to && (
                    <>
                      <span className="text-[9px] text-[#D4D0C8]">→</span>
                      <div
                        className="w-4 h-4 rounded flex items-center justify-center text-[8px]"
                        style={{ backgroundColor: to.bg }}
                        title={to.name}
                      >
                        {to.emoji}
                      </div>
                      <span className="text-[9px] font-semibold" style={{ color: to.color }}>{to.name}</span>
                    </>
                  )}
                  {!to && (
                    <span className="text-[9px] text-[#9B9994]">(broadcast)</span>
                  )}
                </div>

                {/* Message bubble */}
                <div
                  className="rounded-xl rounded-tl-sm px-3 py-2 text-[10px] text-[#1A1917] leading-relaxed border"
                  style={{ backgroundColor: from.bg + '60', borderColor: from.bg }}
                >
                  {entry.message}
                </div>

                <p className="text-[9px] text-[#9B9994] mt-0.5 pl-1">{ts}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
