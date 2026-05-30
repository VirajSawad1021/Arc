'use client';
import { useState } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Plus, Download, ArrowUpRight, ArrowDownLeft, Filter } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const BUDGET_STATS = [
  { label: 'Current Balance', value: '₹42,500', trend: null, color: '#5B4EFF' },
  { label: 'Total Income', value: '₹76,000', trend: '+12%', up: true, color: '#22C55E' },
  { label: 'Total Expenses', value: '₹33,500', trend: '+8%', up: false, color: '#EF4444' },
  { label: 'Events Budget Used', value: '₹18,200', trend: '3 events', up: null, color: '#F59E0B' },
];

const MONTHLY_DATA = [
  { month: 'Sep', income: 15000, expense: 6200 },
  { month: 'Oct', income: 12000, expense: 7800 },
  { month: 'Nov', income: 18000, expense: 9400 },
  { month: 'Dec', income: 10000, expense: 4100 },
  { month: 'Jan', income: 9000, expense: 3200 },
  { month: 'Feb', income: 12000, expense: 2800 },
];

const TRANSACTIONS = [
  { id: 't1', date: 'Feb 18', description: 'LLM Workshop — Food & Logistics', category: 'Events', amount: -4200, type: 'expense' },
  { id: 't2', date: 'Feb 15', description: 'Membership Fees — Feb batch (28 members)', category: 'Membership', amount: 14000, type: 'income' },
  { id: 't3', date: 'Feb 10', description: 'Printing — Workshop Materials', category: 'Admin', amount: -850, type: 'expense' },
  { id: 't4', date: 'Feb 5', description: 'Sponsorship — DataFest 2026 (TechCorp)', category: 'Sponsorship', amount: 25000, type: 'income' },
  { id: 't5', date: 'Jan 30', description: 'Speaker Honorarium — Industry Talk', category: 'Events', amount: -5000, type: 'expense' },
  { id: 't6', date: 'Jan 25', description: 'Certificate Printing — Dec Hackathon', category: 'Certificates', amount: -620, type: 'expense' },
  { id: 't7', date: 'Jan 20', description: 'University Grant — Academic Year 2025–26', category: 'Grant', amount: 12000, type: 'income' },
  { id: 't8', date: 'Jan 15', description: 'Cloud Credits (AWS) — Project Hosting', category: 'Tech', amount: -1400, type: 'expense' },
  { id: 't9', date: 'Jan 10', description: 'Registration Fees — Inter-college Hackathon', category: 'Events', amount: 5000, type: 'income' },
  { id: 't10', date: 'Jan 5', description: 'Venue Booking — Annual General Meeting', category: 'Admin', amount: -2100, type: 'expense' },
];

const CATEGORIES = ['All', 'Events', 'Membership', 'Sponsorship', 'Admin', 'Tech', 'Grant', 'Certificates'];

const CATEGORY_COLORS: Record<string, string> = {
  Events: '#5B4EFF', Membership: '#22C55E', Sponsorship: '#0EA5E9',
  Admin: '#F59E0B', Tech: '#8B5CF6', Grant: '#EC4899', Certificates: '#6B7280',
};

