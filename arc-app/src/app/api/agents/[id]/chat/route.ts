import { NextRequest } from 'next/server';
import { agentStore, chatStore, taskStore, flashcardStore, opportunityStore, analyticsStore } from '@/lib/store';
import { ok, err } from '@/lib/api';
import { getOpenAIClient, buildSystemPrompt, StudentContext, OPENAI_MODEL } from '@/lib/openai';
import { webSearch, formatResultsForLLM } from '@/lib/serper';
import { createNotionPage, searchNotionPages, isNotionConfigured } from '@/lib/notion';
import { sendGmailMessage, isGmailConfigured } from '@/lib/gmail';
import { sendWhatsApp, isTwilioConfigured } from '@/lib/twilio';
import { scrapeUrl, isFirecrawlConfigured } from '@/lib/firecrawl';
import { createCalendarEvent, isCalendarConfigured } from '@/lib/gcalendar';
import { createGoogleDoc, isDocsConfigured } from '@/lib/gdocs';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';
import { getResolvedUser } from '@/lib/supabaseAdmin';
import type OpenAI from 'openai';

// ---------------------------------------------------------------------------
// Fallback mock responses (used when OPENAI_API_KEY is not set)
// ---------------------------------------------------------------------------
const AGENT_RESPONSES: Record<string, string[]> = {
  flow: [
    "I've reviewed your tasks for today. You have 3 high-priority items. Would you like me to schedule Pomodoro blocks for them?",
    "Based on your schedule, I recommend tackling the Organic Chemistry reading before 2 PM — your focus scores historically peak in the morning.",
    "You're 40% through your weekly study target. Want me to add 2 more sessions to close the gap?",
    "I noticed you skipped the Linear Algebra session yesterday. I've rescheduled it for tomorrow at 10 AM.",
  ],
  study: [
    "Your Organic Chemistry readiness is at 62%. I've identified 4 weak topics and added targeted sessions this week.",
    "Spaced repetition data shows you retain flashcard content best 3 days after initial review.",
    "You've completed 7 of 11 scheduled sessions this week — excellent consistency!",
    "I've generated 12 mock questions on Aromatic Compounds using PYQs and LLM synthesis. Ready to start?",
  ],
  research: [
    "I found 3 new papers on transformer fine-tuning published this week that match your fingerprint profile.",
    "The NLP Systems Lab at IIT Bombay has a 93% match with your skills. Application deadline is March 1st.",
    "Your citation score would improve if you cite 'Attention Is All You Need' in your current draft.",
  ],
  skill: [
    "Your PyTorch proficiency has improved 12 points this month based on your project work.",
    "I recommend deepening your knowledge of CUDA optimization — it's a gap I've identified relative to your ML career path.",
  ],
  opportunity: [
    "Google Summer of Code 2026 applications are now open. You have a 91% match. Deadline: April 4.",
    "A new research internship at Microsoft Research India was posted 4 hours ago — 89% match with your profile.",
  ],
  campus: [
    "The AI in Healthcare symposium has 14 attendees from your network. Want me to help you prep questions?",
    "3 students from your CGPA range have posted project collaboration requests this week.",
  ],
  match: [
    "I've identified 5 new opportunities with >85% match this week. Two are application-ready tomorrow.",
    "Your hackathon win last semester has significantly improved your match scores for competitive programs.",
  ],
  wellness: [
    "You've had 3 consecutive high-focus days! Today's cognitive load is projected to be moderate.",
    "Sleep data suggests you're averaging 6.2 hours this week. Your focus scores drop after 3 consecutive short-sleep nights.",
  ],
};

function getMockResponse(agentId: string, userMessage: string): string {
  const responses = AGENT_RESPONSES[agentId] ?? [
    "I'm analyzing your request. How can I help you further?",
  ];
  const idx = (userMessage.length + Math.floor(Date.now() / 10000)) % responses.length;
  return responses[idx];
}

