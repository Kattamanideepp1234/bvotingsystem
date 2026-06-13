import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useVoting } from '../context/useVoting';
import { LogOut } from 'lucide-react';
import { BackButton } from '../components/BackButton';

export function Admin() {
  const {
    currentVoter,
    authLoading,
    adminDashboard,
    securityOverview,
    createElection,
    activateElection,
    completeElection,
    createCandidate,
    reviewRegistration,
    logout,
  } = useVoting();
  const navigate = useNavigate();
  const [electionForm, setElectionForm] = useState({
    name: '',
    description: '',
    startsAt: '',
    endsAt: '',
  });
  const [candidateForm, setCandidateForm] = useState({
    electionId: '',
    candidateNumber: '',
    name: '',
    party: '',
    photoUrl: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [reviewingId, setReviewingId] = useState('');

  const activeElections = useMemo(
    () => adminDashboard?.elections?.filter((entry) => entry.status === 'active') || [],
    [adminDashboard]
  );
  const draftElections = useMemo(
    () => adminDashboard?.elections?.filter((entry) => entry.status === 'draft') || [],
    [adminDashboard]
  );
  const completedElections = useMemo(
    () => adminDashboard?.elections?.filter((entry) => entry.status === 'completed') || [],
    [adminDashboard]
  );

  if (!authLoading && currentVoter?.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }

  const handleElectionSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await createElection(electionForm);
      setElectionForm({
        name: '',
        description: '',
        startsAt: '',
        endsAt: '',
      });
      setMessage('Election created successfully.');
    } catch (submitError) {
      setError(submitError.message || 'Unable to create election.');
    }
  };

  const handleCandidateSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await createCandidate({
        ...candidateForm,
        candidateNumber: Number(candidateForm.candidateNumber),
      });
      setCandidateForm({
        electionId: candidateForm.electionId,
        candidateNumber: '',
        name: '',
        party: '',
        photoUrl: '',
      });
      setMessage('Candidate added successfully.');
    } catch (submitError) {
      setError(submitError.message || 'Unable to add candidate.');
    }
  };

  const handleReviewRegistration = async (voterId, status) => {
    const rejectionReason =
      status === 'rejected'
        ? window.prompt('Enter rejection reason for this registration:', '') || ''
        : '';

    if (status === 'rejected' && !rejectionReason.trim()) {
      setError('Rejection reason is required.');
      return;
    }

    setReviewingId(voterId);
    setError('');
    setMessage('');

    try {
      await reviewRegistration(voterId, { status, rejectionReason });
      setMessage(
        status === 'approved'
          ? `Registration ${voterId} approved.`
          : `Registration ${voterId} rejected.`
      );
    } catch (submitError) {
      setError(submitError.message || 'Unable to review registration.');
    } finally {
      setReviewingId('');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-950 px-6 py-8 text-white">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Admin console</p>
            <h1 className="text-4xl font-bold">Security and election control center</h1>
            <p className="mt-2 text-sm text-gray-400">
              Role-based access, audit tracking, multi-election setup, and live chain visibility.
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
        <div>
          <BackButton label="Back" />
        </div>

        {(message || error) && (
          <div className={`rounded-2xl border px-4 py-3 text-sm ${error ? 'border-red-500/40 bg-red-500/10 text-red-200' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'}`}>
            {error || message}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
            <p className="text-sm text-gray-400">Registered voters</p>
            <p className="mt-2 text-3xl font-semibold">{adminDashboard?.metrics?.totalVoters ?? '-'}</p>
          </div>
          <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
            <p className="text-sm text-gray-400">Recorded votes</p>
            <p className="mt-2 text-3xl font-semibold">{adminDashboard?.metrics?.totalVotes ?? '-'}</p>
          </div>
          <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
            <p className="text-sm text-gray-400">Contract owner</p>
            <p className="mt-2 break-all text-sm text-cyan-200">{adminDashboard?.metrics?.contractOwner ?? '-'}</p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-8">
            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Pending voter registrations</h2>
              <div className="mt-5 space-y-4">
                {(adminDashboard?.pendingRegistrations || []).map((registration) => (
                  <div key={registration.id} className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1 text-sm text-gray-300">
                        <p className="text-base font-semibold text-white">
                          {registration.name} ({registration.voterId})
                        </p>
                        <p>Email: {registration.email}</p>
                        <p>Phone: {registration.phone}</p>
                        <p>Address: {registration.address}</p>
                        <p>ID Number: {registration.identityNumber}</p>
                        <p>
                          Date of Birth:{' '}
                          {registration.dateOfBirth
                            ? new Date(registration.dateOfBirth).toLocaleDateString()
                            : 'N/A'}
                        </p>
                        <p className="text-xs text-gray-500">
                          Requested {new Date(registration.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleReviewRegistration(registration.voterId, 'approved')}
                          disabled={reviewingId === registration.voterId}
                          className="rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-gray-950 disabled:opacity-60"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleReviewRegistration(registration.voterId, 'rejected')}
                          disabled={reviewingId === registration.voterId}
                          className="rounded-xl bg-red-400 px-4 py-2 text-sm font-semibold text-gray-950 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {!adminDashboard?.pendingRegistrations?.length && (
                  <p className="text-sm text-gray-500">No pending registrations right now.</p>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Create election</h2>
              <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={handleElectionSubmit}>
                <input value={electionForm.name} onChange={(event) => setElectionForm((current) => ({ ...current, name: event.target.value }))} placeholder="Election name" className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <input value={electionForm.description} onChange={(event) => setElectionForm((current) => ({ ...current, description: event.target.value }))} placeholder="Description" className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <input type="datetime-local" value={electionForm.startsAt} onChange={(event) => setElectionForm((current) => ({ ...current, startsAt: event.target.value }))} className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <input type="datetime-local" value={electionForm.endsAt} onChange={(event) => setElectionForm((current) => ({ ...current, endsAt: event.target.value }))} className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <button className="rounded-xl bg-white px-5 py-3 font-semibold text-black md:col-span-2">Create election</button>
              </form>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Add candidate</h2>
              <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={handleCandidateSubmit}>
                <select value={candidateForm.electionId} onChange={(event) => setCandidateForm((current) => ({ ...current, electionId: event.target.value }))} className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 md:col-span-2">
                  <option value="">Select election</option>
                  {(adminDashboard?.elections || []).map((election) => (
                    <option key={election.id} value={election.id}>{election.name}</option>
                  ))}
                </select>
                <input type="number" value={candidateForm.candidateNumber} onChange={(event) => setCandidateForm((current) => ({ ...current, candidateNumber: event.target.value }))} placeholder="Candidate number" className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <input value={candidateForm.name} onChange={(event) => setCandidateForm((current) => ({ ...current, name: event.target.value }))} placeholder="Candidate name" className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <input value={candidateForm.party} onChange={(event) => setCandidateForm((current) => ({ ...current, party: event.target.value }))} placeholder="Party" className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <input value={candidateForm.photoUrl} onChange={(event) => setCandidateForm((current) => ({ ...current, photoUrl: event.target.value }))} placeholder="Photo URL" className="rounded-xl border border-gray-700 bg-gray-950 px-4 py-3" />
                <button className="rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-gray-950 md:col-span-2">Add candidate</button>
              </form>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Active election</h2>
              <div className="mt-5 space-y-4">
                {activeElections.map((election) => (
                  <div key={election.id} className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{election.name}</p>
                        <p className="text-sm text-gray-400">{election.description}</p>
                        <p className="mt-2 text-xs text-gray-500">
                          {new Date(election.startsAt).toLocaleString()} to {new Date(election.endsAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="rounded-full border border-gray-700 px-3 py-1 text-xs uppercase tracking-wide text-gray-300">
                          {election.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Mark "${election.name}" as completed?`)) {
                              void completeElection(election.id).catch(console.error);
                            }
                          }}
                          className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-400/20"
                        >
                          Complete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {!activeElections.length && <p className="text-sm text-gray-500">No active election right now.</p>}
              </div>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Draft elections</h2>
              <div className="mt-5 space-y-4">
                {draftElections.map((election) => (
                  <div key={election.id} className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{election.name}</p>
                        <p className="text-sm text-gray-400">{election.description}</p>
                        <p className="mt-2 text-xs text-gray-500">
                          {new Date(election.startsAt).toLocaleString()} to {new Date(election.endsAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => activateElection(election.id)}
                        className="rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-gray-950"
                      >
                        Activate
                      </button>
                    </div>
                  </div>
                ))}
                {!draftElections.length && <p className="text-sm text-gray-500">No draft elections pending.</p>}
              </div>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Completed elections</h2>
              <div className="mt-5 space-y-4">
                {completedElections.map((election) => (
                  <div key={election.id} className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4">
                    <div>
                      <p className="font-semibold">{election.name}</p>
                      <p className="text-sm text-gray-400">{election.description}</p>
                      <p className="mt-2 text-xs text-gray-500">
                        {new Date(election.startsAt).toLocaleString()} to {new Date(election.endsAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
                {!completedElections.length && <p className="text-sm text-gray-500">No completed elections yet.</p>}
              </div>
            </section>
          </div>

          <div className="space-y-8">
            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Suspicious activity</h2>
              <div className="mt-5 space-y-3">
                {(securityOverview?.lockedAccounts || []).map((account) => (
                  <div key={account.voterId} className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                    <p className="font-semibold">{account.voterId}</p>
                    <p className="text-sm text-gray-300">{account.name}</p>
                    <p className="mt-2 text-xs text-amber-200">
                      Locked until {new Date(account.lockedUntil).toLocaleString()} after {account.failedLoginCount} failed attempts.
                    </p>
                  </div>
                ))}
                {!securityOverview?.lockedAccounts?.length && (
                  <p className="text-sm text-gray-500">No locked accounts right now.</p>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Recent audit log</h2>
              <div className="mt-5 space-y-3">
                {(adminDashboard?.auditLogs || []).map((entry) => (
                  <div key={entry.id} className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{entry.action}</p>
                      <span className="text-xs uppercase tracking-wide text-gray-400">{entry.severity}</span>
                    </div>
                    <p className="mt-2 text-sm text-gray-400">
                      {entry.actorVoterId || 'System'} at {new Date(entry.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-gray-800 bg-gray-900/80 p-6">
              <h2 className="text-xl font-semibold">Draft queue</h2>
              <div className="mt-5 space-y-3">
                {draftElections.map((election) => (
                  <div key={election.id} className="rounded-2xl border border-gray-800 bg-gray-950/70 p-4">
                    <p className="font-medium">{election.name}</p>
                    <p className="text-sm text-gray-400">{election.description}</p>
                  </div>
                ))}
                {!draftElections.length && <p className="text-sm text-gray-500">No draft elections pending.</p>}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
