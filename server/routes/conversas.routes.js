import { Router } from 'express';
import { authenticateJwtOrApiKey } from '../middleware/auth.js';

function getConfig() {
  return {
    baseUrl: (process.env.CONVERSAS_API_URL || 'http://localhost:3001').replace(/\/+$/, ''),
    apiKey: (process.env.CONVERSAS_API_KEY || '').trim(),
    timeoutMs: Number(process.env.CONVERSAS_API_TIMEOUT_MS || 60000),
  };
}

function buildUpstreamHeaders(apiKey) {
  return apiKey ? { 'X-API-Key': apiKey } : {};
}

function buildQueryString(query, allowModo = false) {
  const params = new URLSearchParams();
  const keys = allowModo
    ? ['filtro', 'palavra', 'inicio', 'fim', 'modo']
    : ['filtro', 'palavra', 'inicio', 'fim'];

  for (const key of keys) {
    const val = query?.[key];
    if (typeof val === 'string' && val.trim() !== '') {
      params.set(key, val);
    }
  }
  return params.toString();
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parseErrorResponse(resp, fallbackMsg) {
  const text = await resp.text().catch(() => '');
  if (!text) return fallbackMsg;
  try {
    const json = JSON.parse(text);
    return json.erro || json.error || fallbackMsg;
  } catch {
    return text;
  }
}

export function createConversasRouter() {
  const router = Router();
  const auth = authenticateJwtOrApiKey('CONVERSAS_API_KEY');

  router.get('/conversas/health', auth, async (req, res) => {
    const { baseUrl, apiKey } = getConfig();
    try {
      const resp = await fetchWithTimeout(
        `${baseUrl}/api/health`,
        { headers: buildUpstreamHeaders(apiKey) },
        5000
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return res.status(503).json({
          ok: false,
          bancoDisponivel: false,
          error: data.erro || data.error || 'API de conversas indisponível.',
          erro: data.erro || data.error || 'API de conversas indisponível.',
        });
      }
      return res.json({
        ...data,
        upstreamConfigured: Boolean(process.env.CONVERSAS_API_URL),
      });
    } catch {
      return res.status(503).json({
        ok: false,
        bancoDisponivel: false,
        error: 'API de conversas indisponível.',
        erro: 'API de conversas indisponível.',
      });
    }
  });

  router.get('/conversas', auth, async (req, res) => {
    const { baseUrl, apiKey, timeoutMs } = getConfig();
    const qs = buildQueryString(req.query, false);
    const targetUrl = `${baseUrl}/api/conversas${qs ? `?${qs}` : ''}`;

    try {
      const resp = await fetchWithTimeout(
        targetUrl,
        { headers: buildUpstreamHeaders(apiKey) },
        timeoutMs
      );

      if (!resp.ok) {
        const msg = await parseErrorResponse(resp, 'Erro ao consultar API de conversas.');
        return res.status(resp.status).json({ erro: msg, error: msg });
      }

      const data = await resp.json();
      return res.status(200).json(data);
    } catch (err) {
      if (err?.name === 'AbortError') {
        const msg = 'Tempo limite excedido ao consultar a API de conversas.';
        return res.status(504).json({ erro: msg, error: msg });
      }
      const msg = 'Falha de comunicação com a API de conversas.';
      return res.status(502).json({ erro: msg, error: msg });
    }
  });

  const csvHandler = async (req, res) => {
    const { baseUrl, apiKey, timeoutMs } = getConfig();
    const qs = buildQueryString(req.query, true);
    const targetUrl = `${baseUrl}/api/csv${qs ? `?${qs}` : ''}`;

    try {
      const resp = await fetchWithTimeout(
        targetUrl,
        { headers: buildUpstreamHeaders(apiKey) },
        timeoutMs
      );

      if (!resp.ok) {
        const msg = await parseErrorResponse(resp, 'Erro ao exportar CSV de conversas.');
        return res.status(resp.status).json({ erro: msg, error: msg });
      }

      const contentType = resp.headers.get('content-type') || 'text/csv; charset=utf-8';
      const contentDisposition = resp.headers.get('content-disposition') || 'attachment; filename="conversas.csv"';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', contentDisposition);
      const buffer = Buffer.from(await resp.arrayBuffer());
      return res.status(200).send(buffer);
    } catch (err) {
      if (err?.name === 'AbortError') {
        const msg = 'Tempo limite excedido ao exportar CSV da API de conversas.';
        return res.status(504).json({ erro: msg, error: msg });
      }
      const msg = 'Falha de comunicação com a API de conversas.';
      return res.status(502).json({ erro: msg, error: msg });
    }
  };

  router.get('/conversas/csv', auth, csvHandler);
  router.get('/csv', auth, csvHandler);

  return router;
}

