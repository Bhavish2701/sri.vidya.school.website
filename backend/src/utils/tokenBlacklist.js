const jwt = require('jsonwebtoken');

const revokedTokens = new Map();

function pruneExpiredTokens() {
  const now = Date.now();
  for (const [tok, expiresAt] of revokedTokens.entries()) {
    if (expiresAt <= now) {
      revokedTokens.delete(tok);
    }
  }
}

function revokeAccessToken(token) {
  if (!token || typeof token !== 'string') return;
  pruneExpiredTokens();
  let expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  try {
    const decoded = jwt.decode(token);
    if (decoded && decoded.exp) {
      expiresAt = decoded.exp * 1000;
    }
  } catch {
    // Use fallback TTL window if decode fails
  }
  revokedTokens.set(token, expiresAt);
}

function isAccessTokenRevoked(token) {
  if (!token) return false;
  const expiresAt = revokedTokens.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    revokedTokens.delete(token);
    return false;
  }
  return true;
}

module.exports = {
  revokeAccessToken,
  isAccessTokenRevoked,
};
