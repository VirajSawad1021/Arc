'use client';
import { useState, useEffect } from 'react';
import { Mail, AlertCircle, Info, CheckCircle, Clock, ChevronRight, Edit3, Send, Archive, Tag, Sparkles, Reply, RefreshCw } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { EMAILS } from '@/lib/data';

const CATEGORIES = [
  { id: 'critical', label: 'Critical', icon: AlertCircle, color: '#EF4444', bg: '#FEE2E2', count: 2 },
  { id: 'important', label: 'Important', icon: Info, color: '#F59E0B', bg: '#FEF3C7', count: 4 },
  { id: 'low', label: 'Low Priority', icon: CheckCircle, color: '#22C55E', bg: '#F0FDF4', count: 7 },
  { id: 'drafts', label: 'Agent Drafts', icon: Sparkles, color: '#5B4EFF', bg: '#EEF2FF', count: EMAILS.length },
];

const AGENT_RESPONSES: Record<string, { draft: string; confidence: number; tone: string }> = {
  'e1': {
    draft: 'Dear Viraj,\n\nThank you for your message. I understand your concern regarding the assignment extension. Given the circumstances you\'ve described, I\'m happy to grant a 2-day extension. Please ensure the submission is made by Dec 12th, 11:59 PM.\n\nBest regards,\nDr. Sharma',
    confidence: 92,
    tone: 'Professional, empathetic',
  },
  'e2': {
    draft: 'Hi Team,\n\nThank you for reaching out about the AI Ethics panel. I would be delighted to participate as a speaker. I\'m available on both proposed dates. Please send over any preparation materials at your earliest convenience.\n\nLooking forward to the discussion.\n\nBest,\nDr. Sharma',
    confidence: 87,
    tone: 'Enthusiastic, professional',
  },
  'e3': {
    draft: 'Hi Priya,\n\nThank you for your thoughtful questions about career paths in AI research. I suggest scheduling office hours this week — I\'d be happy to discuss your options in detail and help you map out potential trajectories.\n\nPlease check the course portal for my available slots.\n\nWarm regards,\nDr. Sharma',
    confidence: 95,
    tone: 'Warm, mentoring',
  },
};

