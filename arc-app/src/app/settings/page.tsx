'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Bell, Bot, Palette, Shield, Link2, Check, Moon, Sun, BellRing, BellOff, Eye, EyeOff, Database, BarChart3, Brain } from 'lucide-react';

const SECTIONS = [
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'integrations', label: 'Integrations', icon: Link2 },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'ai-context', label: 'AI Context', icon: Brain },
];

const AGENT_SETTINGS = [
  { id: 'study', name: 'Study Agent', emoji: '??', enabled: true, desc: 'Analyzes performance and plans study sessions' },
  { id: 'planner', name: 'Planner Agent', emoji: '???', enabled: true, desc: 'Manages your daily and weekly schedule' },
  { id: 'wellness', name: 'Wellness Agent', emoji: '??', enabled: true, desc: 'Monitors stress and suggests breaks' },
  { id: 'opportunity', name: 'Opportunity Agent', emoji: '??', enabled: true, desc: 'Scans for fellowships, internships, and more' },
  { id: 'social', name: 'Social Agent', emoji: '??', enabled: false, desc: 'Manages campus connections and outreach' },
  { id: 'research', name: 'Research Agent', emoji: '??', enabled: true, desc: 'Finds papers, labs, and collaboration opportunities' },
  { id: 'finance', name: 'Finance Agent', emoji: '??', enabled: false, desc: 'Tracks scholarships, budgets, and funding' },
  { id: 'mail', name: 'Mail Agent', emoji: '??', enabled: true, desc: 'Drafts and triages email for teachers' },
];

const INTEGRATIONS = [
  { name: 'Notion',          apiKey: 'notion',  icon: '??', connected: false, desc: 'Save study plans and notes directly to your Notion pages' },
  { name: 'Gmail',           apiKey: 'gmail',   icon: '??', connected: false, desc: 'Read and send real emails from your Google inbox' },
  { name: 'WhatsApp',        apiKey: 'twilio',  icon: '??', connected: false, desc: 'Receive ARC notifications via WhatsApp (Twilio)' },
  { name: 'Web Search',      apiKey: 'serper',  icon: '??', connected: false, desc: 'Research Agent powered by live Google search results' },
  { name: 'Google Calendar', apiKey: '',        icon: '??', connected: true,  desc: 'Events, deadlines, and classes pulled into planner' },
  { name: 'GitHub',          apiKey: '',        icon: '??', connected: false, desc: 'Track project commits and coding activity' },
  { name: 'Slack',           apiKey: 'slack',   icon: '??', connected: false, desc: 'Lab and club communication aggregation' },
];

