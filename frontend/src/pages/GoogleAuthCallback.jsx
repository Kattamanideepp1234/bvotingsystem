import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export function GoogleAuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    if (token) {
      try {
        localStorage.setItem('voting_app_token', token);
      } catch (e) {
        console.error('Unable to store token', e);
      }
      navigate('/voting');
    } else {
      navigate('/login');
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 flex items-center justify-center">
      Processing Google sign-in...
    </div>
  );
}
