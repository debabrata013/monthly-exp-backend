const VALID_CATEGORIES = new Set([
  "food",
  "groceries",
  "housing",
  "utilities",
  "transport",
  "shopping",
  "health",
  "other",
]);

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validateRegisterInput(body) {
  const name = String(body?.name || "").trim();
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || "");

  if (name.length < 2 || name.length > 100) {
    return { error: "Enter your full name (2 to 100 characters)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address like name@example.com." };
  }
  if (password.length < 6 || password.length > 200) {
    return { error: "Use at least 6 characters for your password." };
  }

  return { data: { name, email, password } };
}

function validateLoginInput(body) {
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || "");

  if (!email || !password) {
    return { error: "Enter both your email and password." };
  }
  return { data: { email, password } };
}

function isValidIsoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month &&
    parsed.getDate() === day
  );
}

function isValidMonthKey(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value || ""));
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

function validateExpenseInput(body) {
  const title = String(body?.title || "").trim();
  const rawAmount = Number(body?.amount);
  const category = String(body?.category || "").trim();
  const date = String(body?.date || "").trim();
  const note = String(body?.note || "").trim();

  if (title.length < 2 || title.length > 120) {
    return { error: "Enter a description between 2 and 120 characters." };
  }
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    return { error: "Enter an amount greater than ₹0.00." };
  }
  if (rawAmount > 100_000_000) {
    return { error: "Amount cannot exceed ₹10,00,00,000." };
  }
  if (!VALID_CATEGORIES.has(category)) {
    return { error: "Choose a valid expense category." };
  }
  if (!isValidIsoDate(date)) {
    return { error: "Choose a valid YYYY-MM-DD date." };
  }
  if (note.length > 140) {
    return { error: "Note cannot exceed 140 characters." };
  }

  return {
    data: {
      title,
      amount: Math.round(rawAmount * 100) / 100,
      category,
      date,
      note,
    },
  };
}

module.exports = {
  VALID_CATEGORIES,
  normalizeEmail,
  validateRegisterInput,
  validateLoginInput,
  validateExpenseInput,
  isValidMonthKey,
};
