'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Save, User, Building2, BookOpen, Phone, FileText, Camera, Check, AlertCircle, Radio, X, Plus } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';
import { createClient } from '@/lib/supabase';
import { useProfileBroadcast } from '@/hooks/useProfileBroadcast';

const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate', 'PhD'];
const DEGREE_OPTIONS = ['B.Tech', 'B.E.', 'B.Sc.', 'BCA', 'M.Tech', 'M.Sc.', 'MBA', 'MCA', 'PhD', 'Other'];
const ROLES = ['student', 'teacher', 'club'] as const;

export default function ProfileEditPage() {
  const router = useRouter();
  const user = useUser();

  const [form, setForm] = useState({
    name: '',
    email: '',
    institution: '',
    role: 'student',
    bio: '',
    year: '',
    degree: '',
    phone: '',
    linkedin: '',
    github: '',
    age: '',
    subjects: [] as string[],
    achievements: [] as string[],
  });
  const [subjectInput, setSubjectInput] = useState('');
  const [achievementInput, setAchievementInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const { broadcast, broadcasting, lastBroadcast } = useProfileBroadcast();

  // Populate form from user state
  useEffect(() => {
    const profileRaw = localStorage.getItem('arc_profile');
    const profile = profileRaw ? JSON.parse(profileRaw) : {};
    setForm({
      name: user.name || '',
      email: user.email || '',
      institution: user.institution || profile.university || '',
      role: user.role || 'student',
      bio: profile.bio || '',
      year: profile.year || '',
      degree: profile.degree || '',
      phone: profile.phone || '',
      linkedin: profile.linkedin || '',
      github: profile.github || '',
      age: profile.age || '',
      subjects: Array.isArray(profile.subjects) ? profile.subjects : [],
      achievements: Array.isArray(profile.achievements) ? profile.achievements : [],
    });
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setError('');
    setSaving(true);

    try {
      // Update arc_user
      const existingRaw = localStorage.getItem('arc_user');
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      const initials = form.name.split(' ').filter(Boolean).map((w: string) => w[0].toUpperCase()).slice(0, 2).join('');
      const updatedUser = {
        ...existing,
        name: form.name.trim(),
        email: form.email.trim(),
        institution: form.institution.trim(),
        role: form.role,
        initials,
      };
      localStorage.setItem('arc_user', JSON.stringify(updatedUser));

      // Update arc_profile (extended fields)
      const existingProfile = JSON.parse(localStorage.getItem('arc_profile') || '{}');
      const updatedProfile = {
        ...existingProfile,
        name: form.name.trim(),
        university: form.institution.trim(),
        bio: form.bio.trim(),
        year: form.year,
        degree: form.degree,
        phone: form.phone.trim(),
        linkedin: form.linkedin.trim(),
        github: form.github.trim(),
        age: form.age.trim(),
        subjects: form.subjects,
        achievements: form.achievements,
        goals: (existingProfile.goals ?? ''),
      };
      localStorage.setItem('arc_profile', JSON.stringify(updatedProfile));

      // Sync to Supabase if configured
      try {
        const supabase = createClient();
        const { data: { user: sbUser } } = await supabase.auth.getUser();
        if (sbUser) {
          await supabase.auth.updateUser({
            data: {
              name: form.name.trim(),
              institution: form.institution.trim(),
              role: form.role,
              bio: form.bio.trim(),
              year: form.year,
              degree: form.degree,
            },
          });
          // Also update profiles table if it exists
          await supabase.from('profiles').upsert({
            id: sbUser.id,
            name: form.name.trim(),
            email: form.email.trim(),
            institution: form.institution.trim(),
            role: form.role,
            bio: form.bio.trim(),
          });
        }
      } catch { /* Supabase optional */ }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError('Failed to save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const set = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (saved) setSaved(false);
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1917]">Edit Profile</h1>
            <p className="text-sm text-[#9B9994] mt-1">
              Update your personal information and preferences
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={broadcasting}
              onClick={() => broadcast({ name: form.name, institution: form.institution, role: form.role, openToWork: true })}
              title={lastBroadcast ? `Last broadcast: ${lastBroadcast.toLocaleTimeString()}` : 'Broadcast profile to ARC MATCH'}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm text-[#22C55E] bg-[#22C55E]/10 hover:bg-[#22C55E]/20 transition-colors disabled:opacity-60"
            >
              <Radio size={14} />
              {broadcasting ? 'Broadcasting…' : lastBroadcast ? 'Broadcast ✓' : 'Broadcast'}
            </button>
            <button
              form="profile-form"
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#5B4EFF] hover:bg-[#4840D4] transition-colors shadow-sm disabled:opacity-60"
            >
              {saved ? <Check size={14} /> : <Save size={14} />}
              {saving ? 'Saving…' : saved ? 'Saved!' : 'Save changes'}
            </button>
          </div>
        </div>

        {/* Avatar preview */}
        <div className="flex items-center gap-5 bg-white border border-[#E8E5DF] rounded-2xl p-5 mb-6 shadow-sm">
          <div className="relative">
            <div className="w-18 h-18 w-[72px] h-[72px] rounded-full bg-gradient-to-br from-[#5B4EFF] to-[#A855F7] flex items-center justify-center text-white text-2xl font-bold select-none">
              {user.initials || '?'}
            </div>
            <button
              type="button"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border border-[#E8E5DF] flex items-center justify-center shadow-sm hover:bg-[#F0EEE9] transition-colors"
              title="Change avatar (coming soon)"
            >
              <Camera size={12} className="text-[#6B6860]" />
            </button>
          </div>
          <div>
            <p className="font-semibold text-[#1A1917]">{form.name || 'Your Name'}</p>
            <p className="text-sm text-[#9B9994] mt-0.5">{form.institution || 'Institution not set'}</p>
            <p className="text-xs text-[#9B9994] mt-1 capitalize">{form.role}</p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-[#FEE2E2] border border-[#EF4444]/20 text-[#EF4444] text-sm px-4 py-3 rounded-xl mb-5">
            <AlertCircle size={14} />
            {error}
          </div>
        )}

        {saved && (
          <div className="flex items-center gap-2 bg-[#DCFCE7] border border-[#22C55E]/20 text-[#22C55E] text-sm px-4 py-3 rounded-xl mb-5">
            <Check size={14} />
            Profile updated successfully!
          </div>
        )}

        <form id="profile-form" onSubmit={handleSave} className="flex flex-col gap-5">
          {/* Basic Info */}
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-[#1A1917] mb-4 flex items-center gap-2">
              <User size={14} className="text-[#5B4EFF]" /> Basic Information
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Full Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => set('name', e.target.value)}
                  placeholder="e.g. Viraj Shah"
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
              </div>
              <div className="col-span-2">
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => set('email', e.target.value)}
                  placeholder="you@example.com"
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Role</label>
                <select
                  value={form.role}
                  onChange={e => set('role', e.target.value)}
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] outline-none focus:border-[#5B4EFF] transition-all bg-white capitalize"
                >
                  {ROLES.map(r => (
                    <option key={r} value={r} className="capitalize">{r === 'club' ? 'Club Leader' : r.charAt(0).toUpperCase() + r.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Phone</label>
                <div className="relative">
                  <Phone size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B9994]" />
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={e => set('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full text-sm border border-[#E8E5DF] rounded-xl pl-8 pr-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Academic Info */}
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-[#1A1917] mb-4 flex items-center gap-2">
              <Building2 size={14} className="text-[#5B4EFF]" /> Academic Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Institution</label>
                <input
                  type="text"
                  value={form.institution}
                  onChange={e => set('institution', e.target.value)}
                  placeholder="e.g. BITS Pilani"
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Degree</label>
                <select
                  value={form.degree}
                  onChange={e => set('degree', e.target.value)}
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] outline-none focus:border-[#5B4EFF] transition-all bg-white"
                >
                  <option value="">Select degree</option>
                  {DEGREE_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Year</label>
                <select
                  value={form.year}
                  onChange={e => set('year', e.target.value)}
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] outline-none focus:border-[#5B4EFF] transition-all bg-white"
                >
                  <option value="">Select year</option>
                  {YEAR_OPTIONS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>

            {/* Age */}
            <div className="mt-4">
              <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Age</label>
              <input
                type="number"
                min="14"
                max="60"
                value={form.age}
                onChange={e => set('age', e.target.value)}
                placeholder="e.g. 21"
                className="w-32 text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
              />
            </div>

            {/* Subjects */}
            <div className="mt-4">
              <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Current Subjects</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {form.subjects.map((s, idx) => (
                  <span key={idx} className="flex items-center gap-1 bg-[#EEF2FF] text-[#5B4EFF] text-xs font-medium px-2.5 py-1 rounded-lg">
                    {s}
                    <button type="button" onClick={() => setForm(f => ({ ...f, subjects: f.subjects.filter((_, i) => i !== idx) }))}>
                      <X size={10} className="text-[#5B4EFF]/60 hover:text-[#5B4EFF]" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={subjectInput}
                  onChange={e => setSubjectInput(e.target.value)}
                  onKeyDown={e => {
                    if ((e.key === 'Enter' || e.key === ',') && subjectInput.trim()) {
                      e.preventDefault();
                      const val = subjectInput.trim().replace(/,$/, '');
                      if (val && !form.subjects.includes(val)) setForm(f => ({ ...f, subjects: [...f.subjects, val] }));
                      setSubjectInput('');
                    }
                  }}
                  placeholder="Type a subject and press Enter"
                  className="flex-1 text-sm border border-[#E8E5DF] rounded-xl px-3 py-2 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = subjectInput.trim();
                    if (val && !form.subjects.includes(val)) setForm(f => ({ ...f, subjects: [...f.subjects, val] }));
                    setSubjectInput('');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#5B4EFF]/10 text-[#5B4EFF] hover:bg-[#5B4EFF]/20 transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Achievements */}
            <div className="mt-4">
              <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">Achievements</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {form.achievements.map((a, idx) => (
                  <span key={idx} className="flex items-center gap-1 bg-[#F0FDF4] text-[#16A34A] text-xs font-medium px-2.5 py-1 rounded-lg">
                    {a}
                    <button type="button" onClick={() => setForm(f => ({ ...f, achievements: f.achievements.filter((_, i) => i !== idx) }))}>
                      <X size={10} className="text-[#16A34A]/60 hover:text-[#16A34A]" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={achievementInput}
                  onChange={e => setAchievementInput(e.target.value)}
                  onKeyDown={e => {
                    if ((e.key === 'Enter' || e.key === ',') && achievementInput.trim()) {
                      e.preventDefault();
                      const val = achievementInput.trim().replace(/,$/, '');
                      if (val && !form.achievements.includes(val)) setForm(f => ({ ...f, achievements: [...f.achievements, val] }));
                      setAchievementInput('');
                    }
                  }}
                  placeholder="e.g. Dean's List 2025, Won hackathon"
                  className="flex-1 text-sm border border-[#E8E5DF] rounded-xl px-3 py-2 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = achievementInput.trim();
                    if (val && !form.achievements.includes(val)) setForm(f => ({ ...f, achievements: [...f.achievements, val] }));
                    setAchievementInput('');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20 transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Bio */}
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-[#1A1917] mb-4 flex items-center gap-2">
              <FileText size={14} className="text-[#5B4EFF]" /> About You
            </h2>
            <textarea
              value={form.bio}
              onChange={e => set('bio', e.target.value)}
              placeholder="Tell ARC a bit about your academic interests, projects, and goals. This helps your agents personalize their recommendations."
              rows={4}
              maxLength={500}
              className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white resize-none"
            />
            <p className="text-right text-[10px] text-[#D4D0C8] mt-1">{form.bio.length}/500</p>
          </div>

          {/* Links */}
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-[#1A1917] mb-4 flex items-center gap-2">
              <BookOpen size={14} className="text-[#5B4EFF]" /> Professional Links
            </h2>
            <div className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">LinkedIn</label>
                <input
                  type="url"
                  value={form.linkedin}
                  onChange={e => set('linkedin', e.target.value)}
                  placeholder="https://linkedin.com/in/your-handle"
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#4A4845] mb-1.5 block">GitHub</label>
                <input
                  type="url"
                  value={form.github}
                  onChange={e => set('github', e.target.value)}
                  placeholder="https://github.com/your-username"
                  className="w-full text-sm border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-[#1A1917] placeholder-[#D4D0C8] outline-none focus:border-[#5B4EFF] focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all bg-white"
                />
              </div>
            </div>
          </div>

          {/* Danger zone */}
          <div className="bg-white border border-[#EF4444]/20 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-[#EF4444] mb-3">Danger Zone</h2>
            <p className="text-xs text-[#9B9994] mb-3">
              Permanently delete your ARC account and all associated data. This action cannot be undone.
            </p>
            <button
              type="button"
              className="px-4 py-2 rounded-xl border border-[#EF4444]/40 text-[#EF4444] text-xs font-semibold hover:bg-[#FEE2E2] transition-colors"
            >
              Delete account
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
