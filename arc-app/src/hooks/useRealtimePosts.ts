/**
 * useRealtimePosts — subscribes to Supabase Realtime postgres_changes
 * on the `campus_posts` table and keeps a post list in sync.
 *
 * Usage:
 *   const { posts, loading } = useRealtimePosts(initialPosts);
 */
'use client';
import { useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';

export interface CampusPost {
  id: string;
  author_name?: string;
  authorName?: string;
  author_role?: string;
  authorRole?: string;
  type: string;
  content: string;
  tags?: string[];
  likes?: number;
  comments?: number;
  created_at?: string;
  createdAt?: string;
  [key: string]: unknown;
}

interface UsePosts {
  posts: CampusPost[];
  loading: boolean;
}

export function useRealtimePosts(initial: CampusPost[] = []): UsePosts {
  const [posts, setPosts] = useState<CampusPost[]>(initial);
  const [loading, setLoading] = useState(false);
  const channelRef = useRef<ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null>(null);

  // Initial fetch
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const run = async () => {
      try {
        const { data, error } = await getSupabaseClient()
          .from('campus_posts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);
        if (!cancelled && !error && data && data.length > 0) {
          setPosts(data as CampusPost[]);
        }
      } catch {
        // fallback: keep initial posts
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => { cancelled = true; };
  }, []);

  // Realtime subscription
  useEffect(() => {
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel('campus_posts_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'campus_posts' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setPosts(prev => [payload.new as CampusPost, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setPosts(prev =>
              prev.map(p => p.id === (payload.new as CampusPost).id ? (payload.new as CampusPost) : p)
            );
          } else if (payload.eventType === 'DELETE') {
            setPosts(prev => prev.filter(p => p.id !== (payload.old as { id: string }).id));
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { posts, loading };
}
