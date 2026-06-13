import { config } from '../config.js';

const API = `http://localhost:${config.port}/api`;

async function main() {
  const loginRes = await globalThis.fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voterId: 'ADMIN001', password: 'admin123' }),
  });
  console.log('login status', loginRes.status);
  const loginJson = await loginRes.json().catch(() => null);
  console.log('login body', loginJson);
  const token = loginJson?.token;
  if (!token) return;

  const reviewRes = await globalThis.fetch(`${API}/admin/registrations/mani1234/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status: 'approved' }),
  });
  console.log('review status', reviewRes.status);
  const reviewJson = await reviewRes.json().catch(() => null);
  console.log('review body', reviewJson);
}

main().catch(e => console.error(e));