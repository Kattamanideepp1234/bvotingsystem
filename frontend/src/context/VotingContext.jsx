import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  activateElection as activateElectionRequest,
  castVote as castVoteRequest,
  createCandidate as createCandidateRequest,
  createElection as createElectionRequest,
  completeElection as completeElectionRequest,
  getAdminDashboard as getAdminDashboardRequest,
  getBlockchain,
  getCurrentVoter,
  getElections as getElectionsRequest,
  getResults,
  getSecurityOverview as getSecurityOverviewRequest,
  login as loginRequest,
  logout as logoutRequest,
  registerVoter as registerVoterRequest,
  requestContactOtps as requestVerificationOtpsRequest,
  reviewRegistration as reviewRegistrationRequest,
  confirmContactOtps as confirmVerificationOtpsRequest,
  verifyVote as verifyVoteRequest,
} from '../lib/api';
import { VotingContext } from './votingContextInstance';

const TOKEN_KEY = 'voting_app_token';

export function VotingProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [currentVoter, setCurrentVoter] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [blockchain, setBlockchain] = useState({
    isValid: true,
    chainLength: 0,
    latestHash: 'GENESIS_BLOCK',
  });
  const [lastVoteBlock, setLastVoteBlock] = useState(null);
  const [lastVotedElectionId, setLastVotedElectionId] = useState(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [activeElection, setActiveElection] = useState(null);
  const [selectedElectionId, setSelectedElectionId] = useState(null);
  const [elections, setElections] = useState([]);
  const [adminDashboard, setAdminDashboard] = useState(null);
  const [securityOverview, setSecurityOverview] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);

  const clearAdminState = useCallback(() => {
    setAdminDashboard(null);
    setSecurityOverview(null);
  }, []);

  const refreshResults = useCallback(async (electionId = selectedElectionId, authToken = token) => {
    setDataLoading(true);

    try {
      const [data, electionsData] = await Promise.all([
        getResults(electionId),
        getElectionsRequest().catch(() => ({ elections: [] })),
      ]);
      setCandidates(data.candidates);
      setBlockchain(data.blockchain);
      setActiveElection(data.activeElection || null);
      setElections(electionsData.elections || []);

      if (authToken) {
        const voterData = await getCurrentVoter(authToken);
        setCurrentVoter(voterData.voter);
      }
    } finally {
      setDataLoading(false);
    }
  }, [selectedElectionId, token]);

  const refreshAdminData = useCallback(async (authToken = token, voter = currentVoter) => {
    if (!authToken || voter?.role !== 'admin') {
      clearAdminState();
      return null;
    }

    const [dashboard, security] = await Promise.all([
      getAdminDashboardRequest(authToken),
    getSecurityOverviewRequest(authToken),
    ]);
    setAdminDashboard(dashboard);
    setSecurityOverview(security);
    return { dashboard, security };
  }, [clearAdminState, token, currentVoter]);

  const activeElections = useMemo(
    () => elections.filter((election) => election.status === 'active'),
    [elections]
  );

  const selectableElections = useMemo(
    () => elections.filter((election) => election.status === 'active' || election.status === 'completed'),
    [elections]
  );

  const selectedElection = useMemo(() => {
    if (selectedElectionId) {
      return (
        elections.find((election) => election.id === selectedElectionId) ||
        activeElections[0] ||
        selectableElections[0] ||
        null
      );
    }

    return activeElections[0] || selectableElections[0] || null;
  }, [elections, activeElections, selectableElections, selectedElectionId]);

  const selectedElectionHasVoted = useMemo(() => {
    if (!selectedElection?.id || !currentVoter?.votedElectionIds) {
      return false;
    }

    return currentVoter.votedElectionIds.includes(selectedElection.id);
  }, [currentVoter, selectedElection]);

  useEffect(() => {
    if (!selectableElections.length) {
      if (selectedElectionId !== null) {
        setSelectedElectionId(null);
      }
      return;
    }
    const activeElection = activeElections[0];
    const isSelectedStillAvailable = selectedElectionId
      ? selectableElections.some((election) => election.id === selectedElectionId)
      : false;

    // Only auto-select the active election when nothing is selected yet.
    // Do not override an explicit user selection; only adjust if the selected election is no longer available.
    if (!selectedElectionId) {
      if (activeElection) {
        setSelectedElectionId(activeElection.id);
      } else {
        setSelectedElectionId(selectableElections[0].id);
      }
      return;
    }

    // If the currently selected election disappeared from the selectable list, pick the first available.
    if (!isSelectedStillAvailable) {
      setSelectedElectionId(selectableElections[0].id);
    }
  }, [activeElections, selectableElections, selectedElectionId, selectedElection?.status]);

  useEffect(() => {
    refreshResults().catch((error) => {
      console.error(error);
      setDataLoading(false);
    });
  }, [refreshResults]);

  useEffect(() => {
    let active = true;

    const bootstrapAuth = async () => {
      if (!token) {
        setAuthLoading(false);
        return;
      }

      try {
        const data = await getCurrentVoter(token);

        if (active) {
          setCurrentVoter(data.voter);
        }
      } catch (error) {
        console.error(error);

        if (active) {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setCurrentVoter(null);
          clearAdminState();
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    bootstrapAuth();

    return () => {
      active = false;
    };
  }, [clearAdminState, token]);

  const login = useCallback(async (voterId, password) => {
    const data = await loginRequest(voterId, password);

    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setCurrentVoter(data.voter);
    setLastVoteBlock(null);
    setLastVotedElectionId(null);
    setVerificationCode('');
    await refreshResults(selectedElectionId, data.token);
    if (data.voter.role === 'admin') {
      await refreshAdminData(data.token, data.voter);
    } else {
      clearAdminState();
    }

    return data.voter;
  }, [clearAdminState, refreshAdminData, refreshResults, selectedElectionId]);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await logoutRequest(token);
      } catch (error) {
        console.error(error);
      }
    }

    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setCurrentVoter(null);
    setLastVoteBlock(null);
    setLastVotedElectionId(null);
    setVerificationCode('');
    clearAdminState();
  }, [clearAdminState, token]);

  const registerVoter = useCallback(async (payload) => {
    return registerVoterRequest(payload);
  }, []);

  const requestVerificationCode = useCallback(async (payload) => {
    return requestVerificationOtpsRequest(payload);
  }, []);

  const confirmVerificationCode = useCallback(async (payload) => {
    const data = await confirmVerificationOtpsRequest(payload);
    if (token && currentVoter?.voterId === data.voter?.voterId) {
      setCurrentVoter(data.voter);
    }
    return data;
  }, [currentVoter?.voterId, token]);

  const requestContactOtps = requestVerificationCode;
  const confirmContactOtps = confirmVerificationCode;

  const castVote = useCallback(async (candidateId) => {
    if (!token) {
      throw new Error('Authentication required.');
    }

    if (currentVoter?.role === 'admin') {
      throw new Error('Admin accounts cannot cast votes.');
    }

    if (!selectedElectionId) {
      throw new Error('Please select an active election first.');
    }

    const data = await castVoteRequest(candidateId, token, selectedElectionId);
    setCurrentVoter(data.voter);
    setLastVoteBlock(data.block);
    setLastVotedElectionId(selectedElectionId);
    setVerificationCode(data.verificationCode);

    const [results, chain] = await Promise.all([
      getResults(selectedElectionId),
      getBlockchain(),
    ]);
    setCandidates(results.candidates);
    setBlockchain({
      isValid: chain.isValid,
      chainLength: chain.chainLength,
      latestHash: chain.latestHash,
    });
    setActiveElection(results.activeElection || null);

    return data;
  }, [currentVoter, selectedElectionId, token]);

  const verifyVote = useCallback(async (code) => {
    return verifyVoteRequest(code);
  }, []);

  const selectElection = useCallback((electionId) => {
    setSelectedElectionId(electionId || null);
  }, []);

  const createElection = useCallback(async (payload) => {
    if (!token) {
      throw new Error('Authentication required.');
    }

    const data = await createElectionRequest(payload, token);
    await refreshResults(undefined, token);
    await refreshAdminData();
    return data.election;
  }, [refreshAdminData, refreshResults, token]);

  const activateElection = useCallback(async (electionId) => {
    if (!token) {
      throw new Error('Authentication required.');
    }

    const data = await activateElectionRequest(electionId, token);
    await refreshResults(undefined, token);
    await refreshAdminData();
    return data.election;
  }, [refreshAdminData, refreshResults, token]);

  const completeElection = useCallback(async (electionId) => {
    if (!token) {
      throw new Error('Authentication required.');
    }

    const data = await completeElectionRequest(electionId, token);
    await refreshResults(undefined, token);
    await refreshAdminData();
    return data.election;
  }, [refreshAdminData, refreshResults, token]);

  const createCandidate = useCallback(async (payload) => {
    if (!token) {
      throw new Error('Authentication required.');
    }

    const data = await createCandidateRequest(payload, token);
    await refreshResults(undefined, token);
    await refreshAdminData();
    return data.candidate;
  }, [refreshAdminData, refreshResults, token]);

  const reviewRegistration = useCallback(async (voterId, payload) => {
    if (!token) {
      throw new Error('Authentication required.');
    }

    const data = await reviewRegistrationRequest(voterId, payload, token);
    await refreshAdminData();
    return data.voter;
  }, [refreshAdminData, token]);

  useEffect(() => {
    if (!token || currentVoter?.role !== 'admin') {
      clearAdminState();
      return;
    }

    refreshAdminData().catch((error) => {
      console.error(error);
    });
  }, [clearAdminState, currentVoter, refreshAdminData, token]);

  const value = useMemo(
    () => ({
      token,
      isAuthenticated: Boolean(token && currentVoter),
      currentVoter,
      candidates,
      blockchain,
      lastVoteBlock,
      lastVotedElectionId,
      verificationCode,
      activeElection,
      selectedElection,
      activeElections,
      selectableElections,
      selectedElectionId,
      selectedElectionHasVoted,
      elections,
      adminDashboard,
      securityOverview,
      authLoading,
      dataLoading,
      castVote,
      login,
      logout,
      registerVoter,
      requestVerificationCode,
      requestContactOtps,
      confirmVerificationCode,
      confirmContactOtps,
      verifyVote,
      selectElection,
      createElection,
      activateElection,
      completeElection,
      createCandidate,
      reviewRegistration,
      refreshResults,
      refreshAdminData,
    }),
    [
      token,
      currentVoter,
      candidates,
      blockchain,
      lastVoteBlock,
      lastVotedElectionId,
      verificationCode,
      activeElection,
      selectedElection,
      activeElections,
      selectableElections,
      selectedElectionId,
      selectedElectionHasVoted,
      elections,
      adminDashboard,
      securityOverview,
      authLoading,
      dataLoading,
      castVote,
      login,
      logout,
      registerVoter,
      requestVerificationCode,
      requestContactOtps,
      confirmVerificationCode,
      confirmContactOtps,
      verifyVote,
      selectElection,
      createElection,
      activateElection,
      completeElection,
      createCandidate,
      reviewRegistration,
      refreshResults,
      refreshAdminData,
    ]
  );

  return (
    <VotingContext.Provider value={value}>{children}</VotingContext.Provider>
  );
}
