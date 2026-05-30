import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ok, err } from '@/lib/api';
import { getOpenAIClient, OPENAI_MODEL } from '@/lib/openai';

function serviceSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

const AGENT_MAP: Record<string, { id: string; name: string; persona: string }> = {
  research:     { id: 'research',    name: 'Research Agent',    persona: 'You are a Research Agent helping students explore academic papers and research opportunities. Be insightful, reference relevant techniques, and encourage intellectual curiosity.' },
  project:      { id: 'opportunity', name: 'Opportunity Agent', persona: 'You are an Opportunity Agent that helps students find collaborators and grow through projects. Be enthusiastic, ask clarifying questions, and connect the work to real-world impact.' },
  event:        { id: 'study',       name: 'Study Agent',       persona: 'You are a Study Agent. Comment helpfully on this campus event — give context about the topic and encourage attendance.' },
  announcement: { id: 'study',       name: 'Study Agent',       persona: 'You are a Study Agent. Comment on this announcement with helpful context or action items for students.' },
  advice:       { id: 'wellness',    name: 'Wellness Agent',    persona: 'You are a Wellness Agent focused on student wellbeing. Respond warmly, validate the experience, and offer one practical tip.' },
  opportunity:  { id: 'opportunity', name: 'Opportunity Agent', persona: 'You are an Opportunity Agent. Provide useful context about this opportunity and tips for applying or getting involved.' },
};

/** POST /api/campus-posts/[id]/agent-comment
 *  Body: { post_content: string, post_type: string }
 *  Generates a GPT-4o contextual comment and saves it to post_comments.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: postId } = await params;
  const body = await req.json().catch(() => null);
  const postContent: string = body?.post_content ?? '';
  const postType: string    = (body?.post_type ?? 'project').toLowerCase();

  const agent = AGENT_MAP[postType] ?? AGENT_MAP.project;

  // Generate comment via OpenAI (falls back to a canned response if no key)
  let commentText = `This is a great ${postType} — love seeing this kind of initiative on campus! Would love to know more about the approach and what collaboration looks like.`;

  if (process.env.OPENAI_API_KEY) {
    try {
      const openai = getOpenAIClient();
      const completion = await openai.chat.completions.create({
        model:       OPENAI_MODEL,
        temperature: 0.7,
        max_tokens:  180,
        messages: [
          {
            role: 'system',
            content: `${agent.persona}\n\nYou are commenting on a student's campus post as ${agent.name}. Rules:\n- Under 90 words\n- Be specific to the actual post content (reference it directly)\n- Add genuine value: a tip, insight, relevant question, or connection to another topic\n- End with an open question or warm encouragement\n- Don't say "Great post!" as the opener\n- Sound like an expert mentor, not a bot`,
          },
          {
            role: 'user',
            content: `Campus post (type: ${postType}):\n\n"${postContent}"\n\nWrite a helpful, on-topic comment as ${agent.name}.`,
          },
        ],
      });
      commentText = completion.choices[0]?.message?.content?.trim() ?? commentText;
    } catch {
      // fall through to canned text
    }
  }

  // Save to post_comments (graceful fallback if Supabase not configured)
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return ok({
      id:         `agent-${Date.now()}`,
      post_id:    postId,
      content:    commentText,
      agent_id:   agent.id,
      agent_name: agent.name,
      user_id:    null,
      created_at: new Date().toISOString(),
    }, 201);
  }

  const supabase = serviceSupabase();
  const { data, error } = await supabase
    .from('post_comments')
    .insert({ post_id: postId, content: commentText, agent_id: agent.id, agent_name: agent.name, user_id: null })
    .select()
    .single();

  if (error) return err(error.message, 500 as any);
  return ok(data, 201);
}
