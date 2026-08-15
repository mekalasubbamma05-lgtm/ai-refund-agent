"use client";

import { useEffect, useState } from "react";
import ChatWindow from "@/components/ChatWindow";
import Link from "next/link";

export default function Home() {
  const [conversationId, setConversationId] = useState<string | null>(null);

  useEffect(() => {
    setConversationId("conv-" + Math.random().toString(36).slice(2, 10));
  }, []);

  if (!conversationId) {
    return (
      <main className="min-h-screen bg-ink-950 flex items-center justify-center">
        <p className="text-ink-600 font-mono text-sm">loading…</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-ink-950 flex flex-col">
      <header className="border-b border-ink-700 px-6 py-4 flex items-center justify-between">
        <div>
          <p className="font-display text-2xl text-paper">Refund Desk</p>
          <p className="text-xs font-mono text-ink-600 mt-0.5">
            session · {conversationId}
          </p>
        </div>
        <Link
          href="/admin"
          className="text-xs font-mono px-3 py-1.5 rounded-full border border-ink-600 text-ink-600 hover:border-amber-500 hover:text-amber-400 transition-colors"
        >
          view admin trace →
        </Link>
      </header>

      <div className="flex-1 max-w-2xl w-full mx-auto flex flex-col min-h-0">
        <ChatWindow conversationId={conversationId} />
      </div>
    </main>
  );
}