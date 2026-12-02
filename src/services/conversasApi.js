/**
 * Cliente para a API proxy de análise de conversas SQLite no Express do dashboard_ti.
 */

const API_BASE = '';

function getAuthHeaders(token) {
  const jwtToken = token || localStorage.getItem('session_token');
  return jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {};
}

function handleUnauthorized(res) {
  if (res.status === 401) {
    localStorage.removeItem('session_token');
    localStorage.removeItem('session_user');
    window.dispatchEvent(new CustomEvent('auth:expired'));
  }
  return res;
}

function buildParams({ filtro, palavra, inicio, fim, modo } = {}) {
  const params = new URLSearchParams();
  if (filtro?.trim()) params.set('filtro', filtro.trim());
  if (palavra?.trim()) params.set('palavra', palavra.trim());
  if (inicio?.trim()) params.set('inicio', inicio.trim());
  if (fim?.trim()) params.set('fim', fim.trim());
  if (modo?.trim()) params.set('modo', modo.trim());
  return params.toString();
}

export async function checkConversasHealth(token) {
  const res = handleUnauthorized(
    await fetch(`${API_BASE}/api/conversas/health`, {
      headers: getAuthHeaders(token),
    })
  );
  const data = await res.json().catch(() => ({}));
  return {
    status: res.status,
    ok: Boolean(res.ok && data.ok),
    bancoDisponivel: Boolean(data.bancoDisponivel),
    erro: data.erro || data.error || null,
  };
}

export async function buscarConversas({ filtro, palavra, inicio, fim }, token) {
  const qs = buildParams({ filtro, palavra, inicio, fim });
  const res = handleUnauthorized(
    await fetch(`${API_BASE}/api/conversas?${qs}`, {
      headers: getAuthHeaders(token),
    })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.erro || data.error || 'Erro ao consultar conversas.');
  }
  return data;
}

export async function baixarConversasCsv({ modo = 'resumo', filtro, palavra, inicio, fim }, token) {
  const qs = buildParams({ modo, filtro, palavra, inicio, fim });
  const res = handleUnauthorized(
    await fetch(`${API_BASE}/api/conversas/csv?${qs}`, {
      headers: getAuthHeaders(token),
    })
  );

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.erro || data.error || 'Erro ao exportar CSV.');
  }

  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || (modo === 'detalhado' ? 'conversas_detalhado.csv' : 'conversas.csv');

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