// ---------------------------------------------------------------------------
// OpenAI function-calling tools
// ---------------------------------------------------------------------------
const AGENT_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'save_to_notion',
      description: 'Create a new Notion page with written notes, a summary, or study content. Use ONLY when the user explicitly asks to save a note, summary, or syllabus to Notion. Do NOT use for flashcards, Google Calendar events, task reading, or planner operations — use the specific tools for those instead.',
      parameters: {
        type: 'object',
        properties: {
          title:   { type: 'string', description: 'The page title' },
          content: { type: 'string', description: 'Full page content in plain text' },
          emoji:   { type: 'string', description: 'A single emoji icon for the page (optional)' },
        },
        required: ['title', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_email',
      description: 'Send a real email via Gmail. Use this when the user asks to send, write, or draft and send an email.',
      parameters: {
        type: 'object',
        properties: {
          to:      { type: 'string', description: 'Recipient email address' },
          subject: { type: 'string', description: 'Email subject line' },
          body:    { type: 'string', description: 'Full email body' },
        },
        required: ['to', 'subject', 'body'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_whatsapp',
      description: 'Send a WhatsApp message. Use this when the user explicitly asks to send a WhatsApp or text notification.',
      parameters: {
        type: 'object',
        properties: {
          message: { type: 'string', description: 'The message text to send' },
        },
        required: ['message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the web for current information, news, research papers, tutorials, or any topic the user asks about. Use this whenever the user asks about something that may benefit from up-to-date information.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The search query to look up' },
          limit: { type: 'number', description: 'Number of results to return (default 5, max 10)' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'scrape_url',
      description: 'Fetch and summarise the content of a web page URL. Use this when the user shares a link and wants to know what the page says.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'The URL to scrape' },
        },
        required: ['url'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_calendar_event',
      description: 'Create a Google Calendar event, optionally with a Google Meet link. Use this when the user asks to schedule, add, create, or WRITE a meeting, session, block, or event to Google Calendar. Also use this for any request mentioning "calendar", "add to calendar", "write to calendar", or "schedule a meeting".',
      parameters: {
        type: 'object',
        properties: {
          title:            { type: 'string',  description: 'Event title' },
          date:             { type: 'string',  description: 'Date in YYYY-MM-DD format' },
          time:             { type: 'string',  description: 'Start time in HH:MM (24h) format' },
          duration_minutes: { type: 'number',  description: 'Duration in minutes (default 60)' },
          description:      { type: 'string',  description: 'Optional event description' },
          add_meet_link:    { type: 'boolean', description: 'If true, add a Google Meet link' },
        },
        required: ['title', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_google_meet',
      description: 'Create a Google Meet meeting (a calendar event with a Meet link). Use this when the user explicitly asks to create a meeting link or a video call.',
      parameters: {
        type: 'object',
        properties: {
          title:            { type: 'string', description: 'Meeting title' },
          date:             { type: 'string', description: 'Date in YYYY-MM-DD format' },
          time:             { type: 'string', description: 'Start time in HH:MM (24h) format' },
          duration_minutes: { type: 'number', description: 'Duration in minutes (default 60)' },
        },
        required: ['title', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_notion',
      description: 'Search existing Notion pages and notes. Use this when the user asks to find, look up, or retrieve notes, pages, or documents they previously saved.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query to find matching Notion pages' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_google_doc',
      description: 'Create a new Google Doc with the given title and content. Use this when the user asks to create, write, or draft a document, report, or essay in Google Docs.',
      parameters: {
        type: 'object',
        properties: {
          title:   { type: 'string', description: 'Document title' },
          content: { type: 'string', description: 'Full document content in plain text' },
        },
        required: ['title', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_planner_tasks',
      description: 'Read the student\'s tasks from the Daily Planner. Use this when the user asks what they have to do today, on a specific date, this week, or asks about their schedule. ALSO use this when the user says "read planner_tasks", "list tasks", "show tasks", "list all tasks", or "show planner". Always call this before answering schedule questions.',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Filter by date in YYYY-MM-DD format. Leave empty to return all tasks.' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_planner_task',
      description: 'Add a new task block to the Daily Planner (without creating a Google Calendar event). Use this for study blocks, reminders, or any task the user wants added to their planner.',
      parameters: {
        type: 'object',
        properties: {
          title:            { type: 'string', description: 'Task title' },
          date:             { type: 'string', description: 'Date in YYYY-MM-DD format' },
          time:             { type: 'string', description: 'Start time in HH:MM format' },
          duration_minutes: { type: 'number', description: 'Duration in minutes (default 60)' },
          subject:          { type: 'string', description: 'Subject tag e.g. #physics, #math, #cs' },
          description:      { type: 'string', description: 'Optional description' },
          priority:         { type: 'string', enum: ['urgent-important','important','urgent','neither'], description: 'Eisenhower priority (default: important)' },
        },
        required: ['title', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'complete_planner_task',
      description: 'Mark a task in the Daily Planner as completed. Use this when the user says they finished, completed, or did a task.',
      parameters: {
        type: 'object',
        properties: {
          task_id: { type: 'string', description: 'The ID of the task to mark complete' },
        },
        required: ['task_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_eisenhower_matrix',
      description: 'Get the student\'s tasks organised into the Eisenhower Matrix (urgent-important, important, urgent, neither). Use this when the user asks about priorities, what to focus on, or the Eisenhower matrix.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_task_priority',
      description: 'Move a task to a different Eisenhower quadrant (change its priority). Use this when the user wants to re-prioritise a task.',
      parameters: {
        type: 'object',
        properties: {
          task_id:  { type: 'string', description: 'The ID of the task to update' },
          priority: { type: 'string', enum: ['urgent-important','important','urgent','neither'], description: 'The new Eisenhower quadrant' },
        },
        required: ['task_id', 'priority'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_flashcard_decks',
      description: 'List all flashcard decks and their card counts. Use this when the user asks about their flashcards, decks, or what to review.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_study_analytics',
      description: 'Get the student\'s study analytics: weekly study stats, study sessions, goal progress, and upcoming deadlines. Use this when the user asks about their study stats, progress, analytics, weekly summary, deadlines, or goals.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_wellness_data',
      description: 'Get the student\'s wellness and cognitive load data: burnout risk, cognitive dimensions (focus, memory, creativity, etc.), and wellness state. Use this when the user asks about their wellness, burnout, stress, cognitive load, or mental state.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_flashcards',
      description: 'Create a new flashcard deck with question-answer cards. Use this when the user asks to generate, make, or create flashcards on a topic.',
      parameters: {
        type: 'object',
        properties: {
          deck_name: { type: 'string', description: 'Name of the flashcard deck (usually the topic)' },
          subject:   { type: 'string', description: 'Subject area e.g. Physics, Chemistry, Math' },
          cards: {
            type: 'array',
            description: 'Array of question-answer pairs',
            items: {
              type: 'object',
              properties: {
                front: { type: 'string', description: 'The question or prompt' },
                back:  { type: 'string', description: 'The answer or explanation' },
              },
              required: ['front', 'back'],
            },
          },
        },
        required: ['deck_name', 'cards'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'save_research_paper',
      description: 'Save a research paper to the student\'s Research Hub library. Use this when the user asks to save, add, or bookmark a paper they found.',
      parameters: {
        type: 'object',
        properties: {
          title:   { type: 'string', description: 'Full title of the paper' },
          authors: { type: 'string', description: 'Author names, e.g. "Vaswani et al."' },
          venue:   { type: 'string', description: 'Conference or journal and year, e.g. "NeurIPS 2017"' },
          year:    { type: 'number', description: 'Publication year' },
          url:     { type: 'string', description: 'Link to the paper (arxiv, DOI, etc.)' },
          abstract:{ type: 'string', description: 'Short abstract or summary' },
          tags:    { type: 'array', items: { type: 'string' }, description: 'Topic tags, e.g. ["transformers", "nlp"]' },
        },
        required: ['title'],
      },
    },
  },
];

type ToolResult = { success: boolean; data?: unknown; error?: string };

async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  agentId: string = 'flow',
  resolvedUserId?: string,
): Promise<ToolResult> {
  try {
    // ── Existing tools ──────────────────────────────────────────────────────
    if (name === 'save_to_notion') {
      if (!isNotionConfigured()) return { success: false, error: 'Notion is not configured on this server.' };
      const page = await createNotionPage(
        args.title as string,
        args.content as string,
        args.emoji as string | undefined,
      );
      return { success: true, data: page };
    }
    if (name === 'send_email') {
      if (!isGmailConfigured()) return { success: false, error: 'Gmail is not configured on this server.' };
      const msgId = await sendGmailMessage({
        to:      args.to      as string,
        subject: args.subject as string,
        body:    args.body    as string,
      });
      return { success: true, data: { id: msgId, to: args.to, subject: args.subject } };
    }
    if (name === 'send_whatsapp') {
      if (!isTwilioConfigured()) return { success: false, error: 'WhatsApp (Twilio) is not configured on this server.' };
      const result = await sendWhatsApp(args.message as string);
      return { success: true, data: result };
    }

    // ── New tools ───────────────────────────────────────────────────────────
    if (name === 'web_search') {
      if (!process.env.SERPER_API_KEY) return { success: false, error: 'Serper API key not configured.' };
      const results = await webSearch(args.query as string, Math.min(Number(args.limit ?? 5), 10));
      return { success: true, data: { summary: formatResultsForLLM(results), results } };
    }
    if (name === 'scrape_url') {
      if (!isFirecrawlConfigured()) return { success: false, error: 'Firecrawl is not configured on this server.' };
      const scraped = await scrapeUrl(args.url as string);
      return { success: true, data: scraped };
    }
    if (name === 'create_calendar_event' || name === 'create_google_meet') {
      if (!isCalendarConfigured()) return { success: false, error: 'Google Calendar scope not found. Run scripts/google-reauth.mjs to authorize.' };
      const durationMin = Number(args.duration_minutes ?? 60);
      const startIso = `${args.date}T${(args.time as string).padStart(5, '0')}:00`;
      // Build endIso in LOCAL time so both dateTime values share the same timezone context
      const endDate = new Date(new Date(startIso).getTime() + durationMin * 60_000);
      const lpad = (n: number) => String(n).padStart(2, '0');
      const endIso = `${endDate.getFullYear()}-${lpad(endDate.getMonth()+1)}-${lpad(endDate.getDate())}T${lpad(endDate.getHours())}:${lpad(endDate.getMinutes())}:${lpad(endDate.getSeconds())}`;
      const event = await createCalendarEvent({
        title:       args.title as string,
        startIso,
        endIso,
        description: args.description as string | undefined,
        addMeetLink: name === 'create_google_meet' ? true : !!(args.add_meet_link),
      });
      return { success: true, data: event };
    }
    if (name === 'search_notion') {
      if (!isNotionConfigured()) return { success: false, error: 'Notion is not configured on this server.' };
      const pages = await searchNotionPages(args.query as string);
      return { success: true, data: { pages } };
    }
    if (name === 'create_google_doc') {
      if (!isDocsConfigured()) return { success: false, error: 'Google Docs scope not found. Run scripts/google-reauth.mjs to authorize.' };
      const doc = await createGoogleDoc(args.title as string, args.content as string);
      return { success: true, data: doc };
    }

    // ── Planner tools ───────────────────────────────────────────────────────
    if (name === 'get_planner_tasks') {
      const date = args.date as string | undefined;
      let allTasks = taskStore.getAll();
      if (date) allTasks = allTasks.filter(t => t.date === date);
      const tasks = allTasks.map(t => ({
        id: t.id, title: t.title, date: t.date, time: t.time,
        duration_minutes: t.duration, subject: t.subject ?? null,
        completed: t.completed, priority: t.priority ?? null,
        agent: t.agent, isRestBlock: t.isRestBlock ?? false,
      }));
      return { success: true, data: { tasks, count: tasks.length, filtered_date: date ?? 'all' } };
    }
    if (name === 'create_planner_task') {
      const task = taskStore.create({
        title:       args.title as string,
        date:        args.date as string,
        time:        String(args.time ?? '09:00').slice(0, 5),
        duration:    Number(args.duration_minutes ?? 60),
        completed:   false,
        agent:       agentId as import('@/types').AgentType,
        priority:    (args.priority as import('@/types').PlannerTask['priority']) ?? 'important',
        subject:     args.subject as string | undefined,
        description: args.description as string | undefined,
        isNew:       true,
      });
      // Persist to Supabase — prefer the real authenticated user over the dev fallback
      const { getResolvedUser: getRU, getAdminClient } = await import('@/lib/supabaseAdmin');
      const tSb = resolvedUserId ? getAdminClient() : null;
      const tUserId = resolvedUserId ?? (await getRU(null)).userId;
      const tClient = tSb ?? (await getRU(null)).supabase;
      if (tUserId && tClient) {
        tClient.from('planner_tasks').insert([{
          id: task.id, user_id: tUserId, date: task.date, time: task.time,
          title: task.title, description: task.description ?? null,
          duration: task.duration, agent: task.agent,
          subject: task.subject ?? null, completed: false,
          is_rest_block: false, priority: task.priority ?? 'important',
        }]);
      }
      return { success: true, data: task };
    }
    if (name === 'complete_planner_task') {
      const updated = taskStore.update(args.task_id as string, { completed: true });
      if (!updated) return { success: false, error: `Task ${args.task_id} not found.` };
      return { success: true, data: updated };
    }
    if (name === 'get_eisenhower_matrix') {
      const allTasks = taskStore.getAll().filter(t => !t.isRestBlock);
      const quadrants: Record<string, typeof allTasks> = {
        'urgent-important': [], important: [], urgent: [], neither: [],
      };
      for (const t of allTasks) {
        const q = t.priority ?? 'important';
        (quadrants[q] ?? quadrants['important']).push({
          id: t.id, title: t.title, date: t.date, time: t.time,
          duration: t.duration, subject: t.subject, completed: t.completed,
          priority: t.priority, agent: t.agent,
        } as typeof t);
      }
      return { success: true, data: quadrants };
    }
    if (name === 'set_task_priority') {
      const updated = taskStore.update(args.task_id as string, {
        priority: args.priority as import('@/types').PlannerTask['priority'],
      });
      if (!updated) return { success: false, error: `Task ${args.task_id} not found.` };
      return { success: true, data: updated };
    }

    // ── Flashcard tools ─────────────────────────────────────────────────────
    if (name === 'get_flashcard_decks') {
      // Try Supabase first
      const { getResolvedUser: getRUfc, getAdminClient: getACfc } = await import('@/lib/supabaseAdmin');
      const fcUid = resolvedUserId ?? (await getRUfc(null)).userId;
      const fcClient = resolvedUserId ? getACfc() : (await getRUfc(null)).supabase;
      if (fcUid && fcClient) {
        const { data: dbDecks } = await fcClient
          .from('flashcard_decks')
          .select('id, title, subject, card_count, agent_generated, last_studied')
          .eq('user_id', fcUid)
          .order('created_at', { ascending: false });
        if (dbDecks && dbDecks.length > 0) {
          return {
            success: true,
            data: {
              decks: dbDecks.map((d: Record<string,unknown>) => ({
                id: d.id,
                subject: d.title ?? d.subject,
                totalCards: d.card_count ?? 0,
                agentGenerated: d.agent_generated ?? false,
                lastStudied: d.last_studied ?? null,
              })),
              count: dbDecks.length,
            },
          };
        }
      }
      // fallback to in-memory
      const decks = flashcardStore.getDecks().map(d => ({
        id: d.id, subject: d.subject, totalCards: d.totalCards,
        dueToday: d.dueToday, newToday: d.newToday,
        agentGenerated: d.agentGenerated, lastStudied: d.lastStudied ?? null,
      }));
      return { success: true, data: { decks, count: decks.length } };
    }
    if (name === 'get_study_analytics') {
      return {
        success: true,
        data: {
          weekly_stats:   analyticsStore.getWeeklyStats(),
          study_sessions: analyticsStore.getStudySessions().slice(0, 10),
          goal_progress:  analyticsStore.getGoalProgress(),
          deadlines:      analyticsStore.getDeadlines().slice(0, 8),
          agent_activity: analyticsStore.getAgentActivity().slice(0, 5),
        },
      };
    }
    if (name === 'get_wellness_data') {
      const wellness = analyticsStore.getWellnessState();
      const dimensions = analyticsStore.getCognitiveDimensions();
      return {
        success: true,
        data: {
          cognitive_load: wellness.cognitiveLoad,
          burnout_risk:   wellness.burnoutRisk,
          message:        wellness.message,
          last_rest_block: wellness.lastRestBlock ?? null,
          cognitive_dimensions: dimensions.map(d => ({
            name:        d.name,
            value:       d.value,
            description: d.description,
            left_label:  d.leftLabel,
            right_label: d.rightLabel,
          })),
        },
      };
    }
    if (name === 'create_flashcards') {
      const rawCards = args.cards as Array<{ front: string; back: string }>;
      const deckName = String(args.deck_name);
      const subject  = String(args.subject ?? args.deck_name);

      // Always persist to Supabase — prefer the real authenticated user over the dev fallback
      const { getResolvedUser: getRU2, getAdminClient: getAC2 } = await import('@/lib/supabaseAdmin');
      const fcUserId = resolvedUserId ?? (await getRU2(null)).userId;
      const fcSb = resolvedUserId ? getAC2() : (await getRU2(null)).supabase;
      if (fcUserId && fcSb) {
        const { data: deckRow, error: deckErr } = await fcSb
          .from('flashcard_decks')
          .insert([{
            user_id:         fcUserId,
            title:           deckName,
            subject,
            color:           '#5B4EFF',
            agent_generated: true,
            card_count:      rawCards.length,
          }])
          .select()
          .single();
        if (!deckErr && deckRow) {
          const cardRows = rawCards.map(c => ({
            deck_id: deckRow.id,
            user_id: fcUserId,
            front:   c.front,
            back:    c.back,
          }));
          await fcSb.from('flashcards').insert(cardRows);
          return { success: true, data: { deck: { id: deckRow.id, subject: deckName }, count: rawCards.length } };
        }
      }
      // fallback: in-memory store
      const deck = flashcardStore.createDeck({
        subject:        deckName,
        totalCards:     0,
        dueToday:       rawCards.length,
        newToday:       rawCards.length,
        agentGenerated: true,
        lastStudied:    'Just now',
      });
      const cards = rawCards.map(c => flashcardStore.addCard({ deckId: deck.id, front: c.front, back: c.back }));
      return { success: true, data: { deck, cards, count: cards.length } };
    }

    if (name === 'save_research_paper') {
      const { getResolvedUser: getRUrp, getAdminClient: getACrp } = await import('@/lib/supabaseAdmin');
      const rpUid  = resolvedUserId ?? (await getRUrp(null)).userId;
      const rpClient = resolvedUserId ? getACrp() : (await getRUrp(null)).supabase;
      if (rpUid && rpClient) {
        const tags = Array.isArray(args.tags) ? args.tags : [];
        const { data, error } = await rpClient
          .from('research_papers')
          .insert([{
            user_id:  rpUid,
            title:    String(args.title),
            authors:  args.authors ? String(args.authors).split(',').map((a: string) => a.trim()).filter(Boolean) : [],
            venue:    args.venue   ? String(args.venue)   : null,
            year:     args.year    ? Number(args.year)    : null,
            url:      args.url     ? String(args.url)     : null,
            abstract: args.abstract ? String(args.abstract) : null,
            tags,
            status:   'saved',
          }])
          .select()
          .single();
        if (error) return { success: false, error: error.message };
        return { success: true, data: { id: data.id, title: data.title, url: data.url } };
      }
      return { success: false, error: 'Supabase not configured — paper not saved.' };
    }

    return { success: false, error: `Unknown tool: ${name}` };
  } catch (e) {
    // Truncate long API error bodies so the second OpenAI pass doesn't get bloated
    const raw = e instanceof Error ? e.message : 'Tool execution failed';
    const errorMsg = raw.length > 200 ? raw.slice(0, 200) + '…' : raw;
    return { success: false, error: errorMsg };
  }
}

type CompletedToolCall = { name: string; args: Record<string, string>; result: ToolResult };

// ---------------------------------------------------------------------------
// Rich markdown formatter — converts raw tool results to display-ready text.
// Used as fallback when the model returns empty content.
// ---------------------------------------------------------------------------
function formatToolResultForChat(name: string, data: unknown, args?: Record<string, unknown>): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as Record<string, unknown>;

  if (name === 'get_planner_tasks') {
    let tasks = (d.tasks as Array<Record<string, unknown>>) ?? [];
    if (!tasks.length) return '📭 **No tasks found** in your planner.';

    // Apply completion filter if requested
    const completedFilter = args?._filterCompleted;
    if (completedFilter === 'true') {
      tasks = tasks.filter(t => t.completed === true);
      if (!tasks.length) return '📭 **No completed tasks found.**';
    } else if (completedFilter === 'false') {
      tasks = tasks.filter(t => !t.completed && !t.isRestBlock);
      if (!tasks.length) return '✅ **All tasks are completed!**';
    }

    const grouped: Record<string, typeof tasks> = {};
    for (const t of tasks) {
      const date = String(t.date ?? 'Undated');
      (grouped[date] ??= []).push(t);
    }
    const filterLabel = completedFilter === 'true' ? ' (Completed)' : completedFilter === 'false' ? ' (Pending)' : '';
    const lines = [`📋 **Your Planner Tasks${filterLabel}**\n`];
    for (const [date, items] of Object.entries(grouped).sort()) {
      lines.push(`**📅 ${date}**`);
      for (const t of items) {
        const done = t.completed ? '✅' : '⬜';
        const priority = t.priority ? ` \`${t.priority}\`` : '';
        const subj = t.subject ? ` — ${t.subject}` : '';
        const time = t.time ? ` @ ${t.time}` : '';
        const dur = t.duration_minutes ? ` (${t.duration_minutes}m)` : '';
        lines.push(`${done} **${t.title}**${time}${dur}${subj}${priority}`);
      }
      lines.push('');
    }
    const dateNote = d.filtered_date && d.filtered_date !== 'all' ? ` on ${d.filtered_date}` : '';
    lines.push(`*Total: ${tasks.length} task${tasks.length !== 1 ? 's' : ''}${dateNote}*`);
    return lines.join('\n');
  }

  if (name === 'get_eisenhower_matrix') {
    const allLabels: Record<string, string> = {
      'urgent-important': '🔴 Do First — Urgent & Important',
      important:          '🟡 Schedule — Important, Not Urgent',
      urgent:             '🟠 Delegate — Urgent, Not Important',
      neither:            '⚪ Eliminate — Neither',
    };

    // If a specific quadrant was requested, show only that one
    const quadrantFilter = args?._quadrant as string | undefined;
    const labelsToShow = quadrantFilter
      ? { [quadrantFilter]: allLabels[quadrantFilter] }
      : allLabels;

    const headerLabel = quadrantFilter ? allLabels[quadrantFilter] : 'Eisenhower Priority Matrix';
    const lines = [`🎯 **${headerLabel}**\n`];

    for (const [key, label] of Object.entries(labelsToShow)) {
      const items = (d[key] as Array<Record<string, unknown>>) ?? [];
      if (!quadrantFilter) lines.push(`**${label}** (${items.length})`);
      if (items.length === 0) {
        lines.push('  — none');
      } else {
        for (const t of items) {
          const done = t.completed ? '✅' : '⬜';
          const subj = t.subject ? ` — ${t.subject}` : '';
          lines.push(`${done} **${t.title}**${subj} *(${t.date})*`);
        }
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  if (name === 'get_flashcard_decks') {
    const decks = (d.decks as Array<Record<string, unknown>>) ?? [];
    if (!decks.length) return '📭 **No flashcard decks** found. Ask me to create some!';
    const lines = [`🃏 **Your Flashcard Decks** (${decks.length} total)\n`];
    for (const deck of decks) {
      const due = deck.dueToday ? ` · **${deck.dueToday} due today**` : '';
      const last = deck.lastStudied ? ` · last studied ${deck.lastStudied}` : '';
      const gen = deck.agentGenerated ? ' 🤖' : '';
      lines.push(`**${deck.subject}**${gen} — ${deck.totalCards} cards${due}${last}`);
    }
    return lines.join('\n');
  }

  if (name === 'get_study_analytics') {
    const lines = ['📊 **Study Analytics**\n'];
    const ws = d.weekly_stats as Record<string, unknown> | undefined;
    if (ws) {
      lines.push('**📅 This Week**');
      if (ws.totalStudyHours !== undefined)  lines.push(`- Study hours: **${ws.totalStudyHours}h**`);
      if (ws.subjectsStudied !== undefined)  lines.push(`- Subjects studied: **${ws.subjectsStudied}**`);
      if (ws.focusQualityScore !== undefined) lines.push(`- Focus quality: **${ws.focusQualityScore}%**`);
      if (ws.currentStreak !== undefined)    lines.push(`- Current streak: **${ws.currentStreak} days 🔥**`);
      const breakdown = ws.subjectBreakdown as Array<Record<string, unknown>> | undefined;
      if (breakdown?.length) {
        lines.push('- Subject breakdown: ' + breakdown.map(s => `${s.subject} (${s.hours}h)`).join(', '));
      }
      lines.push('');
    }
    const goal = d.goal_progress as Record<string, unknown> | undefined;
    if (goal) {
      lines.push(`**🎯 Goal: ${goal.title}** — **${goal.overall}% overall**`);
      const milestones = goal.milestones as Array<Record<string, unknown>> | undefined;
      if (milestones?.length) {
        for (const m of milestones) {
          const icon = m.done ? '✅' : '⬜';
          const prog = !m.done && m.progress !== undefined ? ` (${m.progress}%)` : '';
          lines.push(`  ${icon} ${m.title}${prog}`);
        }
      }
      lines.push('');
    }
    const deadlines = d.deadlines as Array<Record<string, unknown>> | undefined;
    if (deadlines?.length) {
      lines.push('**⏰ Upcoming Deadlines**');
      for (const dl of deadlines.slice(0, 5)) {
        const days = dl.daysLeft !== undefined ? ` — ${dl.daysLeft} days left` : '';
        lines.push(`- **${dl.title}** \`${dl.subject ?? ''}\`${days}`);
      }
    }
    return lines.join('\n');
  }

  if (name === 'get_wellness_data') {
    const lines = ['🧠 **Wellness & Cognitive Load**\n'];
    if (d.cognitive_load !== undefined) lines.push(`- Cognitive load: **${d.cognitive_load}**`);
    if (d.burnout_risk !== undefined)   lines.push(`- Burnout risk: **${d.burnout_risk}%**`);
    if (d.message)                      lines.push(`- ${d.message}`);
    if (d.last_rest_block)              lines.push(`- Last rest block: ${d.last_rest_block}`);
    const dims = d.cognitive_dimensions as Array<Record<string, unknown>> | undefined;
    if (dims?.length) {
      lines.push('\n**Cognitive Dimensions**');
      for (const dim of dims) {
        const bar = '█'.repeat(Math.round(Number(dim.value ?? 0) / 10)) + '░'.repeat(10 - Math.round(Number(dim.value ?? 0) / 10));
        lines.push(`- **${dim.name}**: \`${bar}\` ${dim.value}% — ${dim.description}`);
      }
    }
    return lines.join('\n');
  }

  if (name === 'create_planner_task') {
    const t = d as Record<string, unknown>;
    return `✅ **Task added to planner!**\n\n**${t.title}** — ${t.date} @ ${t.time} (${t.duration}m)\n${t.subject ? `Subject: ${t.subject}` : ''}\nPriority: \`${t.priority ?? 'important'}\``;
  }

  if (name === 'create_calendar_event' || name === 'create_google_meet') {
    const link = (d.meetLink ?? d.htmlLink) as string | undefined;
    return `📅 **Calendar event created!**\n\n**${d.title ?? d.summary}** on ${d.date ?? ''} @ ${d.time ?? ''}\n${link ? `[Open in Google Calendar](${link})` : ''}`;
  }

  if (name === 'save_to_notion') {
    const url = (d as Record<string, unknown>).url as string | undefined;
    return `📝 **Notion page created!**\n\n${url ? `[Open in Notion](${url})` : 'Page saved successfully.'}`;
  }

  if (name === 'web_search') {
    const summary = (d as Record<string, unknown>).summary as string | undefined;
    return summary ? `🔍 **Search Results**\n\n${summary}` : '';
  }

  return '';
}

/**
 * When a calendar / Meet event is successfully created by an agent, mirror it
 * as a block in the in-memory planner store so it appears in Daily Planner.
 */
function syncCalendarTaskToPlanner(tc: CompletedToolCall, agentId: string): void {
  if (tc.name !== 'create_calendar_event' && tc.name !== 'create_google_meet') return;
  if (!tc.result.success) return;
  const a = tc.args as Record<string, unknown>;
  const rawTime = String(a.time ?? '09:00').slice(0, 5).padStart(5, '0');
  taskStore.create({
    title:       String(a.title ?? 'Event'),
    date:        String(a.date  ?? new Date().toISOString().slice(0, 10)),
    time:        rawTime,
    duration:    Number(a.duration_minutes ?? 60),
    completed:   false,
    agent:       agentId as import('@/types').AgentType,
    priority:    'important',
    description: a.description ? String(a.description) : undefined,
    isNew:       true,
  });
}

/** Run a full OpenAI completion with multi-tool-use support. Loops until no more tool calls (max 5 rounds). */
async function runCompletion(
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  agentId: string,
  resolvedUserId?: string,
): Promise<{ text: string; toolCalls?: CompletedToolCall[] }> {
  const openai = getOpenAIClient();
  const thread = [...messages];
  const allToolCalls: CompletedToolCall[] = [];
  const MAX_ROUNDS = 5;

  // Detect the last user message to determine forced tool choice
  const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
  const userText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content.toLowerCase() : '';

  // Keyword → forced tool routing (prevents history poisoning from overriding intent)
  const plannerKeywords = ['planner_tasks', 'read tasks', 'list tasks', 'list all tasks', 'what are my tasks',
    'show tasks', 'show planner', 'what do i have', 'my tasks', 'tasks today', 'tasks for today',
    'tasks for tomorrow', 'tasks this week', 'read planner', 'get tasks', 'show schedule'];
  const calendarKeywords = ['google calendar', 'write to calendar', 'write calendar', 'add to calendar',
    'add to google calendar', 'create event', 'schedule meeting', 'add meeting', 'calendar event'];
  const eisenhowerKeywords = ['eisenhower', 'priority matrix', 'urgent and important', 'quadrant', 'show priorities', 'show me the eisenhower', 'get_eisenhower'];
  const flashcardKeywords  = ['my decks', 'flashcard decks', 'show decks', 'list decks', 'view decks', 'get decks', 'get_flashcard_decks'];
  const analyticsKeywords  = ['study analytics', 'study stats', 'weekly stats', 'my progress', 'goal progress',
    'my deadlines', 'study sessions', 'get_study_analytics', 'show analytics'];
  const wellnessKeywords   = ['my wellness', 'check wellness', 'burnout risk', 'cognitive load', 'my stress',
    'my focus score', 'cognitive dimensions', 'get_wellness_data', 'wellbeing data'];

  // READ-ONLY tools that can be resolved without a second LLM round
  const READ_ONLY_TOOLS: Record<string, string> = {
    get_planner_tasks:   plannerKeywords.some(k => userText.includes(k)) ? 'get_planner_tasks'   : '',
    get_eisenhower_matrix: eisenhowerKeywords.some(k => userText.includes(k)) ? 'get_eisenhower_matrix' : '',
    get_flashcard_decks: flashcardKeywords.some(k => userText.includes(k))  ? 'get_flashcard_decks'  : '',
    get_study_analytics: analyticsKeywords.some(k => userText.includes(k))  ? 'get_study_analytics'  : '',
    get_wellness_data:   wellnessKeywords.some(k => userText.includes(k))   ? 'get_wellness_data'    : '',
  };

  const directTool = Object.values(READ_ONLY_TOOLS).find(v => v !== '');
  if (directTool) {
    // Extract filter args from the user message
    const args: Record<string, unknown> = {};

    if (directTool === 'get_planner_tasks') {
      // Date filter: "tasks for today", "tasks on 2026-02-24", etc.
      const dateMatch = userText.match(/(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) args.date = dateMatch[1];
      else if (userText.includes('today')) args.date = new Date().toISOString().split('T')[0];
      else if (userText.includes('tomorrow')) {
        const d = new Date(); d.setDate(d.getDate() + 1);
        args.date = d.toISOString().split('T')[0];
      }
      // Completion filter — check for negation FIRST
      if (/not.{0,10}(complet|done|finish)|incomplete|pending|remaining|left|unfinish/i.test(userText)) {
        args._filterCompleted = 'false';
      } else if (/\b(complet|done|finish)/i.test(userText)) {
        args._filterCompleted = 'true';
      }
    }

    if (directTool === 'get_eisenhower_matrix') {
      // Quadrant filter
      if (/urgent.{0,10}important|do first/i.test(userText))       args._quadrant = 'urgent-important';
      else if (/important.{0,10}not urgent|schedule|🟡/i.test(userText)) args._quadrant = 'important';
      else if (/urgent.{0,10}not important|delegate|🟠/i.test(userText)) args._quadrant = 'urgent';
      else if (/neither|eliminate|⚪/i.test(userText))              args._quadrant = 'neither';
    }

    // Bypass LLM entirely — execute the tool directly and format the result
    const result = await executeToolCall(directTool, args, agentId, resolvedUserId);
    const tc: CompletedToolCall = { name: directTool, args: args as Record<string, string>, result };
    const formatted = formatToolResultForChat(directTool, result.data, args);
    return {
      text: formatted || (result.success ? `✅ ${directTool} completed.` : `❌ ${result.error ?? 'Tool failed'}`),
      toolCalls: [tc],
    };
  }

  let forcedTool: OpenAI.Chat.Completions.ChatCompletionToolChoiceOption | undefined;
  if (calendarKeywords.some(k => userText.includes(k))) {
    forcedTool = { type: 'function', function: { name: 'create_calendar_event' } };
  }

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const completion = await openai.chat.completions.create({
      model: OPENAI_MODEL,
      messages: thread,
      tools: AGENT_TOOLS,
      // Round 0: use forced tool if detected, otherwise auto. Temperature 0 for deterministic routing.
      tool_choice: round === 0 && forcedTool ? forcedTool : 'auto',
      max_tokens: round === 0 ? 500 : 500,
      temperature: round === 0 ? 0 : 0.4,
    });

    const choice = completion.choices[0];

    // No more tool calls — model produced final text
    if (choice.finish_reason !== 'tool_calls' || !choice.message.tool_calls?.length) {
      const modelText = choice.message.content?.trim();
      // Fallback: if model returned empty, format the last tool result in code
      const lastTc = allToolCalls[allToolCalls.length - 1];
      const fallback = lastTc?.result.data ? formatToolResultForChat(lastTc.name, lastTc.result.data) : undefined;
      return {
        text: modelText || fallback || (lastTc ? `✅ ${lastTc.name} completed.` : 'Done!'),
        toolCalls: allToolCalls.length > 0 ? allToolCalls : undefined,
      };
    }

    // Execute all requested tool calls in parallel
    const tcs = choice.message.tool_calls;
    const results = await Promise.all(
      tcs.map(async (tc) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fn = (tc as any).function as { name: string; arguments: string };
        const args = JSON.parse(fn.arguments) as Record<string, string>;
        const result = await executeToolCall(fn.name, args, agentId, resolvedUserId);
        return { tc, fn, args, result };
      }),
    );

    // Record completed tool calls
    for (const { fn, args, result } of results) {
      allToolCalls.push({ name: fn.name, args, result });
    }

    // Append the assistant's tool-call message + all tool results to the thread
    thread.push(choice.message);
    for (const { tc, result } of results) {
      thread.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(result),
      } as OpenAI.Chat.Completions.ChatCompletionMessageParam);
    }
  }

  // Exceeded max rounds — ask for a final summary without tools
  const final = await openai.chat.completions.create({
    model: OPENAI_MODEL,
    messages: thread,
    max_tokens: 500,
    temperature: 0.4,
  });
  const finalText = final.choices[0]?.message?.content?.trim();

  // If model still returns empty, fall back to code-level formatter on the last tool call
  const lastTc = allToolCalls[allToolCalls.length - 1];
  const fallbackText = lastTc?.result.data
    ? formatToolResultForChat(lastTc.name, lastTc.result.data)
    : undefined;

  return {
    text: finalText || fallbackText || (lastTc ? `✅ ${lastTc.name} completed.` : 'Done!'),
    toolCalls: allToolCalls.length > 0 ? allToolCalls : undefined,
  };
}

// ---------------------------------------------------------------------------
// GET /api/agents/[id]/chat — fetch chat history for agent
// ---------------------------------------------------------------------------
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = agentStore.getById(id);
  if (!agent) return err('Agent not found', 404);

  const sessionUserId0 = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId: getUid, supabase: getClient } = await getResolvedUser(sessionUserId0);
  if (getUid && getClient) {
    const { data, error } = await getClient
      .from('chat_messages')
      .select('*')
      .eq('agent_id', id)
      .eq('user_id', getUid)
      .order('created_at', { ascending: true })
      .limit(100);
    if (error) return err(error.message, 500);
    return ok({ agent, messages: data ?? [] });
  }

  return ok({ agent, messages: chatStore.getHistory(id) });
}

// ---------------------------------------------------------------------------
// POST /api/agents/[id]/chat — send message, get GPT-4o reply
// Body: { message: string }
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = agentStore.getById(id);
  if (!agent) return err('Agent not found', 404);

  const body = await req.json().catch(() => null);
  if (!body || typeof body.message !== 'string' || !body.message.trim()) {
    return err('Expected { message: string }');
  }
  const studentContext: StudentContext | undefined = body.context ?? undefined;

  // Build live ARC context snapshot to inject into the system prompt.
  // ⚠️ Context is capped to avoid blowing the GPT-4o token budget:
  //   - tasks_this_week: max 20 (most recent by date)
  //   - opportunities: max 3
  const today = new Date().toISOString().split('T')[0];
  const allTasks = taskStore.getAll();
  const tasksToday = allTasks.filter(t => t.date === today && !t.isRestBlock);
  const weekTasks = allTasks
    .filter(t => !t.isRestBlock)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, 20);
  const arcContext: Record<string, unknown> = {
    snapshot_date: today,
    planner: {
      tasks_today: tasksToday.map(t => ({
        id: t.id, title: t.title, time: t.time, duration_min: t.duration,
        subject: t.subject ?? null, completed: t.completed, priority: t.priority ?? null,
      })),
      tasks_this_week: weekTasks.map(t => ({
        id: t.id, title: t.title, date: t.date, time: t.time, duration_min: t.duration,
        subject: t.subject ?? null, completed: t.completed, priority: t.priority ?? null,
      })),
      completed_today: tasksToday.filter(t => t.completed).length,
      total_today: tasksToday.length,
    },
    flashcards: {
      decks: flashcardStore.getDecks().map(d => ({
        id: d.id, subject: d.subject, total_cards: d.totalCards,
        due_today: d.dueToday, last_studied: d.lastStudied ?? null,
      })),
    },
    opportunities: opportunityStore.getAll().slice(0, 3).map(o => ({
      id: o.id, name: o.name, type: o.type, deadline: o.deadline,
      match_score: o.matchScore, status: o.status,
    })),
    wellness: (() => {
      const w = analyticsStore.getWellnessState();
      return { cognitive_load: w.cognitiveLoad, burnout_risk: w.burnoutRisk };
    })(),
  };

  // ── Supabase path ───────────────────────────────────────────────────────
  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase: sbClient } = await getResolvedUser(sessionUserId);
  if (userId && sbClient) {

    // Persist user message
    const { data: userMsgData, error: userErr } = await sbClient
      .from('chat_messages')
      .insert([{ user_id: userId, agent_id: id, role: 'user', content: body.message.trim() }])
      .select()
      .single();
    if (userErr) return err(userErr.message, 500);

    // Fetch history for context window (last 6 messages — less context poisoning risk)
    const { data: historyRaw } = await sbClient
      .from('chat_messages')
      .select('role, content')
      .eq('agent_id', id)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(6);
    const history = (historyRaw ?? []).reverse();

    let assistantContent: string;
    let toolCallResults: CompletedToolCall[] | undefined;

    if (process.env.OPENAI_API_KEY) {
      try {
        const msgs: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
          { role: 'system', content: buildSystemPrompt(id, agent.name, studentContext, arcContext) },
          ...(history ?? []).map(m => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
        ];
        const result = await runCompletion(msgs, id, userId ?? undefined);
        assistantContent = result.text;
        toolCallResults = result.toolCalls;
      } catch (e) {
        console.error('[OpenAI] chat completion error:', e);
        assistantContent = getMockResponse(id, body.message);
      }
    } else {
      await new Promise(r => setTimeout(r, 300 + Math.random() * 300));
      assistantContent = getMockResponse(id, body.message);
    }

    // Mirror any calendar events into the local planner store
    toolCallResults?.forEach(tc => syncCalendarTaskToPlanner(tc, id));

    // Persist assistant message
    const { data: asstMsgData, error: asstErr } = await sbClient
      .from('chat_messages')
      .insert([{ user_id: userId, agent_id: id, role: 'assistant', content: assistantContent }])
      .select()
      .single();
    if (asstErr) return err(asstErr.message, 500);

    return ok({ userMessage: userMsgData, assistantMessage: asstMsgData, toolCalls: toolCallResults });
  }

  // ── In-memory fallback ──────────────────────────────────────────────────
  const userMsg = chatStore.addMessage({ agentId: id, role: 'user', content: body.message.trim() });

  let assistantContent: string;
  let toolCallResults: CompletedToolCall[] | undefined;

  if (process.env.OPENAI_API_KEY) {
    try {
      const history = chatStore.getHistory(id);
      const msgs: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: 'system', content: buildSystemPrompt(id, agent.name, studentContext, arcContext) },
        ...history.slice(-6).map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ];
      const result = await runCompletion(msgs, id);
      assistantContent = result.text;
      toolCallResults = result.toolCalls;
    } catch (e) {
      console.error('[OpenAI] chat completion error:', e);
      assistantContent = getMockResponse(id, body.message);
    }
  } else {
    await new Promise(r => setTimeout(r, 300 + Math.random() * 300));
    assistantContent = getMockResponse(id, body.message);
  }

  // Mirror any calendar events into the local planner store
  toolCallResults?.forEach(tc => syncCalendarTaskToPlanner(tc, id));

  const assistantMsg = chatStore.addMessage({ agentId: id, role: 'assistant', content: assistantContent });
  return ok({ userMessage: userMsg, assistantMessage: assistantMsg, toolCalls: toolCallResults });
}

// ---------------------------------------------------------------------------
// DELETE /api/agents/[id]/chat — clear chat history
// ---------------------------------------------------------------------------
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const sessionUserId2 = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId: delUserId, supabase: delClient } = await getResolvedUser(sessionUserId2);
  if (delUserId && delClient) {
    await delClient.from('chat_messages').delete().eq('agent_id', id).eq('user_id', delUserId);
    return ok({ cleared: true });
  }

  chatStore.clearHistory(id);
  return ok({ cleared: true });
}
