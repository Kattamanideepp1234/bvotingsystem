import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVoting } from '../context/useVoting';
import { BarChart3, Check, LogOut } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import placeholderImage from './votingimage.png';

export function Voting() {
  const {
    isAuthenticated,
    currentVoter,
    candidates,
    activeElections,
    selectableElections,
    selectedElectionId,
    selectedElection,
    selectedElectionHasVoted,
    selectElection,
    castVote,
    logout,
    authLoading,
    dataLoading,
  } = useVoting();

  const navigate = useNavigate();
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [error, setError] = useState('');
  const selectedElectionStatus = selectedElection?.status;
  const canViewResults = selectedElectionHasVoted;

  useEffect(() => {
    if (!authLoading && !isAuthenticated) navigate('/login');
  }, [authLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (currentVoter?.role === 'admin') navigate('/admin');
  }, [currentVoter, navigate]);

  const canVoteInSelectedElection = selectedElectionStatus === 'active' && !selectedElectionHasVoted;

  const handleVoteClick = (id) => {
    setSelectedCandidate(id);
    setShowConfirm(true);
  };

  const handleConfirm = async () => {
    if (!selectedCandidate) return;

    setSubmittingVote(true);
    setError('');

    try {
      await castVote(selectedCandidate);
      navigate('/success');
    } catch (submitError) {
      setError(submitError.message || 'Unable to cast vote.');
      setShowConfirm(false);
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (authLoading || dataLoading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        Loading election data...
      </div>
    );
  }

  if (!isAuthenticated || !currentVoter) return null;
  if (currentVoter.role === 'admin') return null;

  return (
    <div className="min-h-screen bg-gray-950 text-white">

      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-4 flex justify-between items-center">
        <BackButton label="Back" />
        <div>
          <h1 className="text-xl font-semibold">Cast Your Vote</h1>
          <p className="text-xs text-gray-500">
            {currentVoter.name} ({currentVoter.voterId})
          </p>
          {selectedElection && (
            <p className="mt-1 text-xs text-cyan-300">
              Voting in: {selectedElection.name}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleLogout}
            className="text-sm bg-gray-800 px-3 py-1.5 rounded hover:bg-gray-700 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 py-10">
        {activeElections.length > 0 && (
          <div className="mb-8 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-300">
              Active election
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-white">
              {activeElections[0].name}
            </h2>
            {activeElections[0].description && (
              <p className="mt-2 text-sm text-gray-300">
                {activeElections[0].description}
              </p>
            )}
          </div>
        )}
      </div>
      <div className="max-w-6xl mx-auto px-6 py-10">

        {selectableElections.length > 1 && (
          <div className="mb-8 rounded-2xl border border-gray-800 bg-gray-900 p-4">
            <label className="mb-2 block text-sm font-medium text-gray-300">
              Switch election
            </label>
            <select
              value={selectedElectionId || ''}
              onChange={(event) => selectElection(event.target.value)}
              className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white"
            >
              {selectableElections.map((election) => (
                <option key={election.id} value={election.id}>
                  {election.name} ({election.status})
                </option>
              ))}
            </select>
          </div>
        )}

        <p className="text-gray-400 mb-8 text-2xl font-bold">
          Select one candidate. Your vote will be stored in the database and
          hashed into the blockchain audit trail.
        </p>

        {selectedElectionHasVoted && (
          <div className="mb-6 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">You have already voted in this election.</p>
                <p className="text-xs text-emerald-100/80">
                  You can review the live results for this election anytime.
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate('/results')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-950 hover:bg-gray-100"
              >
                <BarChart3 className="h-4 w-4" />
                View results
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* Candidates */}
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6">
          {candidates.map((c) => (
            <div
              key={c.id}
              className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden hover:border-gray-700 transition"
            >
              <img
                src={c.photoUrl}
                alt={c.name}
                loading="lazy"
                className="w-full h-80 object-cover"
              />

              <div className="p-4">
                <h3 className="font-semibold">{c.name}</h3>
                <p className="text-gray-500 text-sm mb-3">
                  {c.party}
                </p>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleVoteClick(c.id)}
                    disabled={submittingVote || !canVoteInSelectedElection}
                    className="flex-1 bg-white text-black py-2 rounded-lg text-sm font-medium hover:bg-gray-200 transition disabled:opacity-70"
                  >
                    Vote
                  </button>

                  {canViewResults && (
                    <button
                      type="button"
                      onClick={() => navigate('/results')}
                      className="inline-flex items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20"
                      aria-label="View results"
                    >
                      <BarChart3 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>

      {/* Modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center px-4">

          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 w-full max-w-sm">

            <h3 className="text-lg font-semibold mb-4">
              Confirm your vote
            </h3>

            <p className="text-gray-400 text-sm mb-6">
              This action cannot be undone after it is written to the vote
              ledger.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 bg-gray-800 py-2 rounded hover:bg-gray-700"
              >
                Cancel
              </button>

              <button
                onClick={handleConfirm}
                disabled={submittingVote}
                className="flex-1 bg-white text-black py-2 rounded hover:bg-gray-200 flex items-center justify-center gap-1 disabled:opacity-70"
              >
                <Check className="w-4 h-4" />
                {submittingVote ? 'Submitting...' : 'Confirm'}
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
