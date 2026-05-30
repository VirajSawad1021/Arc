'use client';
import { useState } from 'react';
import { CheckCircle2, Building, Mail, Upload, Shield, ChevronRight } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useUser } from '@/hooks/useUser';

type VerifyStep = 'info' | 'upload' | 'pending' | 'verified';

export default function VerifyInstitutionPage() {
  const { role, institution } = useUser();
  const [step, setStep] = useState<VerifyStep>('info');
  const [institutionName, setInstitutionName] = useState(institution ?? '');
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const roleLabel = role === 'teacher' ? 'Teacher' : role === 'club' ? 'Club Manager' : 'Verified User';

  const handleSubmit = async () => {
    if (!institutionName.trim() || !email.trim()) return;
    setSubmitted(true);
    // In production: POST /api/auth/verify-institution with institution + email + role
    try {
      await fetch('/api/auth/verify-institution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ institutionName, email, role }),
      });
    } catch { /* continue to pending even on error */ }
    setStep('pending');
  };

  return (
    <AppLayout>
      <div className="min-h-full bg-[#FAFAF8] flex items-start justify-center p-6">
        <div className="w-full max-w-md">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-12 h-12 rounded-2xl bg-[#5B4EFF] flex items-center justify-center mx-auto mb-4">
              <Shield size={22} className="text-white" />
            </div>
            <h1 className="text-xl font-bold text-[#1A1917]">Institution Verification</h1>
            <p className="text-sm text-[#9B9994] mt-1">
              Verify your {roleLabel.toLowerCase()} status to unlock full {role === 'teacher' ? 'classroom management' : 'club management'} features.
            </p>
          </div>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-2 mb-8">
            {(['info', 'upload', 'pending'] as VerifyStep[]).map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                  step === s ? 'bg-[#5B4EFF] text-white' :
                  ['pending', 'verified'].includes(step) && i < ['info', 'upload', 'pending'].indexOf(step) ? 'bg-[#22C55E] text-white' :
                  'bg-[#F0EEE9] text-[#9B9994]'
                }`}>
                  {i + 1}
                </div>
                {i < 2 && <div className={`w-8 h-0.5 rounded ${step !== 'info' && i === 0 ? 'bg-[#22C55E]' : step === 'pending' && i === 1 ? 'bg-[#22C55E]' : 'bg-[#E8E5DF]'}`} />}
              </div>
            ))}
          </div>

          {/* Content */}
          <div className="bg-white rounded-2xl border border-[#E8E5DF] shadow-sm p-6">
            {step === 'info' && (
              <div className="flex flex-col gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#1A1917] mb-1.5 flex items-center gap-1.5 block">
                    <Building size={12} /> Institution / Organisation Name
                  </label>
                  <input
                    value={institutionName}
                    onChange={e => setInstitutionName(e.target.value)}
                    placeholder="e.g. IIT Bombay"
                    className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-sm text-[#1A1917] outline-none focus:border-[#5B4EFF]/50 focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1A1917] mb-1.5 flex items-center gap-1.5 block">
                    <Mail size={12} /> Institutional Email (e.g. name@iitb.ac.in)
                  </label>
                  <input
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    type="email"
                    placeholder="your@institution.ac.in"
                    className="w-full border border-[#E8E5DF] rounded-xl px-3 py-2.5 text-sm text-[#1A1917] outline-none focus:border-[#5B4EFF]/50 focus:ring-1 focus:ring-[#5B4EFF]/20 transition-all"
                  />
                </div>
                <p className="text-[11px] text-[#9B9994] leading-relaxed">
                  {role === 'teacher'
                    ? 'We need your institution details to verify your faculty status. A confirmation will be sent to your institutional email.'
                    : 'We need your institution details to verify your club registration. Please ensure you\'re using an email associated with your club\'s institution.'}
                </p>
                <button
                  onClick={() => institutionName && email ? setStep('upload') : null}
                  disabled={!institutionName.trim() || !email.trim()}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5B4EFF] hover:bg-[#4B3EEF] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                >
                  Continue <ChevronRight size={14} />
                </button>
              </div>
            )}

            {step === 'upload' && (
              <div className="flex flex-col gap-4">
                <p className="text-sm font-semibold text-[#1A1917]">Upload Verification Document</p>
                <p className="text-[11px] text-[#9B9994] leading-relaxed">
                  {role === 'teacher'
                    ? 'Upload a copy of your faculty ID, appointment letter, or institutional email verification screenshot.'
                    : 'Upload your club registration certificate or a letter of authorisation from your student union.'}
                </p>
                <div className="border-2 border-dashed border-[#E8E5DF] rounded-xl p-8 flex flex-col items-center gap-3 hover:border-[#5B4EFF]/40 transition-colors cursor-pointer">
                  <Upload size={24} className="text-[#D4D0C8]" />
                  <p className="text-sm text-[#9B9994]">Click to upload or drag & drop</p>
                  <p className="text-[10px] text-[#D4D0C8]">PDF, PNG, JPG — max 5 MB</p>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setStep('info')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-[#6B6860] border border-[#E8E5DF] hover:bg-[#F3F1ED] transition-all">
                    Back
                  </button>
                  <button onClick={handleSubmit} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5B4EFF] hover:bg-[#4B3EEF] transition-all flex items-center justify-center gap-2">
                    {submitted ? 'Submitting…' : 'Submit for review'}
                  </button>
                </div>
              </div>
            )}

            {step === 'pending' && (
              <div className="flex flex-col items-center gap-4 py-4 text-center">
                <div className="w-14 h-14 rounded-full bg-[#FFFBEB] flex items-center justify-center">
                  <span className="text-3xl">⏳</span>
                </div>
                <h3 className="font-bold text-[#1A1917]">Verification Submitted</h3>
                <p className="text-sm text-[#6B6860] leading-relaxed max-w-xs">
                  Your request has been received. Our team will review it within <strong>24–48 hours</strong>.
                  You'll receive an email at <strong>{email}</strong> once verified.
                </p>
                <div className="w-full bg-[#FFFBEB] border border-[#F59E0B]/30 rounded-xl p-3 text-left">
                  <p className="text-[11px] text-[#92400E]">
                    While waiting, you have limited access to the platform. Full {roleLabel.toLowerCase()} features activate upon verification.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
