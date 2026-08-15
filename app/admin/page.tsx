import LogTrace from "@/components/LogTrace";
import Link from "next/link";

export default function AdminPage() {
  return (
    <main className="min-h-screen bg-ink-950 flex flex-col">
      <header className="border-b border-ink-700 px-6 py-4 flex items-center justify-between">
        <div>
          <p className="font-display text-2xl text-paper">Admin — Agent Trace</p>
          <p className="text-xs font-mono text-ink-600 mt-0.5">refund desk / reasoning log</p>
        </div>
        <Link
          href="/"
          className="text-xs font-mono px-3 py-1.5 rounded-full border border-ink-600 text-ink-600 hover:border-teal-500 hover:text-teal-400 transition-colors"
        >
          ← back to chat
        </Link>
      </header>
      <div className="flex-1 max-w-3xl w-full mx-auto min-h-0">
        <LogTrace />
      </div>
    </main>
  );
}
