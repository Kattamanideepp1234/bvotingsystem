import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVoting } from '../context/useVoting';
import { CheckCircle, BarChart3, Home } from 'lucide-react';
import { BackButton } from '../components/BackButton';

export function Success() {
  const {
    isAuthenticated,
    lastVoteBlock,
    verificationCode,
    lastVotedElectionId,
    selectedElection,
  } = useVoting();
  const navigate = useNavigate();
  const justVoted = lastVotedElectionId && selectedElection?.id === lastVotedElectionId;
  const canViewSuccess = Boolean(lastVotedElectionId);

  useEffect(() => {
    if (!isAuthenticated || !canViewSuccess) {
      navigate('/login');
    }
  }, [canViewSuccess, isAuthenticated, navigate]);

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4 text-white">
      <div className="fixed left-6 top-6">
        <BackButton label="Back" />
      </div>

      <div className="w-full max-w-md text-center">

        {/* Icon */}
        <div className="w-20 h-20 mx-auto flex items-center justify-center rounded-full bg-gray-800 mb-6">
          <CheckCircle className="w-10 h-10 text-green-400" />
        </div>

        {/* Title */}
        <h1 className="text-3xl font-semibold mb-2">
          {justVoted ? 'Vote Submitted' : 'Vote Submitted'}
        </h1>

        <p className="text-gray-400 mb-8">
          {justVoted
            ? 'Your vote has been recorded successfully.'
            : 'Your vote has been recorded successfully.'}
        </p>

        {/* Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6 text-left">

          <div className="space-y-4 text-sm">

            <div>
              <p className="font-medium text-white">
                Vote Recorded
              </p>
              <p className="text-gray-500">
                Your vote is securely stored.
              </p>
            </div>

            <div>
              <p className="font-medium text-white">
                One Vote Counted
              </p>
              <p className="text-gray-500">
                Each voter can vote only once.
              </p>
            </div>

            <div>
              <p className="font-medium text-white">
                Real-time Results
              </p>
              <p className="text-gray-500">
                You can view results instantly.
              </p>
            </div>

          </div>

        </div>

        {lastVoteBlock && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6 text-left">
            <p className="text-sm font-semibold mb-2">Blockchain Receipt</p>
            <p className="text-xs text-gray-400 mb-1">
              Block #{lastVoteBlock.blockIndex}
            </p>
            <p className="text-xs text-gray-500 break-all">
              {lastVoteBlock.blockHash}
            </p>
          </div>
        )}

        {verificationCode && (
          <div className="bg-gray-900 border border-cyan-500/30 rounded-xl p-4 mb-6 text-left">
            <p className="text-sm font-semibold mb-2">Anonymous Verification Code</p>
            <p className="text-xs text-gray-300">
              Use this code on the verify page to confirm your vote later without revealing your identity.
            </p>
            <p className="mt-3 break-all text-sm text-cyan-200">{verificationCode}</p>
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-3">

          <button
            onClick={() => navigate('/results')}
            className="flex-1 bg-white text-black py-2 rounded-lg text-sm font-medium hover:bg-gray-200 flex items-center justify-center gap-2"
          >
            <BarChart3 className="w-4 h-4" />
            Results
          </button>

          <button
            onClick={() => navigate('/')}
            className="flex-1 bg-gray-800 py-2 rounded-lg text-sm hover:bg-gray-700 flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            Home
          </button>

        </div>

      </div>
    </div>
  );
}
