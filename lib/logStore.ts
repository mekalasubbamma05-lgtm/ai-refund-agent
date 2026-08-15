import { randomUUID } from "crypto";

export type LogEntry = {
  id: string;
  timestamp: string;
  conversationId: string;
  type: "user_message" | "agent_reasoning" | "tool_call" | "tool_result" | "decision" | "error";
  label: string;
  detail: string;
};

// Module-level singleton — persists across requests within the same
// running Next.js server process. Good enough for a demo; swap for a
// real datastore (Redis/Postgres) in production.
const globalForLogs = globalThis as unknown as { __refundAgentLogs?: LogEntry[] };

if (!globalForLogs.__refundAgentLogs) {
  globalForLogs.__refundAgentLogs = [];
}

export const logStore = globalForLogs.__refundAgentLogs;

export function addLog(entry: Omit<LogEntry, "id" | "timestamp">) {
  const full: LogEntry = {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  logStore.push(full);
  // Keep the log bounded for a long-running demo session.
  if (logStore.length > 500) {
    logStore.splice(0, logStore.length - 500);
  }
  return full;
}

export function getLogs(conversationId?: string) {
  if (!conversationId) return logStore;
  return logStore.filter((l) => l.conversationId === conversationId);
}

export function clearLogs(conversationId?: string) {
  if (!conversationId) {
    logStore.length = 0;
    return;
  }
  const remaining = logStore.filter((l) => l.conversationId !== conversationId);
  logStore.length = 0;
  logStore.push(...remaining);
}
