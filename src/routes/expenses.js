const express = require("express");
const { all, get, run } = require("../db");
const { requireAuth } = require("../middleware/auth");
const { createId } = require("../security");
const { isValidMonthKey, validateExpenseInput } = require("../validation");

const router = express.Router();

function formatExpenseRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    amount: Number(row.amount),
    category: row.category,
    date: row.date,
    note: row.note || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const month = req.query.month;
    let rows;

    if (month !== undefined) {
      if (!isValidMonthKey(month)) {
        return res
          .status(400)
          .json({ error: "Month parameter must use YYYY-MM format." });
      }
      rows = await all(
        `SELECT id, user_id, title, amount, category, date, note, created_at, updated_at
         FROM expenses
         WHERE user_id = ? AND date LIKE ?
         ORDER BY date DESC, created_at DESC`,
        [req.user.id, `${month}-%`],
      );
    } else {
      rows = await all(
        `SELECT id, user_id, title, amount, category, date, note, created_at, updated_at
         FROM expenses
         WHERE user_id = ?
         ORDER BY date DESC, created_at DESC`,
        [req.user.id],
      );
    }

    res.json({ expenses: rows.map(formatExpenseRow) });
  } catch (error) {
    next(error);
  }
});

router.get("/summary", async (req, res, next) => {
  try {
    const month = String(req.query.month || "");
    if (!isValidMonthKey(month)) {
      return res
        .status(400)
        .json({ error: "Query parameter month=YYYY-MM is required." });
    }

    const categoryRows = await all(
      `SELECT category, SUM(amount) AS total, COUNT(*) AS count
       FROM expenses
       WHERE user_id = ? AND date LIKE ?
       GROUP BY category
       ORDER BY total DESC`,
      [req.user.id, `${month}-%`],
    );

    let totalAmount = 0;
    let count = 0;
    for (const row of categoryRows) {
      totalAmount += Number(row.total);
      count += Number(row.count);
    }

    const breakdown = categoryRows.map((row) => {
      const catTotal = Math.round(Number(row.total) * 100) / 100;
      return {
        category: row.category,
        total: catTotal,
        count: Number(row.count),
        sharePercent: totalAmount > 0 ? (catTotal / totalAmount) * 100 : 0,
      };
    });

    res.json({
      monthKey: month,
      totalAmount: Math.round(totalAmount * 100) / 100,
      count,
      averageAmount:
        count > 0 ? Math.round((totalAmount / count) * 100) / 100 : 0,
      breakdown,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = validateExpenseInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const id = createId("exp");
    const nowIso = new Date().toISOString();
    const { title, amount, category, date, note } = parsed.data;

    await run(
      `INSERT INTO expenses
        (id, user_id, title, amount, category, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.user.id, title, amount, category, date, note, nowIso, nowIso],
    );

    const created = await get(
      `SELECT id, user_id, title, amount, category, date, note, created_at, updated_at
       FROM expenses
       WHERE id = ? AND user_id = ?`,
      [id, req.user.id],
    );

    res.status(201).json({ expense: formatExpenseRow(created) });
  } catch (error) {
    next(error);
  }
});

async function handleUpdateExpense(req, res, next) {
  try {
    const parsed = validateExpenseInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const existing = await get(
      "SELECT id FROM expenses WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (!existing) {
      return res.status(404).json({ error: "Expense not found." });
    }

    const nowIso = new Date().toISOString();
    const { title, amount, category, date, note } = parsed.data;

    await run(
      `UPDATE expenses
       SET title = ?, amount = ?, category = ?, date = ?, note = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [title, amount, category, date, note, nowIso, req.params.id, req.user.id],
    );

    const updated = await get(
      `SELECT id, user_id, title, amount, category, date, note, created_at, updated_at
       FROM expenses
       WHERE id = ? AND user_id = ?`,
      [req.params.id, req.user.id],
    );

    res.json({ expense: formatExpenseRow(updated) });
  } catch (error) {
    next(error);
  }
}

router.put("/:id", handleUpdateExpense);
router.patch("/:id", handleUpdateExpense);

router.delete("/:id", async (req, res, next) => {
  try {
    const result = await run(
      "DELETE FROM expenses WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: "Expense not found." });
    }

    res.json({ deletedId: req.params.id });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
