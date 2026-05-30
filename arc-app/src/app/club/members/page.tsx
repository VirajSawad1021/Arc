'use client';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Search, Shield, Users, Star, Zap, UserPlus, X, Check, Mail } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';

const ROLES = ['Member', 'Technical Lead', 'Events Lead', 'Secretary', 'Treasurer', 'Vice President'] as const;
type Role = typeof ROLES[number];

const MEMBERS_INIT = [
  { id: 'm1', name: 'Viraj Sharma', year: '2nd Year · CSE', role: 'President', skills: ['ML', 'Python', 'Leadership'], joined: 'Jul 2024', active: true },
  { id: 'm2', name: 'Priya Menon', year: '3rd Year · CSE', role: 'Vice President', skills: ['Data Analysis', 'R', 'Viz'], joined: 'Aug 2023', active: true },
  { id: 'm3', name: 'Arjun Kapoor', year: '2nd Year · ECE', role: 'Technical Lead', skills: ['PyTorch', 'CV', 'C++'], joined: 'Sep 2024', active: true },
  { id: 'm4', name: 'Sana Shaikh', year: '1st Year · Math', role: 'Member', skills: ['Statistics', 'Pandas'], joined: 'Jan 2025', active: true },
  { id: 'm5', name: 'Rohan Das', year: '4th Year · CSE', role: 'Alumni Mentor', skills: ['Research', 'NLP'], joined: 'Aug 2022', active: false },
  { id: 'm6', name: 'Kavya Nair', year: '2nd Year · CSE', role: 'Events Lead', skills: ['Management', 'Design'], joined: 'Sep 2024', active: true },
];

const ROLE_COLOR: Record<string, { color: string; bg: string }> = {
  'President': { color: '#5B4EFF', bg: '#EEF2FF' },
  'Vice President': { color: '#A855F7', bg: '#F3E8FF' },
  'Technical Lead': { color: '#0EA5E9', bg: '#E0F2FE' },
  'Events Lead': { color: '#F59E0B', bg: '#FEF3C7' },
  'Alumni Mentor': { color: '#22C55E', bg: '#F0FDF4' },
  'Member': { color: '#9B9994', bg: '#F3F1ED' },
};

export default function ClubMembersPage() {
  const [members, setMembers] = useState(MEMBERS_INIT);
  const [search, setSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('Member');
  const [inviteMsg, setInviteMsg] = useState('');
  const [inviteSent, setInviteSent] = useState(false);

  function handleInvite() {
    if (!inviteEmail.trim()) return;
    setInviteSent(true);
    setTimeout(() => { setInviteSent(false); setInviteOpen(false); setInviteEmail(''); setInviteMsg(''); setInviteRole('Member'); }, 1800);
  }

  const shown = members.filter(m => !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.role.toLowerCase().includes(search.toLowerCase()));

  return (
    <AppLayout role="club">
      <div className="h-full overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-[#1A1917]">Members</h1>
            <p className="text-xs text-[#9B9994] mt-0.5">{members.filter(m => m.active).length} active · {members.filter(m => !m.active).length} alumni/inactive</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-white border border-[#E8E5DF] rounded-xl px-3 py-2 w-48 focus-within:border-[#5B4EFF]/50">
              <Search size={13} className="text-[#9B9994]" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members..." className="text-xs bg-transparent outline-none placeholder-[#D4D0C8] text-[#1A1917] flex-1" />
            </div>
            <Dialog.Root open={inviteOpen} onOpenChange={setInviteOpen}>
              <Dialog.Trigger asChild>
                <button className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#5B4EFF] rounded-xl px-3 py-2 hover:bg-[#4840D4] transition-colors">
                  <UserPlus size={12} /> Invite Member
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40 animate-in fade-in" />
                <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-in fade-in slide-in-from-bottom-4">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <Dialog.Title className="text-base font-bold text-[#1A1917]">Invite New Member</Dialog.Title>
                      <Dialog.Description className="text-xs text-[#9B9994] mt-0.5">Send an email invitation to join the club</Dialog.Description>
                    </div>
                    <Dialog.Close asChild><button className="text-[#9B9994] hover:text-[#1A1917]"><X size={16}/></button></Dialog.Close>
                  </div>
                  <div className="flex flex-col gap-3 mb-5">
                    <div>
                      <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Email Address *</label>
                      <div className="flex items-center gap-2 bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 focus-within:border-[#5B4EFF]/50">
                        <Mail size={12} className="text-[#9B9994] flex-shrink-0" />
                        <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="student@bits.ac.in" className="text-sm text-[#1A1917] bg-transparent outline-none placeholder-[#9B9994] flex-1"/>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Assign Role</label>
                      <div className="flex flex-wrap gap-1.5">
                        {ROLES.map(r => (
                          <button key={r} onClick={() => setInviteRole(r)} className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-colors ${ inviteRole === r ? 'border-[#5B4EFF] text-[#5B4EFF] bg-[#EEF2FF]' : 'border-[#E8E5DF] text-[#6B6860]' }`}>{r}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#4A4845] block mb-1.5">Personal Message (optional)</label>
                      <textarea value={inviteMsg} onChange={e => setInviteMsg(e.target.value)} rows={2} placeholder="Hi! We'd love to have you in the club..." className="w-full text-sm text-[#1A1917] bg-[#F9F8F6] border border-[#E8E5DF] rounded-xl px-3 py-2.5 outline-none focus:border-[#5B4EFF]/50 placeholder-[#9B9994] resize-none"/>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Dialog.Close asChild><button className="flex-1 text-xs font-medium border border-[#E8E5DF] text-[#6B6860] py-2.5 rounded-xl hover:bg-[#F3F1ED]">Cancel</button></Dialog.Close>
                    <button onClick={handleInvite} disabled={!inviteEmail.trim()} className={`flex-1 flex items-center justify-center gap-2 text-xs font-semibold py-2.5 rounded-xl transition-colors ${ inviteSent ? 'bg-[#22C55E] text-white' : 'bg-[#5B4EFF] text-white hover:bg-[#4840D4] disabled:opacity-40' }`}>
                      {inviteSent ? <><Check size={13}/> Invite Sent!</> : <><Mail size={13}/> Send Invite</>}
                    </button>
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {shown.map(member => {
            const cfg = ROLE_COLOR[member.role] || ROLE_COLOR.Member;
            return (
              <div key={member.id} className="bg-white border border-[#E8E5DF] rounded-2xl p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#5B4EFF]/20 to-[#A855F7]/20 flex items-center justify-center font-bold text-[#5B4EFF] text-base flex-shrink-0">
                    {member.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-[#1A1917] truncate">{member.name}</p>
                      {!member.active && <span className="text-[8px] text-[#9B9994] bg-[#F3F1ED] px-1.5 rounded-full">alumni</span>}
                    </div>
                    <p className="text-[10px] text-[#9B9994] mt-0.5">{member.year}</p>
                    <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full mt-1 inline-block" style={{ color: cfg.color, backgroundColor: cfg.bg }}>{member.role}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 mt-2.5">
                  {member.skills.map(s => <span key={s} className="text-[9px] px-1.5 py-0.5 bg-[#F3F1ED] text-[#6B6860] rounded">{s}</span>)}
                </div>
                <p className="text-[9px] text-[#D4D0C8] mt-2">Joined {member.joined}</p>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
