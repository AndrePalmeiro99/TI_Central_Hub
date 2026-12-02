import jwt from 'jsonwebtoken';

export const JWT_SECRET = process.env.JWT_SECRET || 'ti_dashboard_secret_key_change_in_prod';

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = (authHeader && authHeader.split(' ')[1]) || req.cookies?.session_token;
  if (!token) {
    return res.status(401).json({ error: 'Token de autenticação ausente.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido ou expirado.' });
    }
    req.user = user;
    next();
  });
};

export const requireAdmin = (req, res, next) => {
  const adminRoles = ['admin', 'administrator', 'manager'];
  if (!adminRoles.includes(req.user?.role)) {
    return res.status(403).json({ error: 'Acesso restrito a administradores.' });
  }
  next();
};

export const authenticateTokenOptional = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = (authHeader && authHeader.split(' ')[1]) || req.cookies?.session_token;
  if (!token) {
    req.user = null;
    return next();
  }
  jwt.verify(token, JWT_SECRET, (err, user) => {
    req.user = err ? null : user;
    next();
  });
};

export const authenticateJwtOrApiKey = (apiKeyEnvName = 'CONVERSAS_API_KEY') => (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
  const cookieToken = req.cookies?.session_token || '';

  const configuredApiKey = (process.env[apiKeyEnvName] || '').trim();
  if (
    configuredApiKey &&
    (bearer === configuredApiKey || headerKey === configuredApiKey || queryToken === configuredApiKey)
  ) {
    req.user = { role: 'api_key', authType: 'api_key' };
    return next();
  }

  const jwtToken = bearer || cookieToken;
  if (!jwtToken) {
    return res.status(401).json({ error: 'Não autorizado. Informe um token JWT válido ou X-API-Key.' });
  }

  jwt.verify(jwtToken, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({ error: 'Token inválido ou expirado.' });
    }
    req.user = user;
    return next();
  });
};

