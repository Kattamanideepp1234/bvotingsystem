const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const { headers, ...restOptions } = options;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
    ...restOptions,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || 'Request failed.');
  }

  return data;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function getResults(electionId) {
  const query = electionId ? `?electionId=${encodeURIComponent(electionId)}` : '';
  return request(`/results${query}`);
}

export function getElections() {
  return request('/elections');
}

export function getActiveElection() {
  return request('/elections/active');
}

export function login(voterId, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ voterId, password }),
  });
}

export function registerVoter(payload) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function requestContactOtps(payload) {
  return request('/auth/verification/request', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function confirmContactOtps(payload) {
  return request('/auth/verification/confirm', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export const requestVerificationCode = requestContactOtps;
export const confirmVerificationCode = confirmContactOtps;

export function getCurrentVoter(token) {
  return request('/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function logout(token) {
  return request('/auth/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function castVote(candidateId, token, electionId) {
  if (!candidateId) {
    throw new Error('Candidate ID is required to cast a vote.');
  }

  if (!electionId) {
    throw new Error('Election ID is required to cast a vote.');
  }

  return request('/votes', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ candidateId: String(candidateId), electionId: String(electionId) }),
  });
}

export function getBlockchain() {
  return request('/blockchain');
}

export function verifyVote(verificationCode) {
  return request(`/votes/verify/${verificationCode}`);
}

export function getAdminDashboard(token) {
  return request('/admin/dashboard', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function getSecurityOverview(token) {
  return request('/admin/security', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function createElection(payload, token) {
  return request('/elections', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
}

export function activateElection(electionId, token) {
  return request(`/elections/${electionId}/activate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function completeElection(electionId, token) {
  return request(`/elections/${electionId}/complete`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function createCandidate(payload, token) {
  return request('/candidates', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
}

export function reviewRegistration(voterId, payload, token) {
  return request(`/admin/registrations/${voterId}/review`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
}
