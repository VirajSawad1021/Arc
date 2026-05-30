/**
 * GET /api/me/context
 * Returns a JSON snapshot of all live ARC data — planner tasks, flashcard decks,
 * opportunities, wellness state, and recent activity.
 * Injected into every agent system prompt so agents have real-time context.
 */
import { ok } from '@/lib/api';
import { taskStore, flashcardStore, opportunityStore, analyticsStore } from '@/lib/store';

export async function GET() {
  const today = new Date().toISOString().split('T')[0];
  const allTasks = taskStore.getAll();
  const tasksToday = allTasks.filter(t => t.date === today && !t.isRestBlock);
  const tasksThisWeek = allTasks.filter(t => !t.isRestBlock);
  const decks = flashcardStore.getDecks();
  const opps = opportunityStore.getAll().slice(0, 6);
  const wellness = analyticsStore.getWellnessState();
  const activity = analyticsStore.getAgentActivity().slice(0, 6);

  const context = {
    snapshot_date: today,
    planner: {
      tasks_today: tasksToday.map(t => ({
        id: t.id, title: t.title, time: t.time,
        duration_min: t.duration, subject: t.subject ?? null,
        completed: t.completed, priority: t.priority ?? null, agent: t.agent,
      })),
      tasks_this_week: tasksThisWeek.map(t => ({
        id: t.id, title: t.title, date: t.date, time: t.time,
        duration_min: t.duration, subject: t.subject ?? null,
        completed: t.completed, priority: t.priority ?? null, agent: t.agent,
      })),
      completed_today: tasksToday.filter(t => t.completed).length,
      total_today: tasksToday.length,
    },
    flashcards: {
      decks: decks.map(d => ({
        id: d.id, subject: d.subject, total_cards: d.totalCards,
        due_today: d.dueToday, last_studied: d.lastStudied ?? null,
      })),
      total_decks: decks.length,
      total_cards: decks.reduce((s, d) => s + d.totalCards, 0),
    },
    opportunities: opps.map(o => ({
      id: o.id, name: o.name, type: o.type,
      deadline: o.deadline, match_score: o.matchScore, status: o.status,
    })),
    wellness: {
      cognitive_load: wellness.cognitiveLoad,
      burnout_risk: wellness.burnoutRisk,
      message: wellness.message,
    },
    recent_agent_activity: activity.map(a => ({
      agent: a.agent, action: a.action, timestamp: a.timestamp,
    })),
  };

  return ok(context);
}