export default function MailTriagePage() {
  const [selectedCategory, setSelectedCategory] = useState('drafts');
  const [emails, setEmails] = useState(EMAILS);
  const [gmailLoaded, setGmailLoaded] = useState(false);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [selectedEmailId, setSelectedEmailId] = useState<string>(EMAILS[0]?.id || '');
  const [editingDraft, setEditingDraft] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<'idle' | 'sent' | 'error'>('idle');

  async function handleSend() {
    if (!selectedEmail) return;
    const body = draftText || agentDraft?.draft || '';
    if (!body.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/integrations/gmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to:      selectedEmail.from,
          subject: `Re: ${selectedEmail.subject}`,
          body,
        }),
      });
      setSendResult(res.ok ? 'sent' : 'error');
    } catch {
      setSendResult('error');
    } finally {
      setSending(false);
      setTimeout(() => setSendResult('idle'), 3000);
    }
  }

  // Try to load real Gmail messages on mount
  useEffect(() => {
    setGmailLoading(true);
    fetch('/api/integrations/gmail?max=15')
      .then(r => r.json())
      .then(res => {
        if (res?.data?.messages?.length) {
          // Map GmailMessage → Email
          const mapped = res.data.messages.map((g: {
            id: string; from: string; subject: string;
            snippet: string; body: string; date: string; unread: boolean;
          }): import('@/types').Email => ({
            id:          g.id,
            from:        g.from,
            subject:     g.subject,
            preview:     g.snippet,
            fullContent: g.body || g.snippet,
            timestamp:   new Date(g.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) || g.date,
            urgency:     'low',
            read:        !g.unread,
          }));
          setEmails(mapped);
          setSelectedEmailId(mapped[0]?.id ?? '');
          setGmailLoaded(true);
        }
      })
      .catch(() => {})
      .finally(() => setGmailLoading(false));
  }, []);

  const selectedEmail = emails.find(e => e.id === selectedEmailId);
  const agentDraft = selectedEmailId ? AGENT_RESPONSES[selectedEmailId] : null;

  return (
    <AppLayout role="teacher">
      <div className="flex h-full">
        {/* Left: categories */}
        <div className="w-52 flex-shrink-0 border-r border-[#E8E5DF] bg-[#F3F1ED] flex flex-col px-3 py-4 gap-1">
          <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider px-2 mb-2">Inbox</p>
          {CATEGORIES.map(cat => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-all ${selectedCategory === cat.id ? 'bg-white shadow-sm' : 'hover:bg-white/50'}`}
              >
                <Icon size={13} style={{ color: cat.color }} />
                <span className={`flex-1 text-xs ${selectedCategory === cat.id ? 'font-semibold text-[#1A1917]' : 'text-[#6B6860]'}`}>{cat.label}</span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ color: cat.color, backgroundColor: cat.bg }}>{cat.count}</span>
              </button>
            );
          })}

          {/* Mail agent status */}
          <div className="mt-auto p-3 rounded-xl bg-gradient-to-br from-[#5B4EFF]/10 to-[#A855F7]/10 border border-[#5B4EFF]/20">
            <p className="text-[10px] font-semibold text-[#5B4EFF] mb-1">✉️ Mail Agent</p>
            <p className="text-[10px] text-[#6B6860] leading-snug">Drafted responses for {emails.length} emails. Awaiting approval.</p>
          </div>
        </div>

        {/* Middle: Email list */}
        <div className="w-72 flex-shrink-0 border-r border-[#E8E5DF] bg-white flex flex-col">
          <div className="px-4 py-3 border-b border-[#E8E5DF] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold text-[#1A1917]">Agent Drafts Ready</p>
              {gmailLoaded && (
                <span className="text-[9px] font-semibold bg-[#EEF0FF] text-[#5B4EFF] rounded-full px-1.5 py-0.5">✉️ Gmail</span>
              )}
              {gmailLoading && (
                <RefreshCw size={10} className="text-[#9B9994] animate-spin" />
              )}
            </div>
            <span className="text-[10px] text-[#9B9994]">{emails.length} emails</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#F3F1ED]">
            {emails.map(email => {
              const draft = AGENT_RESPONSES[email.id];
              return (
                <button
                  key={email.id}
                  onClick={() => { setSelectedEmailId(email.id); setEditingDraft(false); setDraftText(draft?.draft || ''); }}
                  className={`w-full text-left px-4 py-3 hover:bg-[#FAFAF8] transition-colors ${selectedEmailId === email.id ? 'bg-[#F3F1ED]' : ''}`}
                >
                  <div className="flex items-start gap-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5B4EFF]/20 to-[#A855F7]/20 flex items-center justify-center text-sm font-bold text-[#5B4EFF] flex-shrink-0">
                      {email.from.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-[#1A1917] truncate">{email.from}</p>
                        <span className="text-[9px] text-[#9B9994] flex-shrink-0 ml-1">{email.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-[#4A4845] font-medium truncate mt-0.5">{email.subject}</p>
                      <p className="text-[10px] text-[#9B9994] truncate mt-0.5">{email.preview}</p>
                      {draft && (
                        <div className="flex items-center gap-1 mt-1">
                          <Sparkles size={8} className="text-[#5B4EFF]" />
                          <span className="text-[9px] text-[#5B4EFF] font-medium">Draft ready · {draft.confidence}% confidence</span>
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Email detail + agent draft */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#FAFAF8]">
          {selectedEmail ? (
            <>
              {/* Email header */}
              <div className="px-5 py-4 border-b border-[#E8E5DF] bg-white flex-shrink-0">
                <h2 className="text-sm font-bold text-[#1A1917] mb-1">{selectedEmail.subject}</h2>
                <div className="flex items-center gap-3 text-[11px] text-[#9B9994]">
                  <span>From: <span className="text-[#4A4845] font-medium">{selectedEmail.from}</span></span>
                  <span>·</span>
                  <span>{selectedEmail.timestamp}</span>
                </div>
              </div>

              {/* Email body */}
              <div className="flex-1 overflow-y-auto">
                <div className="px-5 py-4 bg-white border-b border-[#E8E5DF]">
                  <p className="text-sm text-[#1A1917] leading-relaxed whitespace-pre-wrap">{selectedEmail.fullContent}</p>
                </div>

                {/* Agent draft section */}
                {agentDraft && (
                  <div className="px-5 py-4">
                    <div className="bg-gradient-to-br from-[#5B4EFF]/5 to-[#A855F7]/5 border border-[#5B4EFF]/20 rounded-2xl p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Sparkles size={14} className="text-[#5B4EFF]" />
                          <p className="text-xs font-bold text-[#1A1917]">Mail Agent Draft</p>
                          <span className="text-[10px] bg-[#22C55E]/15 text-[#22C55E] px-2 py-0.5 rounded-full font-medium">{agentDraft.confidence}% confidence</span>
                        </div>
                        <span className="text-[10px] text-[#9B9994] bg-[#F3F1ED] px-2 py-0.5 rounded-full">{agentDraft.tone}</span>
                      </div>

                      {editingDraft ? (
                        <textarea
                          value={draftText || agentDraft.draft}
                          onChange={e => setDraftText(e.target.value)}
                          className="w-full text-sm text-[#1A1917] bg-white rounded-xl border border-[#5B4EFF]/20 p-3 leading-relaxed resize-none outline-none focus:ring-1 focus:ring-[#5B4EFF]/30 min-h-[160px]"
                        />
                      ) : (
                        <div className="bg-white rounded-xl border border-[#5B4EFF]/10 p-3">
                          <p className="text-sm text-[#1A1917] leading-relaxed whitespace-pre-wrap">{agentDraft.draft}</p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-3">
                        <button
                          onClick={() => setEditingDraft(!editingDraft)}
                          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[#E8E5DF] bg-white text-[#6B6860] hover:bg-[#F3F1ED] transition-colors"
                        >
                          <Edit3 size={11} /> {editingDraft ? 'Preview' : 'Edit Draft'}
                        </button>
                        <button className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[#E8E5DF] bg-white text-[#6B6860] hover:bg-[#F3F1ED] transition-colors">
                          <Archive size={11} /> Archive
                        </button>
                        <button className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[#E8E5DF] bg-white text-[#F59E0B] hover:bg-[#FEF3C7] transition-colors">
                          <Tag size={11} /> Label
                        </button>
                        <button
                          onClick={handleSend}
                          disabled={sending}
                          className={`flex items-center gap-1.5 text-xs px-4 py-2 rounded-lg font-semibold text-white transition-colors ml-auto ${
                            sendResult === 'sent'  ? 'bg-[#22C55E]' :
                            sendResult === 'error' ? 'bg-[#EF4444]' :
                            sending               ? 'bg-[#9B9994]' :
                            'bg-[#5B4EFF] hover:bg-[#4840D4]'
                          }`}
                        >
                          <Send size={11} /> {sendResult === 'sent' ? 'Sent!' : sendResult === 'error' ? 'Failed' : sending ? 'Sending…' : 'Send Reply'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#9B9994]">
              <div className="text-center">
                <Mail size={40} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">Select an email to view</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
