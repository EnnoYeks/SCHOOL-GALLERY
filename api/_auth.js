const { cert, getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

function firebaseAuth() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  }
  if (!getApps().length) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    initializeApp({ credential: cert(serviceAccount), projectId: "school-gallery-62032" });
  }
  return getAuth();
}

async function requireAdmin(req, res) {
  const header = String(req.headers.authorization || "");
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) {
    res.status(401).json({ error: "No token" });
    return null;
  }

  const allowedEmails = String(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (!allowedEmails.length || !process.env.FIREBASE_SERVICE_ACCOUNT) {
    res.status(503).json({ error: "Admin authentication is not configured" });
    return null;
  }

  let auth;
  try {
    auth = firebaseAuth();
  } catch (error) {
    console.error("[api/admin auth] Firebase initialization failed:", error.message);
    res.status(503).json({ error: "Admin authentication is not configured" });
    return null;
  }

  try {
    const decoded = await auth.verifyIdToken(token, true);
    if (decoded.email_verified !== true) {
      res.status(403).json({ error: "Email not verified" });
      return null;
    }
    const email = String(decoded.email || "").trim().toLowerCase();
    if (!email || !allowedEmails.includes(email)) {
      res.status(403).json({ error: "Not admin" });
      return null;
    }
    return decoded;
  } catch (error) {
    res.status(401).json({ error: "Bad token" });
    return null;
  }
}

module.exports = { requireAdmin, firebaseAuth };
