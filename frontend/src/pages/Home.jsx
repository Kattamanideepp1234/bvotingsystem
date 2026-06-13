import { useNavigate } from 'react-router-dom';
import { Vote, Zap, Users, ShieldCheck, SearchCheck } from 'lucide-react';
import { BackButton } from '../components/BackButton';

export function Home() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col justify-center">

      

      <div className="max-w-6xl mx-auto px-6">

        {/* Header */}
        <div className="text-center mb-20">
          <div className="w-20 h-20 mx-auto flex items-center justify-center rounded-full bg-gray-800 border border-gray-700 mb-6">
            <Vote className="w-10 h-10 text-gray-200" />
          </div>

          <h1 className="text-5xl font-bold mb-4 tracking-tight">
            Secure Voting Platform
          </h1>

          <p className="text-gray-400 text-lg max-w-xl mx-auto">
            A modern, simple, and secure way to cast your vote online.
          </p>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-6 mb-16">

          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition">
            <Zap className="w-6 h-6 mb-3 text-blue-400" />
            <h3 className="font-semibold text-lg mb-2">Fast & Easy</h3>
            <p className="text-gray-400 text-sm">
              Vote instantly with a smooth and simple interface.
            </p>
          </div>

          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition">
            <Vote className="w-6 h-6 mb-3 text-green-400" />
            <h3 className="font-semibold text-lg mb-2">Secure Voting</h3>
            <p className="text-gray-400 text-sm">
              Your vote is private, encrypted, and protected.
            </p>
          </div>

          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition">
            <Users className="w-6 h-6 mb-3 text-purple-400" />
            <h3 className="font-semibold text-lg mb-2">Live Results</h3>
            <p className="text-gray-400 text-sm">
              Track results in real-time with transparency.
            </p>
          </div>

          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition">
            <ShieldCheck className="w-6 h-6 mb-3 text-cyan-400" />
            <h3 className="font-semibold text-lg mb-2">Security Logs</h3>
            <p className="text-gray-400 text-sm">
              Audit trails and suspicious login monitoring protect the platform.
            </p>
          </div>

          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition">
            <SearchCheck className="w-6 h-6 mb-3 text-emerald-400" />
            <h3 className="font-semibold text-lg mb-2">Anonymous Verify</h3>
            <p className="text-gray-400 text-sm">
              Confirm receipts later without exposing voter identity.
            </p>
          </div>

        </div>

        {/* CTA */}
        <div className="text-center">
          <button
            onClick={() => navigate('/login')}
            className="bg-white text-black px-8 py-3 rounded-lg font-semibold hover:bg-gray-200 transition"
          >
            Start Voting
          </button>

          <button
            onClick={() => navigate('/verify')}
            className="ml-3 border border-gray-700 px-8 py-3 rounded-lg font-semibold hover:bg-gray-900 transition"
          >
            Verify Receipt
          </button>

          <p className="text-gray-500 text-sm mt-4">
            Trusted by thousands of users
          </p>
        </div>

      </div>
    </div>
  );
}
