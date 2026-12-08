# SciCalc Studio

Full-stack scientific calculator web application with a React + Tailwind CSS frontend (`/client`) and a Node.js + Express backend (`/server`) powered by a custom Shunting-Yard math evaluator (`/shared/mathEngine.ts`).

## Project Structure

- `/client`: React UI (`App.tsx`, `Display`, `Keypad`, `HistoryPanel`, `ThemeToggle`, API client, keyboard shortcuts, and live preview fallback)
- `/server`: Express API (`app.ts`), request validation wrapper (`evaluator.ts`), JSON-file history store (`historyStore.ts`), and unit tests (`evaluator.test.ts`)
- `/shared`: Safe zero-`eval` tokenizer, Shunting-Yard parser, and RPN evaluator (`mathEngine.ts`)
- `/server.ts`: Entry point mounting Express API routes and Vite middleware on port 3000

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Testing & Building

```bash
npm test      # Run unit tests for expression evaluation
npm run lint  # TypeScript check
npm run build # Production Vite bundle
```

## API Endpoints

- `GET /api/health` — Server status check
- `POST /api/calculate` — Evaluates `{ expression, angleMode, ans }`
- `GET /api/history` — Returns the last 50 persisted calculations
- `POST /api/history` — Saves a calculation `{ expression, result, angleMode, timestamp }`
- `DELETE /api/history` — Clears persisted calculation history