export default function SettingsPage() {
  const [active, setActive] = useState('agents');
  const [agents, setAgents] = useState(Object.fromEntries(AGENT_SETTINGS.map(a => [a.id, a.enabled])));
  const [integrations, setIntegrations] = useState(Object.fromEntries(INTEGRATIONS.map(i => [i.name, i.connected])));
  const [saved, setSaved] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // Fetch real integration status on mount
  useEffect(() => {
    fetch('/api/integrations/status')
      .then(r => r.json())
      .then(res => {
        if (res?.data) {
          const s = res.data;
          setIntegrations(prev => ({
            ...prev,
            Notion:       s.notion   ?? prev['Notion'],
            Gmail:        s.gmail    ?? prev['Gmail'],
            WhatsApp:     s.twilio   ?? prev['WhatsApp'],
            'Web Search': s.serper   ?? prev['Web Search'],
            Slack:        s.slack    ?? prev['Slack'],
          }));
        }
      })
      .catch(() => {});
  }, []);

  // Notification preferences
  const [notifs, setNotifs] = useState({
    pushEnabled:       true,
    agentActivity:     true,
    deadlineReminders: true,
    studyReminders:    true,
    newOpportunities:  true,
    weeklySummary:     false,
    emailDigest:       false,
  });

  // Privacy settings
  const [privacy, setPrivacy] = useState({
    profileVisibility: 'campus' as 'public' | 'campus' | 'private',
    analyticsOptIn:    true,
    anonymousUsage:    true,
    dataRetention:     '90d' as '30d' | '90d' | '1y',
  });

  // AI context preview
  const [aiCtx, setAiCtx] = useState<{
    name: string; university: string; year: string; degree: string;
    age: string; subjects: string[]; achievements: string[];
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('arc_profile');
      if (raw) {
        const p = JSON.parse(raw);
        setAiCtx({
          name:         p.name         ?? '',
          university:   p.university   ?? '',
          year:         p.year         ?? '',
          degree:       p.degree       ?? '',
          age:          p.age          ?? '',
          subjects:     Array.isArray(p.subjects)     ? p.subjects     : [],
          achievements: Array.isArray(p.achievements) ? p.achievements : [],
        });
      }
    } catch {}
  }, []);

  // Sync dark mode from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('arc_theme');
    if (stored === 'dark') {
      setIsDark(true);
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }, []);

  // Fetch live agent statuses from API
  useEffect(() => {
    fetch('/api/agents')
      .then(r => r.json())
      .then(res => {
        if (res?.data) {
          const map: Record<string, boolean> = {};
          for (const ag of res.data) map[ag.id] = ag.status === 'active';
          setAgents(prev => ({ ...prev, ...map }));
        }
      })
      .catch(() => {});
  }, []);

  const toggleAgent = (id: string) => {
    const newActive = !agents[id];
    setAgents(a => ({ ...a, [id]: newActive }));
    fetch(`/api/agents/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: newActive }),
    }).catch(() => setAgents(a => ({ ...a, [id]: !newActive })));
  };

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('arc_theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('arc_theme', 'light');
    }
  };

  const save = () => { setSaved(true); setTimeout(() => setSaved(false), 2000); };

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row h-full">
        {/* Sidebar — horizontal scrollable tab bar on mobile, vertical list on md+ */}
        <div className="md:w-48 flex-shrink-0 border-b md:border-b-0 md:border-r border-[#E8E5DF] bg-[#F3F1ED] px-3 py-3 md:py-5 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-x-visible">
          <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider px-2 mb-2">Settings</p>
          {SECTIONS.map(s => {
            const Icon = s.icon;
            return (
              <button key={s.id} onClick={() => setActive(s.id)} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs transition-all ${active === s.id ? 'bg-white font-semibold text-[#1A1917] shadow-sm' : 'text-[#6B6860] hover:bg-white/50'}`}>
                <Icon size={13} /> {s.label}
              </button>
            );
          })}
        </div>
        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {active === 'agents' && (
            <>
              <h2 className="text-sm font-bold text-[#1A1917] mb-4">Agent Configuration</h2>
              <div className="flex flex-col gap-3">
                {AGENT_SETTINGS.map(agent => (
                  <div key={agent.id} className="flex items-center gap-3 bg-white border border-[#E8E5DF] rounded-xl px-4 py-3">
                    <span className="text-xl">{agent.emoji}</span>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-[#1A1917]">{agent.name}</p>
                      <p className="text-[10px] text-[#9B9994]">{agent.desc}</p>
                    </div>
                    <button onClick={() => toggleAgent(agent.id)} className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${agents[agent.id] ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`}>
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${agents[agent.id] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {active === 'integrations' && (
            <>
              <h2 className="text-sm font-bold text-[#1A1917] mb-4">Connected Tools</h2>
              <div className="flex flex-col gap-3">
                {INTEGRATIONS.map(intg => (
                  <div key={intg.name} className="flex items-center gap-3 bg-white border border-[#E8E5DF] rounded-xl px-4 py-3">
                    <span className="text-xl">{intg.icon}</span>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-[#1A1917]">{intg.name}</p>
                      <p className="text-[10px] text-[#9B9994]">{intg.desc}</p>
                    </div>
                    <button onClick={() => setIntegrations(i => ({ ...i, [intg.name]: !i[intg.name] }))} className={`text-[10px] font-semibold px-3 py-1.5 rounded-lg border transition-colors ${integrations[intg.name] ? 'bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20' : 'text-[#6B6860] border-[#E8E5DF] hover:bg-[#F3F1ED]'}`}>
                      {integrations[intg.name] ? 'Connected' : 'Connect'}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {active === 'appearance' && (
            <>
              <h2 className="text-sm font-bold text-[#1A1917] mb-4">Appearance</h2>
              <div className="flex flex-col gap-3">
                <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {isDark ? <Moon size={15} className="text-[#5B4EFF]" /> : <Sun size={15} className="text-[#F59E0B]" />}
                      <div>
                        <p className="text-xs font-semibold text-[#1A1917]">Dark Mode</p>
                        <p className="text-[10px] text-[#9B9994] mt-0.5">{isDark ? 'Dark theme enabled' : 'Light theme active'}</p>
                      </div>
                    </div>
                    <button
                      onClick={toggleDarkMode}
                      className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${isDark ? 'bg-[#5B4EFF]' : 'bg-[#D4D0C8]'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${isDark ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                </div>
                <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                  <p className="text-xs font-semibold text-[#1A1917] mb-2">Accent Color</p>
                  <div className="flex gap-2">
                    {['#5B4EFF','#EC4899','#22C55E','#F59E0B','#0EA5E9','#EF4444'].map(c => (
                      <button key={c} className="w-6 h-6 rounded-full border-2 border-white shadow-sm hover:scale-110 transition-transform" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </div>
                <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                  <p className="text-xs font-semibold text-[#1A1917] mb-1">Font Size</p>
                  <p className="text-[10px] text-[#9B9994] mb-3">Adjusts text size across all panels</p>
                  <div className="flex gap-2">
                    {['Small','Medium','Large'].map(s => (
                      <button key={s} className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${s === 'Medium' ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]' : 'border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]'}`}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
          {active === 'notifications' && (
            <>
              <h2 className="text-sm font-bold text-[#1A1917] mb-4">Notification Preferences</h2>
              <div className="flex flex-col gap-3">
                {[
                  { key: 'pushEnabled'       , icon: <BellRing size={14} className="text-[#5B4EFF]" />, label: 'Push notifications', desc: 'Enable browser / mobile push alerts' },
                  { key: 'agentActivity'     , icon: <Bot size={14} className="text-[#5B4EFF]" />, label: 'Agent activity', desc: 'Notify when agents complete a task or take action' },
                  { key: 'deadlineReminders' , icon: <Bell size={14} className="text-[#EF4444]" />, label: 'Deadline reminders', desc: '24 h and 1 h before each deadline' },
                  { key: 'studyReminders'    , icon: <Bell size={14} className="text-[#F59E0B]" />, label: 'Study session reminders', desc: 'Reminder when a scheduled study block starts' },
                  { key: 'newOpportunities'  , icon: <Bell size={14} className="text-[#22C55E]" />, label: 'New opportunities', desc: 'When Opportunity Agent finds a strong match' },
                  { key: 'weeklySummary'     , icon: <BarChart3 size={14} className="text-[#0EA5E9]" />, label: 'Weekly summary', desc: 'Agent performance and progress digest every Monday' },
                  { key: 'emailDigest'       , icon: <Bell size={14} className="text-[#9B9994]" />, label: 'Email digest', desc: 'Daily summary of key activity sent to your email' },
                ].map(({ key, icon, label, desc }) => (
                  <div key={key} className="flex items-center gap-3 bg-white border border-[#E8E5DF] rounded-xl px-4 py-3">
                    <span>{icon}</span>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-[#1A1917]">{label}</p>
                      <p className="text-[10px] text-[#9B9994]">{desc}</p>
                    </div>
                    <button
                      role="switch"
                      aria-checked={notifs[key as keyof typeof notifs] as boolean}
                      onClick={() => setNotifs(n => ({ ...n, [key]: !n[key as keyof typeof notifs] }))}
                      className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${notifs[key as keyof typeof notifs] ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${notifs[key as keyof typeof notifs] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {active === 'privacy' && (
            <>
              <h2 className="text-sm font-bold text-[#1A1917] mb-4">Privacy &amp; Data</h2>
              <div className="flex flex-col gap-4">
                {/* Profile visibility */}
                <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Eye size={14} className="text-[#5B4EFF]" />
                    <p className="text-xs font-semibold text-[#1A1917]">Profile visibility</p>
                  </div>
                  <p className="text-[10px] text-[#9B9994] mb-3">Who can see your profile in Campus Orbit and Open Orbit.</p>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { v: 'public' , label: 'Public', desc: 'Everyone' },
                      { v: 'campus' , label: 'Campus only', desc: 'Your university' },
                      { v: 'private', label: 'Private', desc: 'Only you' },
                    ].map(({ v, label, desc }) => (
                      <button
                        key={v}
                        onClick={() => setPrivacy(p => ({ ...p, profileVisibility: v as any }))}
                        className={`px-3 py-2 rounded-xl border text-left transition-all ${
                          privacy.profileVisibility === v
                            ? 'bg-[#5B4EFF]/8 border-[#5B4EFF] text-[#5B4EFF]'
                            : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/40'
                        }`}
                      >
                        <p className="text-xs font-semibold">{label}</p>
                        <p className="text-[9px] opacity-70">{desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                {/* Data retention */}
                <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Database size={14} className="text-[#5B4EFF]" />
                    <p className="text-xs font-semibold text-[#1A1917]">Data retention</p>
                  </div>
                  <p className="text-[10px] text-[#9B9994] mb-3">How long ARC stores your activity and agent logs.</p>
                  <div className="flex gap-2">
                    {[{ v: '30d', label: '30 days' }, { v: '90d', label: '90 days' }, { v: '1y', label: '1 year' }].map(({ v, label }) => (
                      <button
                        key={v}
                        onClick={() => setPrivacy(p => ({ ...p, dataRetention: v as any }))}
                        className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                          privacy.dataRetention === v
                            ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]'
                            : 'border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {/* Toggles */}
                {[
                  { key: 'analyticsOptIn', icon: <BarChart3 size={14} className="text-[#5B4EFF]" />, label: 'Personalized insights', desc: 'Allow ARC to analyze your behavior to improve agent recommendations' },
                  { key: 'anonymousUsage', icon: <EyeOff size={14} className="text-[#9B9994]" />, label: 'Share anonymous usage data', desc: 'Helps improve ARC for all students — no personal data is included' },
                ].map(({ key, icon, label, desc }) => (
                  <div key={key} className="flex items-center gap-3 bg-white border border-[#E8E5DF] rounded-xl px-4 py-3">
                    <span>{icon}</span>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-[#1A1917]">{label}</p>
                      <p className="text-[10px] text-[#9B9994]">{desc}</p>
                    </div>
                    <button
                      role="switch"
                      aria-checked={privacy[key as keyof typeof privacy] as boolean}
                      onClick={() => setPrivacy(p => ({ ...p, [key]: !p[key as keyof typeof p] }))}
                      className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${privacy[key as keyof typeof privacy] ? 'bg-[#22C55E]' : 'bg-[#D4D0C8]'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${privacy[key as keyof typeof privacy] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {active === 'ai-context' && (
            <>
              <h2 className="text-sm font-bold text-[#1A1917] mb-1">AI Context</h2>
              <p className="text-[11px] text-[#9B9994] mb-4">This information is automatically sent to your agents with every message to provide personalised, context-aware responses.</p>
              {!aiCtx || (!aiCtx.name && !aiCtx.subjects.length) ? (
                <div className="bg-[#FFFBEB] border border-[#F59E0B]/20 rounded-xl px-4 py-5 text-center">
                  <Brain size={24} className="text-[#F59E0B] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[#1A1917] mb-1">No context set yet</p>
                  <p className="text-[11px] text-[#9B9994]">Fill in your profile to give agents more context about you.</p>
                  <a href="/profile/edit" className="inline-block mt-3 text-[11px] font-semibold text-[#5B4EFF] hover:underline">Go to Profile ?</a>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Identity card */}
                  <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Brain size={13} className="text-[#5B4EFF]" />
                      <p className="text-xs font-semibold text-[#1A1917]">Student Identity</p>
                      <span className="ml-auto text-[9px] font-semibold bg-[#EEF0FF] text-[#5B4EFF] rounded-full px-2 py-0.5">Sent with every message</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                      {[
                        { label: 'Name',       val: aiCtx.name       },
                        { label: 'University', val: aiCtx.university  },
                        { label: 'Year',       val: aiCtx.year       },
                        { label: 'Degree',     val: aiCtx.degree     },
                        { label: 'Age',        val: aiCtx.age        },
                      ].filter(r => r.val).map(({ label, val }) => (
                        <div key={label}>
                          <p className="text-[10px] text-[#9B9994] uppercase tracking-wide">{label}</p>
                          <p className="text-xs font-medium text-[#1A1917] mt-0.5">{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* Subjects */}
                  {aiCtx.subjects.length > 0 && (
                    <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                      <p className="text-xs font-semibold text-[#1A1917] mb-2">Subjects &amp; Courses</p>
                      <div className="flex flex-wrap gap-1.5">
                        {aiCtx.subjects.map(s => (
                          <span key={s} className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#EEF0FF] text-[#5B4EFF]">{s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* Achievements */}
                  {aiCtx.achievements.length > 0 && (
                    <div className="bg-white border border-[#E8E5DF] rounded-xl px-4 py-4">
                      <p className="text-xs font-semibold text-[#1A1917] mb-2">Achievements</p>
                      <div className="flex flex-wrap gap-1.5">
                        {aiCtx.achievements.map(a => (
                          <span key={a} className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F0FDF4] text-[#16A34A]">{a}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="text-[10px] text-[#9B9994] text-center">
                    Update your context in{' '}
                    <a href="/profile/edit" className="text-[#5B4EFF] font-semibold hover:underline">Profile ? Edit</a>
                  </p>
                </div>
              )}
            </>
          )}
          <div className="flex justify-end mt-6">
            <button onClick={save} className={`flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all ${saved ? 'bg-[#22C55E] text-white' : 'bg-[#5B4EFF] text-white hover:bg-[#4840D4]'}`}>
              {saved && <Check size={13} />} {saved ? 'Saved!' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
