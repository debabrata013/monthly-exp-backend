# Monthly Expense Backend (Node.js + SQLite3)

Express REST API backed by `sqlite3` for the `monthly-exp` Next.js frontend.

## Run locally

```bash
cp .env.example .env
npm install
npm start
```

API listens on `http://localhost:5000` by default and persists SQLite data in `./data/monthly-exp.db`.

## Run tests

```bash
npm test
```

## Run with Docker

```bash
docker build -t monthly-exp-backend .
docker run -d --name monthly-exp-backend -p 5000:5000 -v monthly_exp_sqlite:/app/data monthly-exp-backend
```

Or using Docker Compose:

```bash
docker compose up --build -d
```

## Endpoints

- `GET /health` — Service & SQLite health check
- `POST /api/auth/register` — Create user account and session
- `POST /api/auth/login` — Sign in with email and password
- `POST /api/auth/demo` — Sign into sample demo ledger (synthetic INR data)
- `GET /api/auth/me` — Verify active session token/cookie
- `POST /api/auth/logout` — Revoke session
- `GET /api/expenses?month=YYYY-MM` — List expenses for authenticated user
- `GET /api/expenses/summary?month=YYYY-MM` — Monthly total and category breakdown
- `POST /api/expenses` — Insert an expense
- `PUT|PATCH /api/expenses/:id` — Edit an expense
- `DELETE /api/expenses/:id` — Delete an expense
