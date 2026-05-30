'use client';
import { useState, useEffect, useCallback } from 'react';
import { BookOpen, Bot, RotateCcw, Calendar, CheckCircle2, Flame, Plus, RefreshCw } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import type { FlashcardDeck, Flashcard } from '@/types';

// ─── SM-2 Spaced Repetition Algorithm ─────────────────────────────────────
// Quality: 0=Again, 1=Hard, 2=Good, 3=Easy
// Returns updated card state
interface SRSCard {
  cardId: string;
  easeFactor: number;   // default 2.5
  interval: number;     // days, default 1
  repetitions: number;
  nextReview: string;   // ISO date string (YYYY-MM-DD)
}

const SRS_KEY = 'arc_srs_v1';
const today = () => new Date().toISOString().split('T')[0];
const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

function sm2(card: SRSCard, quality: 0 | 1 | 2 | 3): SRSCard {
  let { easeFactor, interval, repetitions } = card;
  if (quality < 2) {
    // Incorrect — reset
    repetitions = 0;
    interval = 1;
  } else {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
  }
  // Update ease factor (min 1.3)
  easeFactor = Math.max(1.3, easeFactor + 0.1 - (3 - quality) * (0.08 + (3 - quality) * 0.02));
  return {
    cardId: card.cardId,
    easeFactor: parseFloat(easeFactor.toFixed(2)),
    interval,
    repetitions,
    nextReview: quality === 0 ? today() : addDays(interval),
  };
}

