'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Plus, ThumbsUp, MessageCircle, Share2, Briefcase, TrendingUp, BookOpen, X } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { SkeletonCard } from '@/components/ui/Skeleton';

type Post = {
  id: string;
  author: string;
  role: string;
  company: string;
  time: string;
  content: string;
  likes: number;
  comments: number;
  tag: 'insight' | 'opportunity' | 'advice' | 'ama';
  liked: boolean;
};

const TAG_META = {
  insight: { label: 'Insight', color: 'bg-[#EEF2FF] text-[#5B4EFF]' },
  opportunity: { label: 'Opportunity', color: 'bg-[#DCFCE7] text-[#22C55E]' },
  advice: { label: 'Advice', color: 'bg-[#FEF9C3] text-[#D97706]' },
  ama: { label: 'Ask Me Anything', color: 'bg-[#FEE2E2] text-[#EF4444]' },
};

const INITIAL_POSTS: Post[] = [
  { id: '1', author: 'Vikram Malhotra', role: 'SWE III', company: 'Google', time: '2h ago', content: 'Just cleared my 3-year mark at Google. If you\'re a 3rd year CSE student aiming for big tech, here\'s what I wish I knew earlier: the coding round is 30% preparation and 70% communication during the interview. Talk through your thought process constantly.', likes: 47, comments: 12, tag: 'advice', liked: false },
  { id: '2', author: 'Preethi Rajan', role: 'Product Manager', company: 'Razorpay', time: '5h ago', content: '🔔 OPPORTUNITY: We\'re hiring 2 summer interns for PM roles at Razorpay. Looking for students with interest in fintech + some side project experience. Drop me a message on ARC or email career@razorpay.com. Deadline: July 20.', likes: 124, comments: 34, tag: 'opportunity', liked: true },
  { id: '3', author: 'Ankit Verma', role: 'ML Engineer', company: 'Microsoft Research', time: '1d ago', content: 'One thing nobody talks about in ML interviews: they don\'t care if your model achieves 95% accuracy. They care about WHY you chose that loss function and what tradeoffs you made. Study your design decisions more than your results.', likes: 89, comments: 21, tag: 'insight', liked: false },
  { id: '4', author: 'Divya Narayan', role: 'Startup Founder', company: 'ClimateAI', time: '2d ago', content: 'Just launched ClimateAI after 1.5 years of building. AMA — happy to talk about startup life, fundraising, building in deep tech, and what institutional research actually looks like in the real world.', likes: 156, comments: 58, tag: 'ama', liked: false },
];

export default function AlumniCareerPage() {
  const { role, name } = useUser();
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [showCompose, setShowCompose] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [newTag, setNewTag] = useState<Post['tag']>('insight');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/campus-posts?source=alumni')
      .then(r => r.json())
      .then(res => {
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) setPosts(res.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleLike = (id: string) => {
    setPosts(prev => prev.map(p => p.id === id ? { ...p, liked: !p.liked, likes: p.liked ? p.likes - 1 : p.likes + 1 } : p));
  };

  const handlePost = () => {
    if (!newContent.trim()) return;
    const newPost: Post = {
      id: Date.now().toString(),
      author: name || 'You',
      role: 'Alumni',
      company: 'ARC',
      time: 'Just now',
      content: newContent.trim(),
      likes: 0, comments: 0,
      tag: newTag,
      liked: false,
    };
    setPosts(prev => [newPost, ...prev]);
    setNewContent('');
    setShowCompose(false);
  };

  const filtered = activeTag ? posts.filter(p => p.tag === activeTag) : posts;

  return (
    <AppLayout role={role}>
      <div className="max-w-2xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">Career Sharing</h1>
            <p className="text-sm text-[#9B9994] mt-1">Alumni insights, advice, and opportunities</p>
          </div>
          <button onClick={() => setShowCompose(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors">
            <Plus size={15} /> Post
          </button>
        </div>

        {/* Tag filters */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          <button onClick={() => setActiveTag(null)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex-shrink-0 transition-colors ${!activeTag ? 'bg-[#5B4EFF] text-white' : 'bg-[#F0EEE8] text-[#6B6860] hover:bg-[#E8E5DF]'}`}>
            All
          </button>
          {(Object.keys(TAG_META) as Post['tag'][]).map(t => (
            <button key={t} onClick={() => setActiveTag(activeTag === t ? null : t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex-shrink-0 transition-colors ${activeTag === t ? 'bg-[#5B4EFF] text-white' : 'bg-[#F0EEE8] text-[#6B6860] hover:bg-[#E8E5DF]'}`}>
              {TAG_META[t].label}
            </button>
          ))}
        </div>

        {/* Compose modal */}
        {showCompose && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-[#1A1917]">Share with Alumni Network</h3>
                <button onClick={() => setShowCompose(false)} className="text-[#9B9994] hover:text-[#1A1917]"><X size={16} /></button>
              </div>
              <div className="flex gap-2 mb-3">
                {(Object.keys(TAG_META) as Post['tag'][]).map(t => (
                  <button key={t} onClick={() => setNewTag(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${newTag === t ? 'bg-[#5B4EFF] text-white' : 'bg-[#F0EEE8] text-[#6B6860]'}`}>
                    {TAG_META[t].label}
                  </button>
                ))}
              </div>
              <textarea
                value={newContent}
                onChange={e => setNewContent(e.target.value)}
                placeholder="Share an insight, opportunity, or advice…"
                rows={5}
                className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 mb-4 outline-none focus:border-[#5B4EFF] resize-none"
              />
              <div className="flex gap-2">
                <button onClick={() => setShowCompose(false)} className="flex-1 py-2.5 rounded-xl border border-[#E8E5DF] text-sm font-semibold text-[#6B6860] hover:bg-[#F8F7F4]">Cancel</button>
                <button onClick={handlePost} className="flex-1 py-2.5 rounded-xl bg-[#5B4EFF] text-white text-sm font-semibold hover:bg-[#4840D4]">Post</button>
              </div>
            </div>
          </div>
        )}

        {/* Posts */}
        <div className="flex flex-col gap-4">
          {loading ? (
            [1,2,3].map(i => <SkeletonCard key={i} rows={3} />)
          ) : filtered.map(post => (
            <div key={post.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white font-bold text-sm">
                    {post.author.split(' ').map(w => w[0]).join('')}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-[#1A1917]">{post.author}</p>
                    <p className="text-xs text-[#9B9994]">{post.role} @ {post.company} · {post.time}</p>
                  </div>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${TAG_META[post.tag].color}`}>
                  {TAG_META[post.tag].label}
                </span>
              </div>
              <p className="text-sm text-[#1A1917] leading-relaxed mb-4">{post.content}</p>
              <div className="flex items-center gap-4 pt-3 border-t border-[#F0EEE8]">
                <button onClick={() => toggleLike(post.id)}
                  className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${post.liked ? 'text-[#5B4EFF]' : 'text-[#9B9994] hover:text-[#5B4EFF]'}`}>
                  <ThumbsUp size={13} fill={post.liked ? 'currentColor' : 'none'} /> {post.likes}
                </button>
                <button className="flex items-center gap-1.5 text-xs text-[#9B9994] hover:text-[#1A1917]">
                  <MessageCircle size={13} /> {post.comments}
                </button>
                <button className="flex items-center gap-1.5 text-xs text-[#9B9994] hover:text-[#1A1917] ml-auto">
                  <Share2 size={13} /> Share
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
