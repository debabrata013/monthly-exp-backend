const { get, run } = require("../db");
const { extractRequestToken, hashToken } = require("../security");

function formatPublicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    isDemo: Boolean(row.is_demo),
  };
}

async function requireAuth(req, res, next) {
  try {
    const token = extractRequestToken(req);
    if (!token) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const tokenHash = hashToken(token);
    const sessionRow = await get(
      `SELECT
        s.token_hash,
        s.expires_at,
        u.id,
        u.name,
        u.email,
        u.is_demo,
        u.created_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
      [tokenHash],
    );

    if (!sessionRow) {
      return res.status(401).json({ error: "Session is invalid or expired." });
    }

    if (Date.parse(sessionRow.expires_at) <= Date.now()) {
      await run("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]);
      return res.status(401).json({ error: "Session expired. Please sign in again." });
    }

    req.user = formatPublicUser(sessionRow);
    req.sessionTokenHash = tokenHash;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  requireAuth,
  formatPublicUser,
};
