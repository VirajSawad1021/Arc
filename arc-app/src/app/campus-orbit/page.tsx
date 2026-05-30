'use client';
import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, BookOpen, Calendar, Megaphone, Lightbulb, Bookmark, ThumbsUp, MessageCircle, Star, Plus, Bot, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Dialog from '@/components/ui/Dialog';
import { useRealtimePosts } from '@/hooks/useRealtimePosts';
import { getSupabaseClient } from '@/lib/supabase';

interface PostComment {
  id: string;
  post_id: string;
  content: string;
  agent_id: string | null;
  agent_name: string | null;
  user_id: string | null;
  created_at: string;
}

const PARTICIPANT_TYPES = ['All', 'Students', 'Faculty', 'Labs', 'Clubs', 'Alumni'];
const CONTENT_TYPES = ['All', 'Projects', 'Research', 'Events', 'Announcements', 'Advice'];

const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  project: { icon: Lightbulb, color: '#6366F1', bg: '#EEF2FF' },
  research: { icon: BookOpen, color: '#0EA5E9', bg: '#E0F2FE' },
  event: { icon: Calendar, color: '#F59E0B', bg: '#FEF3C7' },
  announcement: { icon: Megaphone, color: '#EF4444', bg: '#FEE2E2' },
  advice: { icon: Star, color: '#8B5CF6', bg: '#F3E8FF' },
};

const SUGGESTED_PEOPLE = [
  { name: 'Dr. Ananya Krishnan', role: 'ML Research Lab · Faculty', match: 94, emoji: '👩‍🔬' },
  { name: 'Rohan Mehta', role: 'CS + Finance · Senior', match: 91, emoji: '🧑‍💻' },
  { name: 'Shreya Patel', role: 'HCI Research · PhD', match: 88, emoji: '👩‍🎓' },
];

const OPEN_POSITIONS = [
  { lab: 'NLP Systems Lab', role: 'Undergraduate Researcher', skills: ['Python', 'Transformers'], match: 93 },
  { lab: 'Human-Computer Interaction', role: 'UX Research Intern', skills: ['User Testing', 'Figma'], match: 87 },
];

const UPCOMING_EVENTS = [
  { title: 'Tech Entrepreneurship Summit', org: 'E-Cell', date: 'Dec 12', attendees: 240 },
  { title: 'Research Paper Writing Workshop', org: 'ACM SIGKDD', date: 'Dec 15', attendees: 45 },
  { title: 'Hackathon: Build for Bharat', org: 'IEEE', date: 'Dec 20–22', attendees: 180 },
];

