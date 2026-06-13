import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useVoting } from '../context/useVoting';
import { BackButton } from '../components/BackButton';

export function VerifyVote() {
  const { verifyVote } = useVoting();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    try {
      const data = await verifyVote(code);
      setResult(data.vote);
    } catch (submitError) {
      setResult(null);
      setError(submitError.message || 'Unable to verify vote.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 px-6 py-12 text-white">
      <div className="mb-6">
        <BackButton label="Back" />
      </div>

      <div className="mx-auto max-w-3xl rounded-[2rem] border border-gray-800 bg-gray-900/80 p-8">
        <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Anonymous verification</p>
        <h1 className="mt-3 text-4xl font-bold">Verify a vote receipt without exposing the voter</h1>
        <p className="mt-3 text-gray-400">
          Enter the receipt code from the success screen to confirm the chain record, candidate, and election timestamp.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4 md:flex-row">
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter verification code" className="flex-1 rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
          <button className="rounded-xl bg-white px-6 py-3 font-semibold text-black">Verify</button>
        </form>

        {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

        {result && (
          <div className="mt-8 rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6">
            <p className="text-sm uppercase tracking-wide text-emerald-200">Verified</p>
            <p className="mt-3 text-xl font-semibold">{result.candidateName}</p>
            <p className="text-sm text-gray-300">{result.party}</p>
            <div className="mt-5 space-y-2 text-sm text-gray-300">
              <p>Election: {result.election?.name}</p>
              <p>Candidate number: {result.candidateNumber}</p>
              <p>Block number: {result.blockNumber}</p>
              <p>Recorded at: {new Date(result.castAt).toLocaleString()}</p>
              <p className="break-all text-xs text-gray-400">{result.transactionHash}</p>
            </div>
          </div>
        )}

        <div className="mt-8">
          <Link to="/" className="text-sm text-gray-400 hover:text-white">Back to home</Link>
        </div>
      </div>
    </div>
  );
}
