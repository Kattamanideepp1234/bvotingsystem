import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Moon, SunMedium } from 'lucide-react';
import { VotingProvider } from './context/VotingContext';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Voting } from './pages/Voting';
import { Success } from './pages/Success';
import { Results } from './pages/Results';
import { Admin } from './pages/Admin';
import { VerifyVote } from './pages/VerifyVote';
import { VerifyAccount } from './pages/VerifyAccount';
import { GoogleAuthCallback } from './pages/GoogleAuthCallback';

function App() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'dark';
    return window.localStorage.getItem('voting_theme') || 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('voting_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'));

  return (
    <Router>
      <VotingProvider>
        <div className="relative min-h-screen">
          <button
            type="button"
            onClick={toggleTheme}
            className="fixed bottom-4 right-4 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-slate-800/90 text-white shadow-xl shadow-black/30 transition hover:bg-slate-700/90 dark:bg-slate-200/90 dark:text-slate-950 dark:border-slate-300/20"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <SunMedium className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/voting" element={<Voting />} />
            <Route path="/success" element={<Success />} />
            <Route path="/results" element={<Results />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/verify" element={<VerifyVote />} />
            <Route path="/verify-account" element={<VerifyAccount />} />
            <Route path="/verify-contacts" element={<VerifyAccount />} />
            <Route path="/auth/google/success" element={<GoogleAuthCallback />} />
          </Routes>
        </div>
      </VotingProvider>
    </Router>
  );
}

export default App;
