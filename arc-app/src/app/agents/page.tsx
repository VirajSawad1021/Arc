'use client';
import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Send, Bot, Zap, Settings, ChevronRight, Play, Pause, History, Plus, Paperclip, Trash2, CheckCircle2, AlertCircle, ExternalLink, Mail, BookMarked, MessageCircle, Globe, Link2, Calendar, Search, FileText, Video, LayoutGrid, BarChart2, BookOpen, Layers, ListTodo } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import AgentConfigDialog from '@/components/ui/AgentConfigDialog';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { AGENTS } from '@/lib/data';
import { agentsApi } from '@/lib/apiClient';
import MarkdownRenderer from '@/components/ui/MarkdownRenderer';
import { useAgentBroadcast, useAgentLogs } from '@/hooks/useSupabaseRealtime';
import { useBackgroundAgents } from '@/hooks/useBackgroundAgents';
import { useUser } from '@/hooks/useUser';
import AgentConversationViewer from '@/components/ui/AgentConversationViewer';
import type { Agent, AgentActivity } from '@/types';

interface ToolCallResult {
  name: string;
  args: Record<string, string>;
  result: { success: boolean; data?: unknown; error?: string };
}

interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  agentId?: string;
  content: string;
  timestamp: string;
  toolCalls?: ToolCallResult[];
}

