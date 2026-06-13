import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  RefreshCcw,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { useVoting } from '../context/useVoting';

export function VerifyAccount() {
  const { confirmVerificationCode, requestVerificationCode } = useVoting();
  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state || {};

  const [voterId, setVoterId] = useState(locationState.voterId || '');
  // Do not prefill OTP inputs from navigation state — require the user to enter codes manually
  const [emailCode, setEmailCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verificationInfo, setVerificationInfo] = useState({
    email: locationState.verification?.email || {
      targetPreview: locationState.emailTargetPreview || '',
      codePreview: locationState.emailCodePreview || '',
      expiresAt: null,
      sent: false,
    },
  });

  useEffect(() => {
    if (locationState.voterId) {
      setVoterId(locationState.voterId);
    }
  }, [locationState.emailCodePreview, locationState.voterId]);

  const handleRequestCode = async () => {
    if (!voterId.trim()) {
      setError('Enter your voter ID first.');
      return;
    }

    setError('');
    setMessage('');
    setIsSubmitting(true);

    try {
      const data = await requestVerificationCode({ voterIdOrEmail: voterId.trim() });
      setVerificationInfo({
        email: data.verification?.email || {
          targetPreview: '',
          codePreview: '',
          expiresAt: null,
          sent: false,
        },
      });
      // Intentionally do not autofill OTP inputs. We keep the previews in `verificationInfo` only.
      setMessage(data.message || 'Verification OTPs sent.');
    } catch (submitError) {
      setError(submitError.message || 'Unable to request OTPs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!voterId.trim() || !emailCode.trim()) {
      setError('Enter your voter ID and the email OTP.');
      return;
    }

    setError('');
    setMessage('');
    setIsSubmitting(true);

    try {
      const data = await confirmVerificationCode({
        voterId: voterId.trim(),
        emailCode: emailCode.trim(),
      });
      setMessage(data.message || 'Account verified successfully.');
      setTimeout(() => navigate('/login'), 1200);
    } catch (submitError) {
      setError(submitError.message || 'Unable to verify your account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050816] px-4 py-8 text-white">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute left-[-8rem] top-[-6rem] h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="absolute right-[-6rem] top-[10rem] h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-3xl">
        <div className="mb-6">
          <BackButton label="Back" />
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-slate-950/80 p-6 shadow-2xl shadow-black/40 backdrop-blur xl:p-8">
          <div className="flex items-start gap-4">
            <div className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10">
              <ShieldCheck className="h-7 w-7 text-cyan-200" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/70">
                Account verification
              </p>
              <h1 className="mt-2 text-3xl font-semibold">Confirm your email</h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                Enter the OTP we generated for your email. Verification keeps new accounts tied to real contact points before the admin approval step.
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Email OTP</p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium">
                <Mail className="h-4 w-4 text-cyan-300" />
                <span>Verify your email inbox</span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Email Destination</p>
              <p className="mt-3 break-all text-sm font-medium text-slate-200">
                {verificationInfo.email.targetPreview || 'Enter your voter ID to request an OTP'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div className="grid gap-4 md:grid-cols-[1fr_220px]">
              <input
                type="text"
                value={voterId}
                onChange={(event) => setVoterId(event.target.value)}
                placeholder="Voter ID"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40 focus:bg-white/10"
              />
              <button
                type="button"
                onClick={handleRequestCode}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-300/20 bg-cyan-400/10 px-4 py-3 font-medium text-cyan-100 transition hover:bg-cyan-400/15 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <RefreshCcw className="h-4 w-4" />
                Request OTPs
              </button>
            </div>

            <div>
              <input
                type="text"
                value={emailCode}
                onChange={(event) => setEmailCode(event.target.value)}
                placeholder="6-digit email OTP"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40 focus:bg-white/10"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 font-semibold text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <KeyRound className="h-4 w-4" />
              Verify email OTP
            </button>
          </form>

          {message && (
            <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              {message}
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
            <p>After both OTPs are verified, you can return to login and continue the approval flow.</p>
            <Link to="/login" className="text-cyan-300 transition hover:text-cyan-200">
              Go to login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
