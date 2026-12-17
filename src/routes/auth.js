const express = require("express");
const { get, run } = require("../db");
const { formatPublicUser, requireAuth } = require("../middleware/auth");
const {
  clearSessionCookie,
  createId,
  createSessionToken,
  extractRequestToken,
  hashPassword,
  hashToken,
  setSessionCookie,
  verifyPassword,
} = require("../security");
const {
  validateLoginInput,
  validateRegisterInput,
} = require("../validation");

const router = express.Router();

function formatMonthKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

async function createUserSession(res, userId) {
  const session = createSessionToken();
  await run(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    [session.tokenHash, userId, session.createdAt, session.expiresAt],
  );
  setSessionCookie(res, session.token);
  return session.token;
}

router.post("/register", async (req, res, next) => {
  try {
    const parsed = validateRegisterInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const { name, email, password } = parsed.data;
    const existing = await get("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) {
      return res.status(409).json({
        error:
          "An account with this email already exists. Sign in instead or use another email.",
      });
    }

    const userId = createId("usr");
    const createdAt = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    await run(
      "INSERT INTO users (id, name, email, password_hash, is_demo, created_at) VALUES (?, ?, ?, ?, 0, ?)",
      [userId, name, email, passwordHash, createdAt],
    );

    const token = await createUserSession(res, userId);

    return res.status(201).json({
      user: {
        id: userId,
        name,
        email,
        createdAt,
        isDemo: false,
      },
      token,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const parsed = validateLoginInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const { email, password } = parsed.data;
    const userRow = await get(
      "SELECT id, name, email, password_hash, is_demo, created_at FROM users WHERE email = ?",
      [email],
    );

    if (!userRow) {
      return res.status(401).json({
        error:
          "No account matches that email and password. Check your details or create an account.",
      });
    }

    const isValid = await verifyPassword(password, userRow.password_hash);
    if (!isValid) {
      return res.status(401).json({
        error:
          "No account matches that email and password. Check your details or create an account.",
      });
    }

    const token = await createUserSession(res, userRow.id);

    return res.json({
      user: formatPublicUser(userRow),
      token,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/demo", async (req, res, next) => {
  try {
    const demoEmail = "demo@monthlyexp.local";
    let userRow = await get(
      "SELECT id, name, email, is_demo, created_at FROM users WHERE email = ?",
      [demoEmail],
    );

    if (!userRow) {
      const demoId = "usr_demo_inr";
      const createdAt = new Date().toISOString();
      const passwordHash = await hashPassword("DemoPass@123");

      await run(
        "INSERT INTO users (id, name, email, password_hash, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)",
        [demoId, "Aarav Sharma (Demo)", demoEmail, passwordHash, createdAt],
      );

      const now = new Date();
      const curMonth = formatMonthKey(now);
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonth = formatMonthKey(prevMonthDate);

      const sampleEntries = [
        {
          title: "Monthly apartment rent",
          amount: 16500,
          category: "housing",
          date: `${curMonth}-02`,
          note: "NEFT transfer to landlord",
        },
        {
          title: "BigBasket weekly groceries",
          amount: 2480,
          category: "groceries",
          date: `${curMonth}-04`,
          note: "Staples, fruit & dairy",
        },
        {
          title: "BESCOM electricity bill",
          amount: 1340,
          category: "utilities",
          date: `${curMonth}-06`,
          note: "UPI autopay",
        },
        {
          title: "Metro smart card top-up",
          amount: 800,
          category: "transport",
          date: `${curMonth}-08`,
          note: "Daily office commute",
        },
        {
          title: "South Indian lunch & filter coffee",
          amount: 420,
          category: "food",
          date: `${curMonth}-10`,
          note: "With colleagues",
        },
        {
          title: "Apollo pharmacy vitamins & refills",
          amount: 690,
          category: "health",
          date: `${curMonth}-12`,
          note: "Prescription + OTC",
        },
        {
          title: "Airtel broadband fiber plan",
          amount: 999,
          category: "utilities",
          date: `${curMonth}-14`,
          note: "Monthly internet",
        },
        {
          title: "Cotton kurta & work socks",
          amount: 1599,
          category: "shopping",
          date: `${curMonth}-15`,
          note: "Local store UPI",
        },
        {
          title: "Previous month apartment rent",
          amount: 16500,
          category: "housing",
          date: `${prevMonth}-02`,
          note: "NEFT transfer",
        },
        {
          title: "DMart household & groceries",
          amount: 3120,
          category: "groceries",
          date: `${prevMonth}-09`,
          note: "Monthly pantry stock",
        },
        {
          title: "Fuel & cab rides",
          amount: 1450,
          category: "transport",
          date: `${prevMonth}-18`,
          note: "Petrol + airport cab",
        },
      ];

      for (const entry of sampleEntries) {
        await run(
          `INSERT INTO expenses
            (id, user_id, title, amount, category, date, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId("exp"),
            demoId,
            entry.title,
            entry.amount,
            entry.category,
            entry.date,
            entry.note,
            createdAt,
            createdAt,
          ],
        );
      }

      userRow = {
        id: demoId,
        name: "Aarav Sharma (Demo)",
        email: demoEmail,
        is_demo: 1,
        created_at: createdAt,
      };
    }

    const token = await createUserSession(res, userRow.id);

    return res.json({
      user: formatPublicUser(userRow),
      token,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post("/logout", async (req, res, next) => {
  try {
    const token = extractRequestToken(req);
    if (token) {
      await run("DELETE FROM sessions WHERE token_hash = ?", [hashToken(token)]);
    }
    clearSessionCookie(res);
    res.json({ message: "Signed out" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