export default function AgentsPage() {
  const user = useUser();
  const { name } = user;
  const userId = user.id;
  // Kick off background agent orchestration silently
  useBackgroundAgents();

  // Start with no pre-seeded messages — real history loaded per-agent
  const INITIAL_MESSAGES: ChatMessage[] = [];

  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [liveAgentStatus, setLiveAgentStatus] = useState<string | null>(null);
  const [configDialog, setConfigDialog] = useState<{ open: boolean; agent: Agent | null }>({ open: false, agent: null });
  const [clearConfirm, setClearConfirm] = useState(false);
  const [activities, setActivities] = useState<AgentActivity[]>([]);
  const [latestLogId, setLatestLogId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'activity' | 'conversations'>('activity');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load chat history when agent is selected
  useEffect(() => {
    if (!selectedAgent) {
      setMessages(INITIAL_MESSAGES);
      setLiveAgentStatus(null);
      return;
    }
    setLiveAgentStatus(null);
    agentsApi.getChatHistory(selectedAgent).then((res: any) => {
      if (res.success && res.data?.messages?.length > 0) {
        const history: ChatMessage[] = res.data.messages.map((m: any) => ({
          id: m.id,
          role: m.role === 'assistant' ? 'agent' : m.role,
          agentId: m.role === 'assistant' ? selectedAgent : undefined,
          content: m.content,
          timestamp: m.createdAt
            ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Earlier',
        }));
        setMessages(history);
      } else {
        // Fall back to localStorage if server has no history
        try {
          const saved = localStorage.getItem(`arc_chat_${selectedAgent}`);
          setMessages(saved ? JSON.parse(saved) : []);
        } catch { setMessages([]); }
      }
    }).catch(() => {
      try {
        const saved = localStorage.getItem(`arc_chat_${selectedAgent}`);
        setMessages(saved ? JSON.parse(saved) : []);
      } catch { setMessages([]); }
    });
  }, [selectedAgent]);

  // Live agent status via Supabase Realtime broadcast
  useAgentBroadcast(
    selectedAgent ?? '__none__',
    (msg: any) => {
      if (msg?.type === 'status' && msg?.status) {
        setLiveAgentStatus(msg.status as string);
      }
    },
    !!selectedAgent,
  );

  // Live agent activity log — Supabase Realtime broadcast on 'agent-logs'
  useAgentLogs((log) => {
    setLatestLogId(log.id);
    setActivities(prev => [
      { id: log.id, agent: log.agent as any, action: log.action, timestamp: log.timestamp },
      ...prev.slice(0, 49), // keep max 50 items
    ]);
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim()) return;
    const newMsg: ChatMessage = {
      id: `m${Date.now()}`, role: 'user', content: input.trim(), timestamp: 'Just now',
    };
    setMessages(prev => [...prev, newMsg]);
    const msgText = input.trim();
    setInput('');
    setIsTyping(true);

    const agentId = selectedAgent || 'study';
    try {
      // Build student context from localStorage for personalised AI responses
      let studentContext: Record<string, unknown> | undefined;
      try {
        const rawUser = localStorage.getItem('arc_user');
        const rawProfile = localStorage.getItem('arc_profile');
        const u = rawUser ? JSON.parse(rawUser) : {};
        const p = rawProfile ? JSON.parse(rawProfile) : {};
        studentContext = {
          name: u.name || p.name,
          age: p.age,
          university: p.university || u.institution,
          year: p.year,
          major: p.major,
          subjects: p.subjects,
          achievements: p.achievements,
          goals: p.goals,
        };
      } catch { /* silent */ }
      const res = await agentsApi.sendMessage(agentId, msgText, studentContext) as any;
      setIsTyping(false);
      if (res.success && res.data?.assistantMessage) {
        const reply: ChatMessage = {
          id: res.data.assistantMessage.id,
          role: 'agent',
          agentId,
          content: res.data.assistantMessage.content,
          timestamp: 'Just now',
          toolCalls: res.data.toolCalls?.length ? res.data.toolCalls : undefined,
        };
        setMessages(prev => {
          const updated = [...prev, reply];
          try { localStorage.setItem(`arc_chat_${agentId}`, JSON.stringify(updated)); } catch {}
          return updated;
        });

        // Sync successful calendar events into the Daily Planner via the tasks API
        const calendarTools = ['create_calendar_event', 'create_google_meet'];
        const calToolCalls: ToolCallResult[] = (res.data.toolCalls ?? []).filter(
          (tc: ToolCallResult) => calendarTools.includes(tc.name) && tc.result.success,
        );
        for (const tc of calToolCalls) {
          const a = tc.args as Record<string, unknown>;
          fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title:       String(a.title ?? 'Event'),
              date:        String(a.date  ?? new Date().toISOString().slice(0, 10)),
              time:        String(a.time  ?? '09:00').slice(0, 5),
              duration:    Number(a.duration_minutes ?? 60),
              agent:       agentId,
              priority:    'important',
              completed:   false,
              description: a.description ? String(a.description) : undefined,
            }),
          }).catch(() => {});
        }
      } else {
        const reply: ChatMessage = {
          id: `m${Date.now()}`, role: 'agent', agentId,
          content: 'I\'ve received your message and am processing it. Is there anything specific you\'d like me to prioritize?',
          timestamp: 'Just now',
        };
        setMessages(prev => {
          const updated = [...prev, reply];
          try { localStorage.setItem(`arc_chat_${agentId}`, JSON.stringify(updated)); } catch {}
          return updated;
        });
      }
    } catch {
      setIsTyping(false);
    }
  };

  return (
    <AppLayout>
      <div className="flex h-full">
        {/* Left: Agent list */}
        <div className="w-72 flex-shrink-0 border-r border-[#E8E5DF] bg-[#F3F1ED] flex flex-col">
          <div className="px-4 py-4 border-b border-[#E8E5DF]">
            <h2 className="font-bold text-sm text-[#1A1917]">My Agents</h2>
            <p className="text-[11px] text-[#9B9994] mt-0.5">8 specialized AI agents running</p>
          </div>

          {/* Global chat option */}
          <button
            onClick={() => setSelectedAgent(null)}
            className={`flex items-center gap-3 px-4 py-3 border-b border-[#E8E5DF] transition-colors ${!selectedAgent ? 'bg-white' : 'hover:bg-white/50'}`}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white">
              <Bot size={16} />
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold text-[#1A1917]">All Agents</p>
              <p className="text-[10px] text-[#9B9994]">Broadcast to all · fleet view</p>
            </div>
            {!selectedAgent && <div className="w-1.5 h-1.5 rounded-full bg-[#5B4EFF]" />}
          </button>

          {/* Individual agents */}
          <div className="flex-1 overflow-y-auto py-2 px-2">
            {AGENTS.map(agent => (
              <button
                key={agent.id}
                onClick={() => setSelectedAgent(agent.id)}
                className={`w-full flex items-start gap-3 rounded-xl p-3 mb-1 transition-all text-left border ${
                  selectedAgent === agent.id
                    ? 'bg-white border-[#5B4EFF]/20 shadow-sm'
                    : 'border-transparent hover:bg-white/60'
                }`}
              >
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0" style={{ backgroundColor: agent.bgColor }}>
                  {agent.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-[#1A1917] truncate">{agent.name}</p>
                    {(() => {
                      const effectiveStatus = (selectedAgent === agent.id && liveAgentStatus) ? liveAgentStatus : agent.status;
                      return (
                        <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${effectiveStatus === 'running' ? 'bg-[#22C55E] animate-pulse' : effectiveStatus === 'active' ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`} />
                      );
                    })()}
                  </div>
                  <p className="text-[9px] text-[#9B9994] truncate mt-0.5">{agent.description.substring(0, 55)}...</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[9px] text-[#6B6860]">{agent.tasksGenerated} tasks generated</span>
                    <span className="text-[9px] text-[#D4D0C8]">·</span>
                    <span className="text-[9px] text-[#9B9994]">{agent.lastRun}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Center: Chat / Agent detail */}
        <div className="flex-1 flex flex-col bg-[#FAFAF8]">
          {/* Header */}
          <div className="flex items-center gap-3 px-5 py-3.5 border-b border-[#E8E5DF] bg-white flex-shrink-0">
            {selectedAgent ? (
              (() => {
                const agent = AGENTS.find(a => a.id === selectedAgent)!;
                return (
                  <>
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base" style={{ backgroundColor: agent.bgColor }}>
                      {agent.emoji}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1A1917]">{agent.name}</p>
                      <div className="flex items-center gap-1.5">
                        {(() => {
                          const effectiveStatus = liveAgentStatus ?? agent.status;
                          return (
                            <div className={`w-1.5 h-1.5 rounded-full ${effectiveStatus === 'running' ? 'bg-[#22C55E] animate-pulse' : effectiveStatus === 'active' ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`} />
                          );
                        })()}
                        <span className="text-[10px] text-[#9B9994] capitalize">{(liveAgentStatus ?? agent.status)} · last run {agent.lastRun}</span>
                      </div>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      {selectedAgent === 'flow' && (
                        <Link
                          href="/flow/daily-planner"
                          className="flex items-center gap-1 text-xs font-medium border border-[#5B4EFF]/30 rounded-lg px-2.5 py-1.5 text-[#5B4EFF] hover:bg-[#5B4EFF]/5 transition-colors"
                        >
                          <LayoutGrid size={11} /> Daily Planner
                        </Link>
                      )}
                      <button className="flex items-center gap-1 text-xs border border-[#E8E5DF] rounded-lg px-2.5 py-1.5 text-[#6B6860] hover:bg-[#F3F1ED]">
                        <History size={11} /> History
                      </button>
                      <button
                        onClick={() => {
                          const a = AGENTS.find(a => a.id === selectedAgent);
                          if (a) setConfigDialog({ open: true, agent: a });
                        }}
                        className="flex items-center gap-1 text-xs border border-[#E8E5DF] rounded-lg px-2.5 py-1.5 text-[#6B6860] hover:bg-[#F3F1ED]"
                      >
                        <Settings size={11} /> Config
                      </button>
                      <button
                        onClick={() => setClearConfirm(true)}
                        className="flex items-center gap-1 text-xs border border-[#EF4444]/30 rounded-lg px-2.5 py-1.5 text-[#EF4444]/80 hover:bg-[#FEF2F2]"
                      >
                        <Trash2 size={11} /> Clear
                      </button>
                      <button
                        onClick={async () => {
                          if (!selectedAgent) return;
                          setLiveAgentStatus('running');
                          try {
                            await fetch(`http://localhost:8000/agents/${selectedAgent}/run`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ user_id: userId ?? 'anonymous', trigger: 'manual' }),
                            });
                          } catch { /* status update comes via Realtime */ }
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-white bg-[#22C55E] rounded-lg px-2.5 py-1.5 hover:bg-[#16A34A]">
                        <Play size={11} /> Run Now
                      </button>
                    </div>
                  </>
                );
              })()
            ) : (
              <>
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center">
                  <Bot size={16} className="text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1A1917]">ARC Fleet</p>
                  <p className="text-[10px] text-[#9B9994]">All 8 agents · messages broadcast to relevant agents</p>
                </div>
              </>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end agent-chat-message">
                    <div className="max-w-[70%] bg-[#5B4EFF] text-white rounded-2xl rounded-tr-sm px-4 py-3">
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                      <p className="text-[10px] text-white/60 mt-1 text-right">{msg.timestamp}</p>
                    </div>
                  </div>
                );
              }
              const agentInfo = msg.agentId ? AGENTS.find(a => a.id === msg.agentId) : null;
              return (
                <div key={msg.id} className="flex gap-3 agent-chat-message">
                  {agentInfo ? (
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base flex-shrink-0 mt-0.5" style={{ backgroundColor: agentInfo.bgColor }}>
                      {agentInfo.emoji}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Bot size={14} className="text-white" />
                    </div>
                  )}
                  <div className="max-w-[70%]">
                    {agentInfo && (
                      <p className="text-[10px] font-semibold mb-1" style={{ color: agentInfo.color }}>{agentInfo.name}</p>
                    )}
                    <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 border border-[#E8E5DF] shadow-sm">
                      <MarkdownRenderer content={msg.content} />
                      <p className="text-[10px] text-[#9B9994] mt-1.5">{msg.timestamp}</p>
                    </div>
                    {/* Tool call result cards */}
                    {msg.toolCalls?.map((tc, tcIdx) => {
                      const ok = tc.result.success;
                      const data = tc.result.data as Record<string, string> | undefined;
                      const iconMap: Record<string, React.ReactNode> = {
                        save_to_notion:        <BookMarked size={12} />,
                        send_email:            <Mail size={12} />,
                        send_whatsapp:         <MessageCircle size={12} />,
                        web_search:            <Globe size={12} />,
                        scrape_url:            <Link2 size={12} />,
                        create_calendar_event: <Calendar size={12} />,
                        create_google_meet:    <Video size={12} />,
                        search_notion:         <Search size={12} />,
                        create_google_doc:     <FileText size={12} />,
                        get_planner_tasks:     <ListTodo size={12} />,
                        create_planner_task:   <Plus size={12} />,
                        complete_planner_task: <CheckCircle2 size={12} />,
                        get_eisenhower_matrix: <BarChart2 size={12} />,
                        set_task_priority:     <BarChart2 size={12} />,
                        get_flashcard_decks:   <Layers size={12} />,
                        create_flashcards:     <BookOpen size={12} />,
                      };
                      const labelMap: Record<string, string> = {
                        save_to_notion:        'Notion page',
                        send_email:            'Email',
                        send_whatsapp:         'WhatsApp',
                        web_search:            'Web search',
                        scrape_url:            'Page scrape',
                        create_calendar_event: 'Calendar event',
                        create_google_meet:    'Google Meet',
                        search_notion:         'Notion search',
                        create_google_doc:     'Google Doc',
                        get_planner_tasks:     'Planner read',
                        create_planner_task:   'Planner task',
                        complete_planner_task: 'Task',
                        get_eisenhower_matrix: 'Eisenhower matrix',
                        set_task_priority:     'Task priority',
                        get_flashcard_decks:   'Flashcard decks',
                        create_flashcards:     'Flashcard deck',
                      };
                      const successVerb: Record<string, string> = {
                        save_to_notion:        'created',
                        send_email:            'sent',
                        send_whatsapp:         'sent',
                        web_search:            'completed',
                        scrape_url:            'completed',
                        create_calendar_event: 'created',
                        create_google_meet:    'created',
                        search_notion:         'completed',
                        create_google_doc:     'created',
                        get_planner_tasks:     'loaded',
                        create_planner_task:   'added',
                        complete_planner_task: 'completed ✓',
                        get_eisenhower_matrix: 'loaded',
                        set_task_priority:     'updated',
                        get_flashcard_decks:   'loaded',
                        create_flashcards:     'created',
                      };
                      return (
                        <div key={tcIdx} className={`mt-1.5 flex items-start gap-2 px-3 py-2.5 rounded-xl border text-xs ${ok ? 'bg-[#F0FDF4] border-[#22C55E]/25 text-[#16A34A]' : 'bg-[#FEF2F2] border-[#EF4444]/25 text-[#DC2626]'}`}>
                          {ok
                            ? <CheckCircle2 size={13} className="flex-shrink-0 mt-0.5" />
                            : <AlertCircle  size={13} className="flex-shrink-0 mt-0.5" />}
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold leading-snug">
                              {ok
                                ? `${labelMap[tc.name] ?? tc.name} ${successVerb[tc.name] ?? 'done'} ✓`
                                : `${labelMap[tc.name] ?? tc.name} failed`}
                            </p>
                            {ok && tc.name === 'save_to_notion' && data?.url && (
                              <a href={data.url} target="_blank" rel="noreferrer"
                                className="flex items-center gap-1 mt-0.5 text-[10px] font-medium underline underline-offset-2 opacity-80">
                                Open in Notion <ExternalLink size={9} />
                              </a>
                            )}
                            {ok && tc.name === 'send_email' && data?.to && (
                              <p className="text-[10px] mt-0.5 opacity-80">To: {data.to}</p>
                            )}
                            {ok && (tc.name === 'create_calendar_event' || tc.name === 'create_google_meet') && data?.htmlLink && (
                              <a href={data.htmlLink} target="_blank" rel="noreferrer"
                                className="flex items-center gap-1 mt-0.5 text-[10px] font-medium underline underline-offset-2 opacity-80">
                                {data.meetLink ? 'Join Meet' : 'Open in Calendar'} <ExternalLink size={9} />
                              </a>
                            )}
                            {ok && tc.name === 'create_google_doc' && data?.url && (
                              <a href={data.url} target="_blank" rel="noreferrer"
                                className="flex items-center gap-1 mt-0.5 text-[10px] font-medium underline underline-offset-2 opacity-80">
                                Open Google Doc <ExternalLink size={9} />
                              </a>
                            )}
                            {ok && tc.name === 'create_planner_task' && (data as any)?.title && (
                              <p className="text-[10px] mt-0.5 opacity-80">{(data as any).title} · {(data as any).date} {(data as any).time}</p>
                            )}
                            {ok && tc.name === 'get_planner_tasks' && (data as any)?.count !== undefined && (
                              <p className="text-[10px] mt-0.5 opacity-80">{(data as any).count} task{(data as any).count !== 1 ? 's' : ''} found{(data as any).filtered_date !== 'all' ? ` on ${(data as any).filtered_date}` : ''}</p>
                            )}
                            {ok && tc.name === 'create_flashcards' && (data as any)?.count !== undefined && (
                              <p className="text-[10px] mt-0.5 opacity-80">{(data as any).count} cards in &ldquo;{(data as any).deck?.subject}&rdquo;</p>
                            )}
                            {ok && tc.name === 'get_flashcard_decks' && (data as any)?.count !== undefined && (
                              <p className="text-[10px] mt-0.5 opacity-80">{(data as any).count} deck{(data as any).count !== 1 ? 's' : ''} found</p>
                            )}
                            {!ok && (
                              <p className="text-[10px] mt-0.5 opacity-80">{tc.result.error}</p>
                            )}
                          </div>
                          <span className="flex-shrink-0 opacity-60">{iconMap[tc.name]}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {isTyping && (
              <div className="flex gap-3 agent-chat-message">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base flex-shrink-0" style={{ backgroundColor: '#EEF2FF' }}>📚</div>
                <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 border border-[#E8E5DF] shadow-sm">
                  <div className="flex gap-1 items-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#9B9994] animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#9B9994] animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#9B9994] animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-5 py-4 border-t border-[#E8E5DF] bg-white flex-shrink-0">
            <div className="flex items-end gap-3 bg-[#F3F1ED] rounded-xl px-4 py-3 border border-[#E8E5DF] focus-within:border-[#5B4EFF]/50 focus-within:ring-1 focus-within:ring-[#5B4EFF]/20 transition-all">
              <button className="text-[#9B9994] hover:text-[#6B6860]">
                <Paperclip size={16} />
              </button>
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }}}
                placeholder={selectedAgent ? `Message ${AGENTS.find(a => a.id === selectedAgent)?.name}...` : 'Assign a task or ask any agent...'}
                className="flex-1 bg-transparent text-sm text-[#1A1917] placeholder-[#9B9994] resize-none outline-none max-h-24 leading-relaxed"
                rows={1}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim()}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-all disabled:opacity-40"
                style={{ backgroundColor: input.trim() ? '#5B4EFF' : '#E8E5DF' }}
              >
                <Send size={14} className={input.trim() ? 'text-white' : 'text-[#9B9994]'} />
              </button>
            </div>
            <p className="text-[10px] text-[#D4D0C8] text-center mt-2">Agents act autonomously · your messages inform their priorities</p>
          </div>
        </div>

        {/* Right: Activity + Agent Conversations */}
        <div className="hidden lg:flex w-64 flex-shrink-0 border-l border-[#E8E5DF] bg-[#F3F1ED] flex-col">
          {/* Tab switcher */}
          <div className="flex border-b border-[#E8E5DF] flex-shrink-0">
            <button
              onClick={() => setRightTab('activity')}
              className={`flex-1 py-2.5 text-[10px] font-semibold transition-colors ${
                rightTab === 'activity'
                  ? 'text-[#5B4EFF] border-b-2 border-[#5B4EFF] bg-white'
                  : 'text-[#9B9994] hover:text-[#6B6860]'
              }`}
            >
              Activity
            </button>
            <button
              onClick={() => setRightTab('conversations')}
              className={`flex-1 py-2.5 text-[10px] font-semibold transition-colors ${
                rightTab === 'conversations'
                  ? 'text-[#5B4EFF] border-b-2 border-[#5B4EFF] bg-white'
                  : 'text-[#9B9994] hover:text-[#6B6860]'
              }`}
            >
              Conversations
            </button>
          </div>

          {rightTab === 'activity' ? (
            <>
              <div className="px-4 py-3 border-b border-[#E8E5DF] flex items-center justify-between flex-shrink-0">
                <h3 className="font-semibold text-xs text-[#1A1917]">Recent Activity</h3>
                <span className="flex items-center gap-1 text-[9px] font-medium text-[#22C55E]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse inline-block" />
                  LIVE
                </span>
              </div>
              <div className="flex-1 overflow-y-auto py-2">
                {activities.length === 0 ? (
                  <p className="px-4 py-6 text-[10px] text-[#9B9994] text-center">No activity yet. Run an agent to see live logs.</p>
                ) : activities.map((act) => {
                  const agent = AGENTS.find(a => a.id === act.agent);
                  const isNew = act.id === latestLogId;
                  return (
                    <div
                      key={act.id}
                      className={`flex items-start gap-2.5 px-4 py-2.5 transition-colors ${isNew ? 'bg-[#5B4EFF]/5 border-l-2 border-[#5B4EFF]' : 'hover:bg-white/40'}`}
                    >
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center text-xs flex-shrink-0 mt-0.5" style={{ backgroundColor: agent?.bgColor }}>
                        {agent?.emoji}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-[#1A1917] leading-snug line-clamp-2">{act.action}</p>
                        <p className="text-[9px] text-[#9B9994] mt-0.5">{act.timestamp}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <AgentConversationViewer userId={userId} />
          )}
        </div>
      </div>

      {/* Agent Config Dialog */}
      {configDialog.agent && (
        <AgentConfigDialog
          agent={configDialog.agent}
          open={configDialog.open}
          onOpenChange={(open) => setConfigDialog(d => ({ ...d, open }))}
        />
      )}

      {/* Clear chat confirmation */}
      <ConfirmDialog
        open={clearConfirm}
        onOpenChange={setClearConfirm}
        title="Clear conversation?"
        description="This will remove all messages from the current chat. This cannot be undone."
        confirmLabel="Clear Chat"
        confirmDestructive
        onConfirm={() => {
          setMessages([]);
          if (selectedAgent) {
            try { localStorage.removeItem(`arc_chat_${selectedAgent}`); } catch {}
          }
        }}
      />
    </AppLayout>
  );
}
