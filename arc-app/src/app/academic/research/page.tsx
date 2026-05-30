'use client';
import AppLayout from '@/components/layout/AppLayout';
import { BookOpen, ExternalLink, Search, Plus, X, Trash2, Loader2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

interface Paper {
  id: string;
  title: string;
  authors: string | null;
  venue: string | null;
  year: number | null;
  url: string | null;
  relevance?: number;
  tags: string[];
  status: string;
  abstract?: string | null;
}

const LAB_OPPS = [
  { lab: 'NLP Systems Lab', pi: 'Prof. Aisha Patel', university: 'IIT Bombay', match: 93, deadline: 'Mar 1', open: true },
  { lab: 'Human-Centered AI Lab', pi: 'Dr. Raj Mehra', university: 'IIIT Hyderabad', match: 88, deadline: 'Mar 15', open: true },
  { lab: 'DeepMind Scholars Program', pi: 'Various', university: 'DeepMind', match: 84, deadline: 'Apr 1', open: true },
];

const STATUS_COLORS: Record<string, string> = {
  saved: '#5B4EFF',
  reading: '#F59E0B',
  done: '#22C55E',
};

export default function ResearchHubPage() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ title: '', authors: '', venue: '', year: '', url: '', tags: '', abstract: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/research-papers')
      .then(r => r.json())
      .then(res => {
        const data = Array.isArray(res?.data) ? res.data : [];
        setPapers(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = papers.filter(p =>
    !search ||
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    (p.authors ?? '').toLowerCase().includes(search.toLowerCase()) ||
    p.tags.some(t => t.toLowerCase().includes(search.toLowerCase()))
  );

  async function handleAdd() {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/research-papers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim(),
          authors: form.authors.trim() || null,
          venue: form.venue.trim() || null,
          year: form.year ? parseInt(form.year) : null,
          url: form.url.trim() || null,
          tags: form.tags.split(',').map((t: string) => t.trim()).filter(Boolean),
          abstract: form.abstract.trim() || null,
          status: 'saved',
        }),
      });
      const json = await res.json();
      if (json?.data) setPapers(prev => [json.data, ...prev]);
      setForm({ title: '', authors: '', venue: '', year: '', url: '', tags: '', abstract: '' });
      setAddOpen(false);
    } catch {}
    setSaving(false);
  }

  async function handleDelete(id: string) {
    setPapers(prev => prev.filter(p => p.id !== id));
    await fetch(`/api/research-papers?id=${id}`, { method: 'DELETE' }).catch(() => {});
  }

  function cycleStatus(paper: Paper) {
    const cycle = ['saved', 'reading', 'done'];
    const next = cycle[(cycle.indexOf(paper.status) + 1) % cycle.length];
    setPapers(prev => prev.map(p => p.id === paper.id ? { ...p, status: next } : p));
  }

  return (
    <AppLayout>
      <div className="flex h-full overflow-hidden">
        {/* Papers panel */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-xl font-bold text-[#1A1917]">Research Hub</h1>
              <p className="text-xs text-[#9B9994] mt-0.5">Save papers from agent chat · Add manually · {filtered.length} paper{filtered.length !== 1 ? 's' : ''}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-white border border-[#E8E5DF] rounded-xl px-3 py-2 focus-within:border-[#5B4EFF]/50 w-52">
                <Search size={13} className="text-[#9B9994]" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search papers, authors…" className="text-xs bg-transparent outline-none placeholder-[#D4D0C8] text-[#1A1917] flex-1" />
              </div>
              <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
                <Dialog.Trigger asChild>
                  <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors">
                    <Plus size={12} /> Add Paper
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40" />
                  <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                    <div className="flex items-center justify-between mb-4">
                      <Dialog.Title className="text-base font-bold text-[#1A1917]">Add Research Paper</Dialog.Title>
                      <Dialog.Close asChild><button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16} /></button></Dialog.Close>
                    </div>
                    <div className="flex flex-col gap-3">
                      {([
                        { key: 'title', label: 'Title *', placeholder: 'Attention Is All You Need' },
                        { key: 'authors', label: 'Authors', placeholder: 'Vaswani et al.' },
                        { key: 'venue', label: 'Venue / Conference', placeholder: 'NeurIPS 2017' },
                        { key: 'year', label: 'Year', placeholder: '2017' },
                        { key: 'url', label: 'URL / Link', placeholder: 'https://arxiv.org/abs/...' },
                        { key: 'tags', label: 'Tags (comma-separated)', placeholder: 'transformers, nlp, attention' },
                      ] as { key: keyof typeof form; label: string; placeholder: string }[]).map(f => (
                        <div key={f.key}>
                          <label className="text-xs font-semibold text-[#4A4845] block mb-1">{f.label}</label>
                          <input
                            value={form[f.key]}
                            onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder={f.placeholder}
                            className="w-full text-sm bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 text-[#1A1917]"
                          />
                        </div>
                      ))}
                      <div>
                        <label className="text-xs font-semibold text-[#4A4845] block mb-1">Abstract (optional)</label>
                        <textarea
                          value={form.abstract}
                          onChange={e => setForm(prev => ({ ...prev, abstract: e.target.value }))}
                          placeholder="Paste abstract here…"
                          rows={3}
                          className="w-full text-sm bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 text-[#1A1917] resize-none"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 mt-5">
                      <Dialog.Close asChild>
                        <button className="flex-1 text-xs text-[#6B6860] border border-[#E8E5DF] rounded-xl py-2.5 hover:bg-[#F3F1ED]">Cancel</button>
                      </Dialog.Close>
                      <button
                        onClick={handleAdd}
                        disabled={saving || !form.title.trim()}
                        className="flex-1 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl py-2.5 hover:bg-[#4840D4] disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        {saving ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                        {saving ? 'Saving…' : 'Save Paper'}
                      </button>
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 text-[#9B9994]">
              <Loader2 size={20} className="animate-spin mr-2" /> Loading papers…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <BookOpen size={32} className="text-[#D4D0C8] mb-3" />
              <p className="text-sm font-medium text-[#6B6860]">No papers yet</p>
              <p className="text-xs text-[#9B9994] mt-1 max-w-xs">
                Ask the Research Agent to find papers, or click &ldquo;Add Paper&rdquo; to save one manually.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map(paper => (
                <div key={paper.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 hover:shadow-sm transition-shadow group">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2">
                        <p className="text-sm font-bold text-[#1A1917] leading-snug flex-1">{paper.title}</p>
                        {paper.relevance != null && (
                          <span className="text-[10px] font-bold text-[#5B4EFF] bg-[#5B4EFF]/8 px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5">{paper.relevance}%</span>
                        )}
                      </div>
                      {(paper.authors || paper.venue) && (
                        <p className="text-[11px] text-[#9B9994] mt-0.5">
                          {[paper.authors, paper.venue, paper.year].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {paper.abstract && (
                        <p className="text-[11px] text-[#6B6860] mt-1.5 line-clamp-2 leading-relaxed">{paper.abstract}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <button
                          onClick={() => cycleStatus(paper)}
                          className="text-[9px] font-semibold px-2 py-0.5 rounded-full border"
                          style={{ color: STATUS_COLORS[paper.status] ?? '#5B4EFF', borderColor: `${STATUS_COLORS[paper.status] ?? '#5B4EFF'}40`, backgroundColor: `${STATUS_COLORS[paper.status] ?? '#5B4EFF'}10` }}
                        >
                          {paper.status === 'saved' ? '📌 Saved' : paper.status === 'reading' ? '📖 Reading' : '✅ Done'}
                        </button>
                        {paper.tags.map(t => (
                          <span key={t} className="text-[9px] px-1.5 py-0.5 bg-[#F3F1ED] text-[#6B6860] rounded-full">{t}</span>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      {paper.url && (
                        <a href={paper.url} target="_blank" rel="noopener noreferrer" title="Open paper">
                          <ExternalLink size={14} className="text-[#5B4EFF] hover:text-[#4840D4]" />
                        </a>
                      )}
                      <button onClick={() => handleDelete(paper.id)} title="Remove">
                        <Trash2 size={14} className="text-[#D4D0C8] hover:text-[#EF4444]" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Lab opportunities */}
        <div className="w-64 flex-shrink-0 border-l border-[#E8E5DF] bg-[#F3F1ED] px-4 py-5 overflow-y-auto">
          <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-3">Open Lab Positions</p>
          <div className="flex flex-col gap-3">
            {LAB_OPPS.map(opp => (
              <div key={opp.lab} className="bg-white border border-[#E8E5DF] rounded-xl p-3">
                <div className="flex justify-between">
                  <p className="text-[11px] font-bold text-[#1A1917] leading-snug">{opp.lab}</p>
                  <span className="text-[10px] font-bold text-[#22C55E] flex-shrink-0 ml-1">{opp.match}%</span>
                </div>
                <p className="text-[9px] text-[#9B9994] mt-0.5">{opp.pi} · {opp.university}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[9px] text-[#F59E0B] font-medium">Due {opp.deadline}</span>
                  <button className="text-[9px] font-semibold text-white bg-[#5B4EFF] px-2 py-1 rounded-lg">Apply</button>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mt-5 mb-3">How to add papers</p>
          <div className="bg-white border border-[#E8E5DF] rounded-xl p-3">
            <p className="text-[10px] text-[#6B6860] leading-relaxed">
              Ask the <strong>Research Agent</strong>: <br />
              <em>&ldquo;Save this paper: Attention Is All You Need&rdquo;</em><br /><br />
              Or click <strong>+ Add Paper</strong> and paste the title, authors, and URL.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
