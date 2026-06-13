import { useNavigate } from 'react-router-dom';
import { Activity, BarChart3, Home, Trophy } from 'lucide-react';
import { useVoting } from '../context/useVoting';
import { BackButton } from '../components/BackButton';
import placeholderImage from './votingimage.png';

export function Results() {
  const { candidates, blockchain, activeElection, dataLoading } = useVoting();
  const navigate = useNavigate();

  const totalVotes = candidates.reduce((sum, candidate) => sum + candidate.votes, 0);
  const sorted = [...candidates].sort((left, right) => right.votes - left.votes);
  const leader = sorted[0] || null;
  const maxVotes = sorted[0]?.votes || 0;
  const isElectionCompleted = activeElection?.status === 'completed';
  const winner = isElectionCompleted && leader && leader.votes > 0 ? leader : null;
  const chartColors = ['#67e8f9', '#f9a8d4', '#86efac', '#fcd34d', '#c4b5fd', '#fb7185'];
  const circumference = 2 * Math.PI * 54;

  const donutSegments = sorted.reduce((segments, candidate, index) => {
    const share = totalVotes > 0 ? candidate.votes / totalVotes : 0;
    const dash = share * circumference;
    const accumulatedOffset = segments.reduce((offset, segment) => offset + segment.dash, 0);

    const segment = {
      ...candidate,
      color: chartColors[index % chartColors.length],
      dash,
      offset: -accumulatedOffset,
    };
    segments.push(segment);
    return segments;
  }, []);

  if (dataLoading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        Loading results...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">

      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-4 flex justify-between items-center">
        <BackButton label="Back" />
        <div>
          <h1 className="text-xl font-semibold">Results</h1>
          <p className="text-xs text-gray-500">
            Total Votes: {totalVotes}
          </p>
          {activeElection && (
            <p className="text-xs text-cyan-300 mt-1">
              {activeElection.name}
            </p>
          )}
        </div>

        <button
          onClick={() => navigate('/')}
          className="bg-gray-800 px-3 py-1.5 rounded hover:bg-gray-700 text-sm flex items-center gap-2"
        >
          <Home className="w-4 h-4" />
          Home
        </button>
      </div>

      {/* Content */}
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-6">
          <div className="rounded-3xl border border-gray-800 bg-gradient-to-br from-gray-900 to-gray-950 p-6">
            <div className="flex items-center gap-3 text-cyan-300">
              <BarChart3 className="h-5 w-5" />
              <p className="text-sm uppercase tracking-[0.25em]">Live snapshot</p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-gray-800 bg-black/20 p-4">
                <p className="text-sm text-gray-400">Total votes</p>
                <p className="mt-2 text-3xl font-semibold">{totalVotes}</p>
              </div>
              <div className="rounded-2xl border border-gray-800 bg-black/20 p-4">
                <p className="text-sm text-gray-400">Candidates</p>
                <p className="mt-2 text-3xl font-semibold">{sorted.length}</p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-4">
              <div className="flex items-center gap-2 text-cyan-200">
                <Trophy className="h-4 w-4" />
                <p className="text-sm font-medium">
                  {isElectionCompleted ? 'Election winner' : 'Current leader'}
                </p>
              </div>
              <p className="mt-2 text-2xl font-semibold text-white">
                {leader ? leader.name : 'No votes yet'}
              </p>
              <p className="mt-1 text-sm text-gray-400">
                {leader
                  ? `${leader.party} - ${leader.votes} votes`
                  : 'Results will update as votes are recorded.'}
              </p>
            </div>
          </div>
          {winner && (
            <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6">
              <div className="flex items-center gap-4">
                <img
                src={winner.photoUrl || placeholderImage}
                alt={winner.name}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = placeholderImage;
                }}
                className="h-24 w-24 rounded-3xl object-cover ring-2 ring-emerald-400/50"
              />
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-emerald-200">Winner</p>
                  <h2 className="mt-2 text-3xl font-semibold text-white">{winner.name}</h2>
                  <p className="mt-1 text-sm text-gray-300">{winner.party}</p>
                  <p className="mt-2 text-sm text-gray-400">Final vote count: {winner.votes}</p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-3xl border border-gray-800 bg-gray-900 p-6">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-emerald-300" />
              <h2 className="text-lg font-semibold">Vote share</h2>
            </div>

            <div className="mt-6 flex flex-col items-center gap-6 md:flex-row md:items-start">
              <div className="relative flex h-48 w-48 items-center justify-center">
                <svg viewBox="0 0 140 140" className="h-48 w-48 -rotate-90">
                  <circle cx="70" cy="70" r="54" fill="none" stroke="#1f2937" strokeWidth="16" />
                  {donutSegments.map((segment) => (
                    <circle
                      key={segment.id}
                      cx="70"
                      cy="70"
                      r="54"
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="16"
                      strokeDasharray={`${segment.dash} ${circumference}`}
                      strokeDashoffset={segment.offset}
                      strokeLinecap="round"
                    />
                  ))}
                </svg>
                <div className="absolute text-center">
                  <p className="text-xs uppercase tracking-[0.2em] text-gray-500">Turnout</p>
                  <p className="text-3xl font-semibold">{totalVotes}</p>
                </div>
              </div>

              <div className="w-full space-y-3">
                {sorted.map((candidate, index) => {
                  const percent = totalVotes > 0 ? (candidate.votes / totalVotes) * 100 : 0;

                  return (
                    <div key={candidate.id} className="flex items-center justify-between gap-4 rounded-2xl border border-gray-800 bg-gray-950/70 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: chartColors[index % chartColors.length] }}
                        />
                        <div>
                          <p className="font-medium text-white">{candidate.name}</p>
                          <p className="text-xs text-gray-500">{candidate.party}</p>
                        </div>
                      </div>
                      <p className="text-sm text-gray-300">{percent.toFixed(1)}%</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-gray-800 bg-gray-900 p-6">
            <p className="text-sm font-semibold mb-2">Blockchain Audit</p>
            <p className="text-sm text-gray-300">
              Chain status: {blockchain.isValid ? 'Valid' : 'Invalid'}
            </p>
            <p className="text-xs text-gray-500 mt-1">Blocks: {blockchain.chainLength}</p>
            <p className="text-xs text-gray-500 mt-1 break-all">
              Latest hash: {blockchain.latestHash}
            </p>
            {blockchain.owner && (
              <p className="text-xs text-gray-500 mt-1 break-all">
                Contract owner: {blockchain.owner}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-gray-800 bg-gray-900 p-6">
          <h2 className="text-lg font-semibold">Candidate performance</h2>
          <div className="mt-6 space-y-5">
            {sorted.map((candidate, index) => {
              const percent = totalVotes > 0 ? (candidate.votes / totalVotes) * 100 : 0;
              const relativeWidth =
                maxVotes > 0
                  ? Math.max((candidate.votes / maxVotes) * 100, candidate.votes > 0 ? 8 : 0)
                  : 0;

              return (
                <div
                  key={candidate.id}
                  className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-3">
                        <span
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-gray-950"
                          style={{ backgroundColor: chartColors[index % chartColors.length] }}
                        >
                          {candidate.candidateNumber}
                        </span>
                        <p className="text-xl font-medium">{candidate.name}</p>
                      </div>
                      <p className="mt-1 text-sm text-gray-400">{candidate.party}</p>
                    </div>

                    <div className="text-right">
                      <p className="text-2xl font-semibold">{candidate.votes}</p>
                      <p className="text-xs text-gray-500">{percent.toFixed(1)}% of all votes</p>
                    </div>
                  </div>

                  <div className="mt-4 h-3 overflow-hidden rounded-full bg-gray-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${relativeWidth}%`,
                        backgroundColor: chartColors[index % chartColors.length],
                      }}
                    />
                  </div>

                  {index === 0 && candidate.votes > 0 && (
                    <p className="mt-3 text-xs font-medium uppercase tracking-[0.2em] text-emerald-300">
                      Leading
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
