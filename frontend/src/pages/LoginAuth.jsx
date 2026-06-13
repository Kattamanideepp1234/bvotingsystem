import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Vote, AlertCircle } from 'lucide-react';
import { useVoting } from '../context/useVoting';

export function LoginAuth() {
  const [mode, setMode] = useState('login');
  const [voterId, setVoterId] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [identityNumber, setIdentityNumber] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, registerVoter } = useVoting();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!voterId || !password) {
      setError('Please enter both required fields.');
      return;
    }

    if (
      mode === 'register' &&
      (!name || !email || !address || !dateOfBirth || !identityNumber)
    ) {
      setError('Please complete all registration fields.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'login') {
        await login(voterId, password);
        navigate('/voting');
      } else {
        const data = await registerVoter({
          voterId,
          password,
          name,
          email,
          address,
          dateOfBirth,
          identityNumber,
        });
        setSuccess('Registration submitted. Verify your email before logging in.');
        navigate('/verify-contacts', {
          state: {
            voterId,
            verification: data.verification || {},
            emailTargetPreview: data.verification?.email?.targetPreview || '',
            emailCodePreview: data.verification?.email?.codePreview || '',
          },
        });
      }
    } catch (submitError) {
      setError(
        submitError.message ||
          (mode === 'login' ? 'Login failed.' : 'Registration failed.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto flex items-center justify-center rounded-full bg-slate-200 mb-4">
            <Vote className="w-8 h-8 text-slate-700" />
          </div>
          <h2 className="text-3xl font-semibold text-slate-950">
            {mode === 'login' ? 'Welcome back' : 'Register to vote'}
          </h2>
          <p className="text-slate-500 text-sm mt-1">
            {mode === 'login'
              ? 'Enter your voter credentials to continue'
              : 'Submit your details for admin verification'}
          </p>
        </div>

        <div className="bg-slate-100 border border-slate-200 rounded-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <input
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
                {/* Phone removed - email-only verification */}
                <input
                  type="text"
                  placeholder="Address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
                <input
                  type="text"
                  placeholder="Government ID / Identity Number"
                  value={identityNumber}
                  onChange={(event) => setIdentityNumber(event.target.value)}
                  className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </>
            )}

            <input
              type="text"
              placeholder="Voter ID"
              value={voterId}
              onChange={(event) => setVoterId(event.target.value)}
              className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full px-4 py-3 bg-slate-200 border border-slate-200 rounded-lg text-slate-950 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />

            {error && (
              <div className="flex items-center gap-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {success && <div className="text-sm text-emerald-300">{success}</div>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-white text-black py-3 rounded-lg font-semibold hover:bg-gray-200 transition disabled:opacity-70"
            >
              {isSubmitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Submitting...'
                : mode === 'login'
                  ? 'Login'
                  : 'Register'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setMode((current) => (current === 'login' ? 'register' : 'login'));
              setError('');
              setSuccess('');
            }}
            className="mt-4 w-full text-sm text-cyan-300 hover:text-cyan-700"
          >
            {mode === 'login'
              ? 'First time here? Register for approval'
              : 'Already approved? Back to login'}
          </button>

          <div className="mt-6 text-xs text-slate-700 text-center">
            Demo voter: VOTER001 / pass123
            <br />
            Demo admin: ADMIN001 / admin123
          </div>
        </div>

        <div className="text-center mt-6">
          <button
            onClick={() => navigate('/')}
            className="text-slate-700 text-sm hover:text-slate-950"
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}
