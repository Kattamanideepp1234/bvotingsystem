import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useVoting } from '../context/useVoting';
import Image from './votingimage.png';

const defaultRegisterForm = {
  name: '',
  email: '',
  phone: '',
  address: '',
  dateOfBirth: '',
  identityNumber: '',
};

export function Login() {
  const [mode, setMode] = useState('login');
  const [voterId, setVoterId] = useState('');
  const [password, setPassword] = useState('');
  const [registerForm, setRegisterForm] = useState(defaultRegisterForm);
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
      setError('Please enter both voter ID and password.');
      return;
    }

    if (
      mode === 'register' &&
      (!registerForm.name ||
        !registerForm.email ||
        !registerForm.address ||
        !registerForm.dateOfBirth ||
        !registerForm.identityNumber)
    ) {
      setError('Please complete all registration fields.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'login') {
        const voter = await login(voterId, password);
        navigate(voter.role === 'admin' ? '/admin' : '/voting');
        return;
      }

      const data = await registerVoter({
        voterId,
        password,
          ...registerForm,
      });

      setSuccess(data.message || 'Registration submitted successfully.');
      navigate('/verify-contacts', {
        state: {
          voterId,
          verification: data.verification || {},
          emailTargetPreview: data.verification?.email?.targetPreview || '',
          emailCodePreview: data.verification?.email?.codePreview || '',
        },
      });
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
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-gray-950 to-black px-4 text-white flex items-center">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-8 items-center">

        {/* Left hero image / illustration */}
        <div className="hidden md:block">
          <div className="relative rounded-3xl overflow-hidden shadow-xl">
            <img
              src={Image}
              alt="Voting" 
              className="w-full h-[560px] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-8">
              <div>
                <h2 className="text-3xl font-bold">Participate. Be Heard.</h2>
                <p className="mt-2 text-gray-300 max-w-xs">Secure, anonymous voting — track your vote on-chain with confidence.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right card: login/register form */}
        <div className="w-full">
          <div className="w-full rounded-2xl border border-gray-800 bg-gray-900 p-8 shadow-lg">
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <svg className="w-10 h-10 text-cyan-300 flex-shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <use href="/icons.svg#github-icon" />
                </svg>
                <div>
                  <h1 className="text-2xl font-semibold">{mode === 'login' ? 'Welcome Back' : 'Create Account'}</h1>
                  <p className="text-xs text-gray-400">{mode === 'login' ? 'Sign in to cast your vote' : 'Register to participate'}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMode((current) => (current === 'login' ? 'register' : 'login'));
                  setError('');
                  setSuccess('');
                }}
                className="text-sm text-cyan-300 hover:text-cyan-200"
              >
                {mode === 'login' ? 'Register' : 'Login'}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <input
                  type="text"
                  placeholder="Full name"
                  value={registerForm.name}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={registerForm.email}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500"
                />
                <input
                  type="tel"
                  placeholder="Phone number (optional)"
                  value={registerForm.phone}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500"
                />
                <input
                  type="text"
                  placeholder="Address"
                  value={registerForm.address}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      address: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500"
                />
                <input
                  type="date"
                  value={registerForm.dateOfBirth}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      dateOfBirth: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none"
                />
                <input
                  type="text"
                  placeholder="Identity number"
                  value={registerForm.identityNumber}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      identityNumber: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500"
                />
              </>
            )}

            <input
              type="text"
              placeholder="Voter ID"
              value={voterId}
              onChange={(event) => setVoterId(event.target.value)}
              className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500 focus:ring-2 focus:ring-cyan-400"
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none placeholder:text-gray-500 focus:ring-2 focus:ring-cyan-400"
            />

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 font-semibold text-black hover:from-cyan-500 hover:to-blue-600 disabled:opacity-70 shadow-md"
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
    
            <div className="mt-4 flex items-center justify-between text-sm text-gray-400">
              <button type="button" onClick={() => navigate('/')} className="hover:text-white">Back to home</button>
              <div>
                <a href="#" className="text-cyan-300 hover:underline">Forgot password?</a>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
