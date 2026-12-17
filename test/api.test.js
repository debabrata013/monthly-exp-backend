const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");
const { closeDatabase, initDatabase } = require("../src/db");

let server;
let baseUrl;

before(async () => {
  await initDatabase(":memory:");
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
});

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  return { status: response.status, body };
}

describe("monthly-exp-backend SQLite3 API", () => {
  let userAToken = "";
  let userBToken = "";
  let createdExpenseId = "";

  it("reports healthy sqlite3 service and allows local frontend CORS", async () => {
    const res = await api("/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.database, "sqlite3");

    const preflight = await fetch(`${baseUrl}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://127.0.0.1:3123",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type, Authorization",
      },
    });
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "http://127.0.0.1:3123",
    );
  });

  it("registers a user, rejects duplicate email, and logs in", async () => {
    const reg = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Priya Nair",
        email: "priya@example.com",
        password: "Password123",
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.email, "priya@example.com");
    assert.ok(reg.body.token);
    userAToken = reg.body.token;

    const dup = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Priya Two",
        email: "priya@example.com",
        password: "Password123",
      }),
    });
    assert.equal(dup.status, 409);

    const badLogin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "priya@example.com",
        password: "WrongPassword",
      }),
    });
    assert.equal(badLogin.status, 401);

    const login = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "priya@example.com",
        password: "Password123",
      }),
    });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);
    userAToken = login.body.token;
  });

  it("creates, lists, summarizes, updates, and deletes expenses for authenticated user", async () => {
    const createRes = await api("/api/expenses", {
      method: "POST",
      headers: { Authorization: `Bearer ${userAToken}` },
      body: JSON.stringify({
        title: "Monthly apartment rent",
        amount: 18000,
        category: "housing",
        date: "2026-12-02",
        note: "NEFT transfer",
      }),
    });
    assert.equal(createRes.status, 201);
    createdExpenseId = createRes.body.expense.id;
    assert.equal(createRes.body.expense.amount, 18000);

    const listRes = await api("/api/expenses?month=2026-12", {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.expenses.length, 1);

    const summaryRes = await api("/api/expenses/summary?month=2026-12", {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(summaryRes.status, 200);
    assert.equal(summaryRes.body.totalAmount, 18000);
    assert.equal(summaryRes.body.breakdown[0].category, "housing");

    const patchRes = await api(`/api/expenses/${createdExpenseId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${userAToken}` },
      body: JSON.stringify({
        title: "Monthly apartment rent updated",
        amount: 18500.5,
        category: "housing",
        date: "2026-12-02",
        note: "Revised rent",
      }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.expense.amount, 18500.5);

    // Another user cannot edit or delete User A's expense
    const userB = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Rohan Das",
        email: "rohan@example.com",
        password: "Password123",
      }),
    });
    userBToken = userB.body.token;

    const forbiddenDelete = await api(`/api/expenses/${createdExpenseId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(forbiddenDelete.status, 404);

    const delRes = await api(`/api/expenses/${createdExpenseId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.deletedId, createdExpenseId);
  });
});