function loadSRS(): Record<string, SRSCard> {
  try {
    const raw = localStorage.getItem(SRS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveSRS(data: Record<string, SRSCard>) {
  localStorage.setItem(SRS_KEY, JSON.stringify(data));
}

function getOrInitCard(srs: Record<string, SRSCard>, cardId: string): SRSCard {
  return srs[cardId] ?? {
    cardId,
    easeFactor: 2.5,
    interval: 1,
    repetitions: 0,
    nextReview: today(),
  };
}

function isDue(card: SRSCard): boolean {
  return card.nextReview <= today();
}

const RATING_COLORS = {
  again: '#EF4444',
  hard:  '#F59E0B',
  good:  '#3B82F6',
  easy:  '#22C55E',
};

const QUALITY_MAP: Record<'again' | 'hard' | 'good' | 'easy', 0 | 1 | 2 | 3> = {
  again: 0,
  hard:  1,
  good:  2,
  easy:  3,
};

export default function FlashcardsPage() {
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [activeDeck, setActiveDeck] = useState<FlashcardDeck | null>(null);
  const [deckCards, setDeckCards] = useState<Flashcard[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(true);
  const [loadingCards, setLoadingCards] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [mode, setMode] = useState<'study' | 'review'>('study');
  const [srs, setSrs] = useState<Record<string, SRSCard>>({});
  const [sessionRatings, setSessionRatings] = useState<Record<string, string>>({});

  // Load SRS data from localStorage on mount
  useEffect(() => { setSrs(loadSRS()); }, []);

  // Fetch all decks on mount
  const fetchDecks = useCallback(async () => {
    setLoadingDecks(true);
    try {
      const res = await fetch('/api/flashcards');
      const json = await res.json().catch(() => ({}));
      const fetched: FlashcardDeck[] = Array.isArray(json?.data) ? json.data : [];
      setDecks(fetched);
      if (fetched.length > 0 && !activeDeck) setActiveDeck(fetched[0]);
    } catch {}
    setLoadingDecks(false);
  }, []); // eslint-disable-line

  useEffect(() => { fetchDecks(); }, [fetchDecks]);

  // Fetch cards whenever active deck changes
  useEffect(() => {
    if (!activeDeck) return;
    setLoadingCards(true);
    fetch(`/api/flashcards?deckId=${activeDeck.id}`)
      .then(r => r.json())
      .then(json => { setDeckCards(Array.isArray(json?.data) ? json.data : []); })
      .catch(() => {})
      .finally(() => setLoadingCards(false));
  }, [activeDeck]);

  const allDeckCards = deckCards;

  // In review mode, only cards due today
  const reviewQueue: Flashcard[] = allDeckCards
    .filter(c => isDue(getOrInitCard(srs, c.id)))
    .sort((a, b) => {
      const da = getOrInitCard(srs, a.id);
      const db = getOrInitCard(srs, b.id);
      return da.nextReview.localeCompare(db.nextReview);
    });

  const studyQueue = allDeckCards;
  const queue = mode === 'review' ? reviewQueue : studyQueue;
  const safeIndex = queue.length > 0 ? cardIndex % queue.length : 0;
  const card = queue[safeIndex] ?? null;

  // Stats
  const dueCount = allDeckCards.filter(c => isDue(getOrInitCard(srs, c.id))).length;
  const dueTomorrow = allDeckCards.filter(c => {
    const s = getOrInitCard(srs, c.id);
    return s.nextReview === addDays(1);
  }).length;
  const masteredCount = allDeckCards.filter(c => {
    const s = getOrInitCard(srs, c.id);
    return s.repetitions >= 3 && !isDue(s);
  }).length;

  const rate = useCallback((r: 'again' | 'hard' | 'good' | 'easy') => {
    if (!card) return;
    const quality = QUALITY_MAP[r];
    const current = getOrInitCard(srs, card.id);
    const updated = sm2(current, quality);

    const newSrs = { ...srs, [card.id]: updated };
    setSrs(newSrs);
    saveSRS(newSrs);

    if (quality >= 2) setCorrect(c => c + 1);
    setReviewed(n => n + 1);
    setSessionRatings(prev => ({ ...prev, [card.id]: r }));
    setFlipped(false);
    setCardIndex(i => i + 1);
  }, [card, srs]);

  const switchDeck = (deck: FlashcardDeck) => {
    setActiveDeck(deck);
    setCardIndex(0);
    setFlipped(false);
    setReviewed(0);
    setCorrect(0);
    setSessionRatings({});
  };

  const isFinished = queue.length > 0 && cardIndex >= queue.length;

  if (loadingDecks) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-full">
          <p className="text-sm text-[#9B9994]">Loading decks�</p>
        </div>
      </AppLayout>
    );
  }

  if (!activeDeck) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-full flex-col gap-4">
          <BookOpen size={32} className="text-[#D4D0C8]" />
          <p className="text-sm text-[#9B9994]">No flashcard decks yet.</p>
          <p className="text-xs text-[#9B9994]">Ask the Study Agent to create one, e.g. "Create a Physics flashcard deck"</p>
          <button onClick={fetchDecks} className="flex items-center gap-1.5 text-xs text-[#5B4EFF] font-semibold hover:underline">
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex h-full">
        {/* ── Left sidebar — deck list ─────────────────────────────────── */}
        <div className="w-64 flex-shrink-0 border-r border-[#E8E5DF] bg-[#F3F1ED] flex flex-col">
          <div className="px-4 py-4 border-b border-[#E8E5DF]">
            <h2 className="font-semibold text-sm text-[#1A1917]">Flashcard Decks</h2>
            <p className="text-[11px] text-[#9B9994] mt-0.5">SM-2 spaced repetition</p>
          </div>
          <div className="flex-1 overflow-y-auto py-2 px-2">
            {loadingDecks ? (
              <div className="flex items-center justify-center py-8">
                <RefreshCw size={16} className="text-[#9B9994] animate-spin" />
              </div>
            ) : decks.length === 0 ? (
              <p className="text-xs text-[#9B9994] text-center py-8 px-2">No decks yet. Ask the Study Agent to create one!</p>
            ) : decks.map(deck => {
              const deckDue = activeDeck?.id === deck.id ? dueCount : 0;
              return (
                <button
                  key={deck.id}
                  onClick={() => switchDeck(deck)}
                  className={`w-full text-left rounded-xl p-3 mb-1.5 transition-all border ${
                    activeDeck?.id === deck.id
                      ? 'bg-white border-[#5B4EFF]/30 shadow-sm'
                      : 'bg-transparent border-transparent hover:bg-white/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1A1917] truncate">{deck.subject}</p>
                      <p className="text-[10px] text-[#9B9994] mt-0.5">{deck.totalCards ?? 0} cards</p>
                    </div>
                    <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${deckDue > 0 ? 'bg-[#EEF0FF] text-[#5B4EFF]' : 'bg-[#F0EEE9] text-[#9B9994]'}`}>
                      {deckDue} due
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {deck.agentGenerated && (
                      <span className="text-[9px] bg-[#F5F3FF] text-[#8B5CF6] rounded-full px-1.5 py-0.5 flex items-center gap-0.5">
                        <Bot size={8} /> Study Agent
                      </span>
                    )}
                    {deckDue > 0 && (
                      <span className="text-[9px] text-[#5B4EFF] font-semibold">Review due</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Main card area ───────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col items-center justify-center px-8 py-6 bg-[#FAFAF8]">
          {/* Top info */}
          <div className="w-full max-w-xl mb-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-lg font-bold text-[#1A1917]">{activeDeck.subject}</h2>
                <p className="text-xs text-[#9B9994]">
                  {mode === 'review'
                    ? `${Math.min(cardIndex, reviewQueue.length)} / ${reviewQueue.length} due today`
                    : `Card ${queue.length > 0 ? safeIndex + 1 : 0} of ${queue.length}`}
                </p>
              </div>
              <div className="flex gap-1">
                {(['study', 'review'] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => { setMode(m); setCardIndex(0); setFlipped(false); }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all relative"
                    style={{
                      backgroundColor: mode === m ? '#5B4EFF' : '#F0EEE9',
                      color: mode === m ? 'white' : '#9B9994',
                    }}
                  >
                    {m === 'study' ? 'Study All' : `Review Due`}
                    {m === 'review' && dueCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center">
                        {dueCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            {/* Progress bar */}
            <div className="h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#5B4EFF] rounded-full transition-all"
                style={{
                  width: `${queue.length > 0 ? (Math.min(cardIndex, queue.length) / queue.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          {/* Finished state */}
          {isFinished ? (
            <div className="w-full max-w-xl bg-white rounded-2xl border border-[#E8E5DF] shadow-md p-10 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4">
                <CheckCircle2 size={32} className="text-[#22C55E]" />
              </div>
              <h3 className="text-xl font-bold text-[#1A1917] mb-1">
                {mode === 'review' ? 'All due cards reviewed!' : 'Session complete!'}
              </h3>
              <p className="text-sm text-[#9B9994] mb-2">
                {reviewed} cards reviewed &middot; {reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0}% accuracy
              </p>
              {dueTomorrow > 0 && (
                <p className="text-xs text-[#5B4EFF] flex items-center gap-1 mb-5">
                  <Calendar size={11} /> {dueTomorrow} card{dueTomorrow > 1 ? 's' : ''} scheduled for tomorrow
                </p>
              )}
              <button
                onClick={() => { setCardIndex(0); setFlipped(false); setReviewed(0); setCorrect(0); setSessionRatings({}); }}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#5B4EFF] text-white rounded-xl text-sm font-semibold hover:bg-[#4840D4] transition-colors"
              >
                <RotateCcw size={14} /> Restart session
              </button>
            </div>
          ) : card ? (
            <>
              {/* Flashcard */}
              <div
                className="flip-card w-full max-w-xl cursor-pointer mb-6"
                style={{ height: 220 }}
                onClick={() => setFlipped(f => !f)}
              >
                <div className={`flip-card-inner ${flipped ? 'flipped' : ''}`} style={{ height: '100%' }}>
                  {/* Front */}
                  <div className="flip-card-front bg-white rounded-2xl border border-[#E8E5DF] shadow-md flex flex-col items-center justify-center p-8 h-full">
                    <p className="text-[11px] text-[#9B9994] uppercase tracking-wide font-medium mb-4">Question</p>
                    <p className="text-center text-[#1A1917] font-semibold text-lg leading-relaxed">{card.front}</p>
                    <p className="text-[11px] text-[#D4D0C8] mt-6">Click to reveal answer</p>
                  </div>
                  {/* Back */}
                  <div className="flip-card-back bg-[#F5F3FF] rounded-2xl border border-[#8B5CF6]/20 shadow-md flex flex-col items-center justify-center p-8 h-full">
                    <p className="text-[11px] text-[#8B5CF6] uppercase tracking-wide font-medium mb-4">Answer</p>
                    <p className="text-center text-[#1A1917] text-sm leading-relaxed">{card.back}</p>
                    {/* Next review preview */}
                    <div className="mt-4 flex items-center gap-1 text-[10px] text-[#9B9994]">
                      <Calendar size={9} />
                      <span>
                        Last ease: {getOrInitCard(srs, card.id).easeFactor.toFixed(1)} ·
                        Rep {getOrInitCard(srs, card.id).repetitions}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Rating buttons */}
              {flipped && (
                <div className="flex gap-3 animate-fade-in-up">
                  {(['again', 'hard', 'good', 'easy'] as const).map(r => {
                    const preview = sm2(getOrInitCard(srs, card.id), QUALITY_MAP[r]);
                    const days = preview.interval;
                    return (
                      <button
                        key={r}
                        onClick={() => rate(r)}
                        className="flex flex-col items-center px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:scale-105 active:scale-95 shadow-sm capitalize"
                        style={{ backgroundColor: RATING_COLORS[r] }}
                      >
                        <span>{r}</span>
                        <span className="text-[9px] opacity-80 font-normal mt-0.5">
                          {r === 'again' ? 'today' : days === 1 ? '1 day' : `${days} days`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {!flipped && (
                <p className="text-xs text-[#D4D0C8]">Click the card to reveal, then rate your recall</p>
              )}
            </>
          ) : (
            <div className="w-full max-w-xl h-48 bg-white rounded-2xl border border-[#E8E5DF] flex flex-col items-center justify-center gap-2">
              <BookOpen size={24} className="text-[#D4D0C8]" />
              <p className="text-[#9B9994] text-sm">
                {mode === 'review' ? 'No cards due today! Great work.' : 'No cards in this deck yet'}
              </p>
              {mode === 'review' && (
                <button
                  onClick={() => { setMode('study'); setCardIndex(0); }}
                  className="mt-1 text-xs text-[#5B4EFF] font-semibold hover:underline"
                >
                  Study all cards instead
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Right sidebar ─────────────────────────────────────────────── */}
        <div className="w-56 flex-shrink-0 border-l border-[#E8E5DF] bg-[#F3F1ED] p-4 flex flex-col gap-4">
          <div className="bg-white rounded-xl border border-[#E8E5DF] p-3">
            <h3 className="text-xs font-semibold text-[#1A1917] mb-3">Session</h3>
            <div className="flex flex-col gap-2">
              <div className="flex justify-between">
                <span className="text-[11px] text-[#9B9994]">Reviewed</span>
                <span className="text-[11px] font-bold text-[#1A1917]">{reviewed}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[11px] text-[#9B9994]">Accuracy</span>
                <span className="text-[11px] font-bold text-[#22C55E]">
                  {reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[11px] text-[#9B9994]">Due today</span>
                <span className="text-[11px] font-bold text-[#5B4EFF]">{dueCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[11px] text-[#9B9994]">Due tomorrow</span>
                <span className="text-[11px] font-bold text-[#1A1917]">{dueTomorrow}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E8E5DF] p-3">
            <h3 className="text-xs font-semibold text-[#1A1917] mb-2">Deck Progress</h3>
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9B9994]">Mastered</span>
                <span className="font-bold text-[#22C55E] flex items-center gap-1">
                  <Flame size={9} />{masteredCount}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9B9994]">Learning</span>
                <span className="font-bold text-[#F59E0B]">
                  {allDeckCards.length - masteredCount - dueCount}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9B9994]">Total cards</span>
                <span className="font-bold text-[#1A1917]">{allDeckCards.length}</span>
              </div>
            </div>
            {/* Progress bar */}
            <div className="mt-2 h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#22C55E] rounded-full transition-all"
                style={{ width: `${allDeckCards.length > 0 ? (masteredCount / allDeckCards.length) * 100 : 0}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E8E5DF] p-3">
            <h3 className="text-xs font-semibold text-[#1A1917] mb-2">Study Agent</h3>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
              <p className="text-[10px] text-[#9B9994]">Scheduling future cards</p>
            </div>
            <p className="text-xs font-semibold text-[#6366F1] mt-1.5">SM-2 algorithm active</p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