export default function ClubBudgetPage() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);

  const filtered = activeCategory === 'All'
    ? TRANSACTIONS
    : TRANSACTIONS.filter(t => t.category === activeCategory);

  return (
    <AppLayout role="club">
      <div className="h-full overflow-y-auto px-6 py-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Club Budget</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">Data Science Club · Spring 2026 financial overview</p>
          </div>
          <div className="flex gap-2">
            <button className="flex items-center gap-1.5 text-xs border border-[#E8E5DF] bg-white rounded-xl px-3 py-2 text-[#6B6860] hover:bg-[#F3F1ED]">
              <Download size={12} /> Export to Docs
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4]"
            >
              <Plus size={12} /> Add Transaction
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {BUDGET_STATS.map(s => (
            <div key={s.label} className="bg-white border border-[#E8E5DF] rounded-2xl px-4 py-3">
              <p className="text-[10px] text-[#9B9994] uppercase tracking-wide">{s.label}</p>
              <p className="text-2xl font-bold mt-1" style={{ color: s.color }}>{s.value}</p>
              {s.trend && (
                <div className="flex items-center gap-1 mt-0.5">
                  {s.up === true && <TrendingUp size={10} className="text-[#22C55E]" />}
                  {s.up === false && <TrendingDown size={10} className="text-[#EF4444]" />}
                  <span className={`text-[10px] font-medium ${s.up === true ? 'text-[#22C55E]' : s.up === false ? 'text-[#EF4444]' : 'text-[#9B9994]'}`}>
                    {s.trend}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 mb-5">
          {/* Monthly chart */}
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[#1A1917] mb-4">Income vs Expenses — Monthly</h2>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={MONTHLY_DATA} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EEE9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9B9994' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9B9994' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ fontSize: 11, borderRadius: 10, border: '1px solid #E8E5DF' }}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  formatter={((value: number) => [`₹${value.toLocaleString()}`, '']) as any}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="income" name="Income" fill="#22C55E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Category breakdown */}
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[#1A1917] mb-4">Expense Breakdown</h2>
            <div className="flex flex-col gap-2.5">
              {[
                { cat: 'Events', amount: 9200, total: 33500 },
                { cat: 'Admin', amount: 2950, total: 33500 },
                { cat: 'Tech', amount: 1400, total: 33500 },
                { cat: 'Certificates', amount: 620, total: 33500 },
                { cat: 'Sponsorship (Speaker)', amount: 5000, total: 33500 },
              ].map(({ cat, amount, total }) => (
                <div key={cat}>
                  <div className="flex justify-between mb-1">
                    <span className="text-[11px] text-[#6B6860]">{cat}</span>
                    <span className="text-[11px] font-semibold text-[#1A1917]">₹{amount.toLocaleString()}</span>
                  </div>
                  <div className="h-1.5 bg-[#F3F1ED] rounded-full">
                    <div
                      className="h-1.5 rounded-full"
                      style={{
                        width: `${(amount / total) * 100}%`,
                        backgroundColor: CATEGORY_COLORS[cat] ?? '#5B4EFF',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Transaction log */}
        <div className="bg-white border border-[#E8E5DF] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E5DF]">
            <h2 className="text-sm font-bold text-[#1A1917]">Transaction Log</h2>
            <div className="flex gap-1.5 flex-wrap">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-all ${
                    activeCategory === cat
                      ? 'bg-[#5B4EFF] text-white border-[#5B4EFF]'
                      : 'border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-[#F3F1ED]">
            {filtered.map(tx => (
              <div key={tx.id} className="flex items-center gap-4 px-5 py-3 hover:bg-[#FAFAF8] transition-colors">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${tx.type === 'income' ? 'bg-[#F0FDF4]' : 'bg-[#FEF2F2]'}`}>
                  {tx.type === 'income'
                    ? <ArrowDownLeft size={14} className="text-[#22C55E]" />
                    : <ArrowUpRight size={14} className="text-[#EF4444]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#1A1917] truncate">{tx.description}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[9px] text-[#9B9994]">{tx.date}</span>
                    <span
                      className="text-[9px] font-medium px-1.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: `${CATEGORY_COLORS[tx.category] ?? '#5B4EFF'}15`,
                        color: CATEGORY_COLORS[tx.category] ?? '#5B4EFF',
                      }}
                    >
                      {tx.category}
                    </span>
                  </div>
                </div>
                <span className={`text-sm font-bold flex-shrink-0 ${tx.type === 'income' ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                  {tx.type === 'income' ? '+' : ''}₹{Math.abs(tx.amount).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Add Transaction modal (simple inline) */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px]">
            <div className="bg-white rounded-2xl border border-[#E8E5DF] shadow-xl p-6 w-full max-w-md mx-4">
              <h2 className="text-base font-bold text-[#1A1917] mb-4">Add Transaction</h2>
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  {['income', 'expense'].map(t => (
                    <button key={t} className={`flex-1 py-2 rounded-xl text-xs font-semibold capitalize border transition-colors ${t === 'income' ? 'border-[#22C55E] bg-[#F0FDF4] text-[#22C55E]' : 'border-[#EF4444]/30 bg-[#FEF2F2] text-[#EF4444]'}`}>
                      {t === 'income' ? '+ Income' : '− Expense'}
                    </button>
                  ))}
                </div>
                <input className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#5B4EFF]/50" placeholder="Description" />
                <input type="number" className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#5B4EFF]/50" placeholder="Amount (₹)" />
                <select className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#5B4EFF]/50 text-[#6B6860]">
                  {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}
                </select>
                <input type="date" className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#5B4EFF]/50 text-[#6B6860]" />
              </div>
              <div className="flex justify-end gap-3 mt-5">
                <button onClick={() => setShowAddModal(false)} className="px-4 py-2 text-sm border border-[#E8E5DF] rounded-xl text-[#6B6860] hover:bg-[#F3F1ED]">Cancel</button>
                <button onClick={() => setShowAddModal(false)} className="px-4 py-2 text-sm font-semibold bg-[#5B4EFF] text-white rounded-xl hover:bg-[#4840D4]">Save</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
