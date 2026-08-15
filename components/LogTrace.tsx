"use client";

import { useEffect, useRef, useState } from "react";

type LogEntry = {
  id: string;
  timestamp: string;
  conversationId: string;
  type: "user_message" | "agent_reasoning" | "tool_call" | "tool_result" | "decision" | "error";
  label: string;
  detail: string;
};

const TYPE_META: Record<
  LogEntry["type"],
  { chip: string; chipClass: string; textClass: string }
> = {
  user_message: { chip: "CUSTOMER", chipClass: "bg-ink-700 text-paper", textClass: "text-paper" },
  agent_reasoning: { chip: "REASONING", chipClass: "bg-teal-600/30 text-teal-400", textClass: "text-teal-100" },
  tool_call: { chip: "TOOL CALL", chipClass: "bg-amber-600/30 text-amber-400", textClass: "text-amber-100" },
  tool_result: { chip: "RESULT", chipClass: "bg-ink-600/60 text-ink-600", textClass: "text-ink-600" },
  decision: { chip: "DECISION", chipClass: "bg-coral-600/30 text-coral-400", textClass: "text-paper" },
  error: { chip: "ERROR", chipClass: "bg-coral-600 text-paper", textClass: "text-coral-400" },
};

function decisionChipOverride(detail: string) {
  try {
    const parsed = JSON.parse(detail);
    if (parsed.status === "APPROVED") return { chip: "APPROVED", chipClass: "bg-teal-500/30 text-teal-400" };
    if (parsed.status === "DENIED") return { chip: "DENIED", chipClass: "bg-coral-500/30 text-coral-400" };
    if (parsed.status === "ESCALATED") return { chip: "ESCALATED", chipClass: "bg-amber-500/30 text-amber-400" };
  } catch {
    // not JSON, ignore
  }
  return null;
}

export default function LogTrace() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [paused, setPaused] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      if (paused) return;
      try {
        const res = await fetch("/api/logs", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) setLogs(data.logs || []);
      } catch {
        // ignore transient errors
      }
    }
    poll();
    const interval = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [paused]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs.length]);

  async function clearAll() {
    await fetch("/api/logs", { method: "DELETE" });
    setLogs([]);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-4 border-b border-ink-700">
        <div>
          <p className="font-display text-xl text-paper">Decision Trace</p>
          <p className="text-xs font-mono text-ink-600">
            {logs.length} entries · live reasoning ledger
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPaused((p) => !p)}
            className="text-xs font-mono px-3 py-1.5 rounded-full border border-ink-600 text-ink-600 hover:text-paper hover:border-paper transition-colors"
          >
            {paused ? "resume" : "pause"}
          </button>
          <button
            onClick={clearAll}
            className="text-xs font-mono px-3 py-1.5 rounded-full border border-ink-600 text-ink-600 hover:text-coral-400 hover:border-coral-500 transition-colors"
          >
            clear
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 font-mono text-sm space-y-3">
        {logs.length === 0 && (
          <p className="text-ink-600">
            No activity yet — send a message from the customer chat to see the agent's
            reasoning trace appear here in real time.
          </p>
        )}
        {logs.map((log, i) => {
          const meta = TYPE_META[log.type];
          const override = log.type === "decision" ? decisionChipOverride(log.detail) : null;
          const chip = override?.chip || meta.chip;
          const chipClass = override?.chipClass || meta.chipClass;
          const time = new Date(log.timestamp).toLocaleTimeString("en-IN", { hour12: false });

          return (
            <div key={log.id} className="border border-ink-700 rounded-lg px-3 py-2.5 bg-ink-900/60">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-ink-600 text-xs w-6 text-right">{i + 1}</span>
                <span className="text-ink-600 text-xs">{time}</span>
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${chipClass}`}>
                  {chip}
                </span>
                <span className="text-ink-600 text-xs">{log.label}</span>
              </div>
              <pre className={`whitespace-pre-wrap text-[13px] leading-snug ${meta.textClass}`}>
                {log.detail}
              </pre>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
}