export default function CampusOrbitPage() {
  const [selectedParticipant, setSelectedParticipant] = useState('All');
  const [selectedContent, setSelectedContent] = useState('All');
  const [search, setSearch] = useState('');
  const [savedPosts, setSavedPosts] = useState<Set<string>>(new Set());
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostType, setNewPostType] = useState('project');
  const [newPostTags, setNewPostTags] = useState('');

  // Comments state: { [postId]: PostComment[] }
  const [comments, setComments] = useState<Record<string, PostComment[]>>({});
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [commentsLoading, setCommentsLoading] = useState<Record<string, boolean>>({});
  const [agentCommenting, setAgentCommenting] = useState<Record<string, boolean>>({});
  const [userComment, setUserComment] = useState<Record<string, string>>({});

  // Realtime-synced posts — start empty, Supabase fills them
  const { posts, loading } = useRealtimePosts([]);

  // Create post — includes the authenticated user ID
  async function handleCreatePost() {
    if (!newPostContent.trim()) return;
    const { getSupabaseClient: sbClient } = await import('@/lib/supabase');
    const sb = sbClient();
    const { data: { user } } = await sb.auth.getUser();
    const userName = user?.user_metadata?.name ?? user?.email?.split('@')[0] ?? 'Student';
    setNewPostContent('');
    setNewPostType('project');
    setNewPostTags('');
    setCreatePostOpen(false);
    try {
      await fetch('/api/campus-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type:       newPostType,
          content:    newPostContent.trim(),
          tags:       newPostTags.split(',').map((t: string) => t.trim()).filter(Boolean),
          authorName: userName,
          authorRole: 'Student',
          user_id:    user?.id ?? null,
        }),
      });
    } catch {}
  }
  const openComments = useCallback(async (postId: string, postContent: string, postType: string) => {
    if (expandedPost === postId) { setExpandedPost(null); return; }
    setExpandedPost(postId);
    if (comments[postId]) return; // already loaded
    setCommentsLoading(prev => ({ ...prev, [postId]: true }));
    let loaded: PostComment[] = [];
    try {
      const res = await fetch(`/api/campus-posts/${postId}/comments`);
      const json = await res.json();
      loaded = json.data ?? [];
      setComments(prev => ({ ...prev, [postId]: loaded }));
    } catch {}
    setCommentsLoading(prev => ({ ...prev, [postId]: false }));

    // Auto-trigger agent comment when post is opened with no comments yet
    if (loaded.length === 0) {
      handleAgentComment(postId, postContent, postType);
    }

    // Realtime subscription for live new comments
    const supabase = getSupabaseClient();
    supabase
      .channel(`post-comments-${postId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'post_comments', filter: `post_id=eq.${postId}` },
        (payload) => {
          const c = payload.new as PostComment;
          setComments(prev => ({ ...prev, [postId]: [...(prev[postId] ?? []), c] }));
        }
      ).subscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedPost, comments]);

  // Ask an agent to comment on a post
  async function handleAgentComment(postId: string, postContent: string, postType: string) {
    setAgentCommenting(prev => ({ ...prev, [postId]: true }));
    try {
      const res = await fetch(`/api/campus-posts/${postId}/agent-comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_content: postContent, post_type: postType }),
      });
      const json = await res.json();
      // If Realtime is not configured, manually append the comment
      if (json?.data) {
        setComments(prev => ({
          ...prev,
          [postId]: [...(prev[postId] ?? []), json.data],
        }));
      }
    } catch {}
    setAgentCommenting(prev => ({ ...prev, [postId]: false }));
  }

  // Post a user comment
  async function handleUserComment(postId: string, postContent: string, postType: string) {
    const text = (userComment[postId] ?? '').trim();
    if (!text) return;
    setUserComment(prev => ({ ...prev, [postId]: '' }));
    try {
      const res = await fetch(`/api/campus-posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
      });
      const json = await res.json();
      if (json?.data) {
        setComments(prev => ({ ...prev, [postId]: [...(prev[postId] ?? []), json.data] }));
      }
      // Agent auto-replies to user comments
      setTimeout(() => handleAgentComment(postId, `[Original post]: ${postContent}\n\n[User comment]: ${text}`, postType), 600);
    } catch {}
  }

  const filtered = posts.filter(post => {
    const typeMatch = selectedContent === 'All' || post.type.toLowerCase() === selectedContent.toLowerCase().replace('s', '');
    const authorName = post.authorName ?? post.author_name ?? '';
    const searchMatch = !search || authorName.toLowerCase().includes(search.toLowerCase()) || post.content.toLowerCase().includes(search.toLowerCase());
    return typeMatch && searchMatch;
  });

  return (
    <AppLayout>
      <div className="flex h-full overflow-hidden">
        {/* Left filter panel */}
        <div className="w-56 flex-shrink-0 border-r border-[#E8E5DF] bg-[#F3F1ED] flex flex-col px-3 py-4 gap-5">
          <div>
            <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Participating</p>
            <div className="flex flex-col gap-1">
              {PARTICIPANT_TYPES.map(t => (
                <button
                  key={t}
                  onClick={() => setSelectedParticipant(t)}
                  className={`text-left text-xs px-3 py-1.5 rounded-lg transition-colors ${selectedParticipant === t ? 'bg-white font-semibold text-[#5B4EFF] shadow-sm' : 'text-[#6B6860] hover:bg-white/50'}`}
                >{t}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-2">Content Type</p>
            <div className="flex flex-col gap-1">
              {CONTENT_TYPES.map(t => (
                <button
                  key={t}
                  onClick={() => setSelectedContent(t)}
                  className={`text-left text-xs px-3 py-1.5 rounded-lg transition-colors ${selectedContent === t ? 'bg-white font-semibold text-[#5B4EFF] shadow-sm' : 'text-[#6B6860] hover:bg-white/50'}`}
                >{t}</button>
              ))}
            </div>
          </div>
          <div className="mt-auto p-3 rounded-xl bg-gradient-to-br from-[#5B4EFF]/10 to-[#A855F7]/10 border border-[#5B4EFF]/20">
            <p className="text-[10px] font-semibold text-[#5B4EFF] mb-1">🤖 Opportunity Agent</p>
            <p className="text-[10px] text-[#6B6860] leading-snug">Scanning campus orbit for projects matching your profile...</p>
          </div>
        </div>

        {/* Center: Feed */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {/* Search */}
          <div className="flex items-center gap-3 mb-5">
            <div className="flex-1 flex items-center gap-2 bg-white border border-[#E8E5DF] rounded-xl px-3 py-2 focus-within:border-[#5B4EFF]/50">
              <Search size={14} className="text-[#9B9994]" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search campus orbit..." className="flex-1 text-sm bg-transparent outline-none text-[#1A1917] placeholder-[#9B9994]" />
            </div>
            <button className="flex items-center gap-1.5 text-xs border border-[#E8E5DF] rounded-xl px-3 py-2 text-[#6B6860] hover:bg-[#F3F1ED] bg-white">
              <Filter size={12} /> Filter
            </button>
            <button onClick={() => setCreatePostOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors whitespace-nowrap">
              <Plus size={12} /> Post to Orbit
            </button>
          </div>

          {/* Posts */}
          <div className="flex flex-col gap-4">
            {filtered.map(post => {
              const cfg = TYPE_CONFIG[post.type] || TYPE_CONFIG.advice;
              const Icon = cfg.icon;
              return (
                <div key={post.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 hover:shadow-sm transition-shadow">
                  <div className="flex items-start gap-3">
                    {/* Author avatar */}
                    <div className="w-9 h-9 rounded-xl bg-[#F3F1ED] flex items-center justify-center text-base flex-shrink-0">
                      {(post.authorName ?? post.author_name ?? '?').charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#1A1917]">{post.authorName ?? post.author_name}</p>
                          <p className="text-[10px] text-[#9B9994]">{(post as any).authorRole ?? (post as any).author_role}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ color: cfg.color, backgroundColor: cfg.bg }}>
                            <Icon size={9} /> {post.type}
                          </span>
                          <button onClick={() => setSavedPosts(s => { const n = new Set(s); n.has(post.id) ? n.delete(post.id) : n.add(post.id); return n; })}>
                            <Bookmark size={13} className={savedPosts.has(post.id) ? 'fill-[#5B4EFF] text-[#5B4EFF]' : 'text-[#D4D0C8]'} />
                          </button>
                        </div>
                      </div>


                      <p className="text-[13px] text-[#4A4845] leading-relaxed">{post.content}</p>

                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {(post.tags as string[]).map(tag => (
                            <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-[#F3F1ED] text-[#6B6860]">{tag}</span>
                          ))}
                        </div>
                      )}



                      {/* Post actions */}
                      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-[#F3F1ED]">
                        <button className="flex items-center gap-1 text-[11px] text-[#9B9994] hover:text-[#5B4EFF] transition-colors">
                          <ThumbsUp size={11} /> Like
                        </button>
                        <button
                          onClick={() => openComments(post.id, post.content, post.type)}
                          className="flex items-center gap-1 text-[11px] text-[#9B9994] hover:text-[#5B4EFF] transition-colors"
                        >
                          <MessageCircle size={11} />
                          {comments[post.id]?.length ? `${comments[post.id].length} comments` : 'Comment'}
                          {expandedPost === post.id ? <ChevronUp size={9} /> : <ChevronDown size={9} />}
                        </button>
                        <button
                          onClick={() => handleAgentComment(post.id, post.content, post.type)}
                          disabled={agentCommenting[post.id]}
                          className="flex items-center gap-1 text-[11px] font-medium text-[#5B4EFF] bg-[#5B4EFF]/8 px-2 py-0.5 rounded-lg hover:bg-[#5B4EFF]/15 transition-colors disabled:opacity-50 ml-auto"
                        >
                          {agentCommenting[post.id] ? <Loader2 size={9} className="animate-spin" /> : <Bot size={9} />}
                          Ask Agent
                        </button>
                        <span className="text-[10px] text-[#D4D0C8]">{(post as any).timestamp ?? post.created_at}</span>
                      </div>

                      {/* Comments panel */}
                      {expandedPost === post.id && (
                        <div className="mt-3 pt-3 border-t border-[#F3F1ED] flex flex-col gap-2">
                          {commentsLoading[post.id] ? (
                            <div className="flex items-center gap-2 text-[11px] text-[#9B9994]"><Loader2 size={10} className="animate-spin" /> Loading comments...</div>
                          ) : (comments[post.id] ?? []).length === 0 ? (
                            <p className="text-[11px] text-[#9B9994] italic">No comments yet. Be the first!</p>
                          ) : (
                            (comments[post.id] ?? []).map(c => (
                              <div key={c.id} className={`flex gap-2 p-2 rounded-xl ${c.agent_id ? 'bg-[#5B4EFF]/5 border border-[#5B4EFF]/15' : 'bg-[#F9F8F6]'}`}>
                                <div className="w-6 h-6 rounded-lg flex items-center justify-center text-xs flex-shrink-0 bg-[#F3F1ED]">
                                  {c.agent_id ? '🤖' : '👤'}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[10px] font-semibold text-[#5B4EFF]">
                                    {c.agent_name ?? 'Student'}
                                  </p>
                                  <p className="text-[11px] text-[#4A4845] leading-snug mt-0.5">{c.content}</p>
                                </div>
                              </div>
                            ))
                          )}
                          {/* User reply input */}
                          <div className="flex gap-2 mt-1">
                            <input
                              value={userComment[post.id] ?? ''}
                              onChange={e => setUserComment(prev => ({ ...prev, [post.id]: e.target.value }))}
                              onKeyDown={e => e.key === 'Enter' && handleUserComment(post.id, post.content, post.type)}
                              placeholder="Write a comment..."
                              className="flex-1 text-[11px] bg-[#F9F8F6] border border-[#E8E5DF] rounded-lg px-2.5 py-1.5 outline-none focus:border-[#5B4EFF]/40 placeholder-[#9B9994]"
                            />
                            <button
                              onClick={() => handleUserComment(post.id, post.content, post.type)}
                              className="text-[10px] font-semibold px-3 py-1.5 bg-[#5B4EFF] text-white rounded-lg hover:bg-[#4840D4] shrink-0"
                            >Post</button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="w-64 flex-shrink-0 border-l border-[#E8E5DF] bg-[#F3F1ED] overflow-y-auto px-4 py-4 flex flex-col gap-5">
          {/* Suggested connections */}
          <div>
            <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-3">Connect with</p>
            <div className="flex flex-col gap-2">
              {SUGGESTED_PEOPLE.map(person => (
                <div key={person.name} className="flex items-center gap-2.5 bg-white rounded-xl p-2.5 border border-[#E8E5DF]">
                  <div className="w-8 h-8 rounded-xl bg-[#F3F1ED] flex items-center justify-center text-sm flex-shrink-0">{person.emoji}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-semibold text-[#1A1917] truncate">{person.name}</p>
                    <p className="text-[9px] text-[#9B9994] truncate">{person.role}</p>
                  </div>
                  <span className="text-[9px] font-bold text-[#22C55E] flex-shrink-0">{person.match}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Open research positions */}
          <div>
            <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-3">Open Research Positions</p>
            <div className="flex flex-col gap-2">
              {OPEN_POSITIONS.map(pos => (
                <div key={pos.role} className="bg-white rounded-xl p-3 border border-[#E8E5DF]">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-[10px] font-semibold text-[#1A1917]">{pos.role}</p>
                      <p className="text-[9px] text-[#9B9994] mt-0.5">{pos.lab}</p>
                    </div>
                    <span className="text-[9px] font-bold text-[#22C55E]">{pos.match}%</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {pos.skills.map(s => (
                      <span key={s} className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#F3F1ED] text-[#6B6860]">{s}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming events */}
          <div>
            <p className="text-[10px] font-semibold text-[#9B9994] uppercase tracking-wider mb-3">Upcoming Events</p>
            <div className="flex flex-col gap-2">
              {UPCOMING_EVENTS.map(ev => (
                <div key={ev.title} className="bg-white rounded-xl p-3 border border-[#E8E5DF]">
                  <p className="text-[10px] font-semibold text-[#1A1917] leading-snug">{ev.title}</p>
                  <p className="text-[9px] text-[#9B9994] mt-0.5">{ev.org}</p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[9px] text-[#5B4EFF] font-medium">{ev.date}</span>
                    <span className="text-[9px] text-[#9B9994]">{ev.attendees} attending</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Create Post Dialog */}
      <Dialog open={createPostOpen} onOpenChange={setCreatePostOpen} title="Post to Campus Orbit">
        <div className="flex flex-col gap-4">
          {/* Post type pills */}
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-2">Post Type</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TYPE_CONFIG).map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <button
                    key={key}
                    onClick={() => setNewPostType(key)}
                    className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      newPostType === key
                        ? 'border-[#5B4EFF] text-[#5B4EFF] bg-[#EEF2FF] font-semibold'
                        : 'border-[#E8E5DF] text-[#6B6860] hover:border-[#5B4EFF]/50'
                    }`}
                  >
                    <Icon size={11} /> {key.charAt(0).toUpperCase() + key.slice(1)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content */}
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">What do you want to share?</p>
            <textarea
              autoFocus
              value={newPostContent}
              onChange={e => setNewPostContent(e.target.value)}
              placeholder="Share a project, research finding, opportunity, or advice with the campus orbit..."
              rows={4}
              className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 resize-none placeholder-[#9B9994]"
            />
            <p className="text-[10px] text-[#9B9994] mt-1">{newPostContent.length} / 500 characters</p>
          </div>

          {/* Tags */}
          <div>
            <p className="text-xs font-semibold text-[#4A4845] mb-1.5">Tags <span className="font-normal text-[#9B9994]">(comma-separated)</span></p>
            <input
              value={newPostTags}
              onChange={e => setNewPostTags(e.target.value)}
              placeholder="e.g. machine-learning, open-source, internship"
              className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994]"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end pt-1">
            <button onClick={() => setCreatePostOpen(false)} className="text-sm px-4 py-2 rounded-xl border border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]">
              Cancel
            </button>
            <button
              onClick={handleCreatePost}
              disabled={!newPostContent.trim() || newPostContent.length > 500}
              className="text-sm font-semibold px-4 py-2 rounded-xl bg-[#5B4EFF] text-white hover:bg-[#4840D4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Publish to Orbit
            </button>
          </div>
        </div>
      </Dialog>
    </AppLayout>
  );
}
