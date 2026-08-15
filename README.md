# Refund Desk — AI Customer Support Agent

A Next.js app where an LLM-driven agent evaluates e-commerce refund requests
against a written policy using deterministic tool calls, and either
approves, denies, or escalates them. A live admin dashboard shows the
agent's full reasoning trace — every tool call, tool result, and decision —
as it happens.

## Why it's built this way

The core design choice: **the LLM never decides refund outcomes on its
own.** It reads the policy, decides *which tool to call next*, and reports
back in plain language — but the actual eligibility math (dates, windows,
thresholds) is deterministic code in [`lib/tools.ts`](lib/tools.ts). This
keeps the agent auditable: every decision traces back to a plain function
with a testable rule, not a model's guess. The system prompt (in
[`lib/agent.ts`](lib/agent.ts)) is instructed to *always* call
`check_refund_eligibility` before finalizing anything, and to explain its
next step in one sentence before each tool call — that's what populates the
"REASONING" entries in the admin trace.

## Architecture

```
app/
  page.tsx              customer chat UI
  admin/page.tsx         admin dashboard (live reasoning trace)
  api/chat/route.ts       POST — runs one turn of the agent loop
  api/logs/route.ts       GET/DELETE — reasoning log, polled by the dashboard
lib/
  agent.ts               the agent loop (raw OpenAI function calling)
  tools.ts                tool schemas + deterministic policy logic
  logStore.ts             in-memory log store (server-side singleton)
  data/customers.json     mock CRM — 15 customers, one order each
  data/refund-policy.md   the policy document the agent is grounded in
components/
  ChatWindow.tsx, MessageBubble.tsx, LogTrace.tsx
```

**Agent loop** (`runAgent` in `lib/agent.ts`): a plain `for` loop, capped at
6 steps, that calls the OpenAI Chat Completions API with the tool schemas,
executes whatever tool(s) the model asks for, feeds results back as `tool`
messages, and repeats until the model responds with plain text instead of a
tool call. No LangGraph/CrewAI — for six tools and a linear policy-check
flow, raw function calling is more transparent to audit and simpler to
reason about than a graph framework.

**Tools exposed to the model:**
| Tool | Purpose |
|---|---|
| `lookup_customer` | CRM lookup by ID or email |
| `get_order_details` | Order lookup by order ID |
| `check_refund_eligibility` | Deterministic policy check (the source of truth) |
| `approve_refund` | Finalize an approval |
| `deny_refund` | Finalize a denial |
| `escalate_to_human` | Route to a human instead of auto-deciding |

**Reasoning log:** every step of the loop — the customer's message, the
model's short reasoning text, each tool call and its result, and the final
decision — is written to an in-memory store (`lib/logStore.ts`) tagged with
a type (`user_message`, `agent_reasoning`, `tool_call`, `tool_result`,
`decision`, `error`). The admin dashboard polls `/api/logs` every 1.5s and
renders them as a color-coded ledger. This is intentionally a simple
in-memory array, not a database — sufficient for a single running demo
process; swap in Redis/Postgres for multi-instance production use.

## Policy encoded (see `lib/data/refund-policy.md` for the full doc)

1. Final-sale items → never refundable.
2. Digital gift cards → never refundable.
3. Order not yet delivered → escalate (not a refund decision).
4. Refund window: 14 days (electronics) / 30 days (everything else) from
   delivery date.
5. Damaged/defective, reported within 7 days of delivery → window rule is
   overridden, still eligible.
6. 3+ refunds in trailing 90 days → escalate to human, don't auto-approve.
7. Refund amount = full order total (no partial refunds).

## Running locally

```bash
npm install
cp .env.example .env.local   # add your OPENAI_API_KEY
npm run dev
```

- Customer chat: [http://localhost:3000](http://localhost:3000)
- Admin trace: [http://localhost:3000/admin](http://localhost:3000/admin) (open in a second tab/window while chatting)

## Demo scenarios (mock data in `lib/data/customers.json`)

| Scenario | Try this | Expected outcome |
|---|---|---|
| Standard approval | "I'm CUST-1003, refund ORD-8843" | Delivered 12 days ago, standard window → **APPROVED** |
| Outside refund window | "I'm CUST-1001, refund ORD-8841" | Electronics, delivered 20 days ago (14-day window) → **DENIED** |
| Final sale | "I'm CUST-1005, refund ORD-8845" | `finalSale: true` → **DENIED** |
| Refund abuse | "I'm CUST-1004, refund ORD-8844" | 4 refunds in 90 days → **ESCALATED** |
| Not yet delivered | "I'm CUST-1007, refund ORD-8847" | `in_transit` → **ESCALATED** |
| Damage exception | "I'm CUST-1012, refund ORD-8852, it arrived broken" | Reported damaged within 7 days, overrides window → **APPROVED** |

## Known limitations / what's not implemented

- **Voice pipeline (bonus)**: not implemented in this version. The chat
  transport is text-only; the agent loop itself is voice-agnostic, so it
  could be wired to OpenAI's Realtime API or a Web Speech
  API browser fallback without changing `lib/agent.ts` or `lib/tools.ts`.
- **Persistence**: logs and conversations reset when the server restarts —
  in-memory only, by design for this scope.
- **Auth**: the admin dashboard is not access-controlled — add auth before
  deploying anywhere real.
- **Single order per customer** in the mock data, to keep 15 profiles easy
  to reason about in a demo; `get_order_details` is written to generalize
  to multiple orders per customer.

## Tech stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · OpenAI SDK (function
calling, `gpt-4o-mini` by default, configurable via `OPENAI_MODEL`)
