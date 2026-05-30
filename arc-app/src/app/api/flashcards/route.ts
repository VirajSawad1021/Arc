import { NextRequest } from 'next/server';
import { flashcardStore } from '@/lib/store';
import { ok, err } from '@/lib/api';
import { isSupabaseConfigured, getAuthUserId } from '@/lib/supabaseUser';
import { getResolvedUser } from '@/lib/supabaseAdmin';
import type { FlashcardDeck, Flashcard } from '@/types';

function dbRowToDeck(row: Record<string, unknown>): FlashcardDeck {
  return {
    id:             String(row.id),
    subject:        String(row.title ?? row.subject ?? row.name ?? ''),
    totalCards:     Number(row.card_count ?? row.totalCards ?? 0),
    dueToday:       Number(row.dueToday ?? 0),
    newToday:       Number(row.newToday ?? 0),
    agentGenerated: Boolean(row.agent_generated ?? row.agentGenerated ?? false),
    lastStudied:    row.last_studied ? String(row.last_studied) : undefined,
  };
}

function dbRowToCard(row: Record<string, unknown>): Flashcard {
  return {
    id:         String(row.id),
    deckId:     String(row.deck_id),
    front:      String(row.front ?? ''),
    back:       String(row.back ?? ''),
    difficulty: (row.last_rating !== null && row.last_rating !== undefined)
      ? (['again','hard','good','easy'][Math.min(3, Math.max(0, Number(row.last_rating)))] as Flashcard['difficulty'])
      : 'good',
    nextDue:    row.next_review ? String(row.next_review) : undefined,
  };
}

/**
 * GET /api/flashcards           — list all decks for the user
 * GET /api/flashcards?deckId=X  — list all cards in deck X
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const deckId = searchParams.get('deckId');

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    if (deckId) {
      // Return cards for a specific deck
      const { data, error } = await supabase
        .from('flashcards')
        .select('*')
        .eq('deck_id', deckId)
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      if (error) {
        console.error('[flashcards GET cards] Supabase error:', error.message);
      } else {
        return ok((data ?? []).map(r => dbRowToCard(r as Record<string, unknown>)));
      }
    } else {
      // Return all decks
      const { data, error } = await supabase
        .from('flashcard_decks')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('[flashcards GET] Supabase error:', error.message);
      } else {
        const decks = (data ?? []).map(r => dbRowToDeck(r as Record<string, unknown>));
        return ok(decks);
      }
    }
  }

  if (deckId) return ok(flashcardStore.getCardsForDeck(deckId));
  return ok(flashcardStore.getDecks());
}

/** POST /api/flashcards — create a deck + cards
 *  Body: { subject: string, deck_name?: string, agent_generated?: boolean, cards: { front, back }[] }
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || (!body.subject && !body.deck_name)) return err('subject is required');

  const deckName = String(body.deck_name ?? body.subject);
  const subject  = String(body.subject ?? body.deck_name);
  const rawCards: Array<{ front: string; back: string }> = body.cards ?? [];

  const sessionUserId = isSupabaseConfigured() ? await getAuthUserId() : null;
  const { userId, supabase } = await getResolvedUser(sessionUserId);

  if (userId && supabase) {
    // 1. Create the deck (title = deck_name, subject = topic)
    const { data: deckData, error: deckErr } = await supabase
      .from('flashcard_decks')
      .insert([{
        user_id:         userId,
        title:           deckName,
        subject:         subject,
        color:           body.color ?? '#5B4EFF',
        card_count:      rawCards.length,
        agent_generated: body.agent_generated ?? false,
        last_studied:    null,
      }])
      .select()
      .single();

    if (deckErr) {
      console.error('[flashcards POST] deck insert error:', deckErr.message);
    } else {
      const deckId = (deckData as Record<string, unknown>).id as string;

      // 2. Insert all cards
      if (rawCards.length > 0) {
        const cardRows = rawCards.map(c => ({
          user_id: userId,
          deck_id: deckId,
          front:   c.front,
          back:    c.back,
        }));
        const { error: cardsErr } = await supabase.from('flashcards').insert(cardRows);
        if (cardsErr) console.error('[flashcards POST] cards insert error:', cardsErr.message);
      }

      const deck = dbRowToDeck(deckData as Record<string, unknown>);
      return ok(deck, 201);
    }
  }

  // ── In-memory fallback ──────────────────────────────────────────────────
  const deck = flashcardStore.createDeck({
    subject: deckName, totalCards: 0,
    dueToday: rawCards.length, newToday: rawCards.length,
    agentGenerated: body.agent_generated ?? false,
  });
  const cards = rawCards.map(c => flashcardStore.addCard({ deckId: deck.id, front: c.front, back: c.back }));
  return ok({ deck, cards }, 201);
}
