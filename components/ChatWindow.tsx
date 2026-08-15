"use client";

import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";

type Message = { role: "user" | "assistant"; content: string };

const STARTER: Message = {
  role: "assistant",
  content:
    "Hi, I'm the Refund Desk agent. Tell me your customer ID or email and the order you'd like refunded, and I'll take a look against our policy.",
};

export default function ChatWindow({ conversationId }: { conversationId: string }) {
  const [messages, setMessages] = useState<Message[]>([STARTER]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceSupported(false);
      return;
    }
    setVoiceSupported(true);
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recognitionRef.current = recognition;
  }, []);
  
  function toggleListening() {
    if (!recognitionRef.current) return;
    if (listening) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setListening(false);
    } else {
      try {
        setInput("");
        recognitionRef.current.start();
        setListening(true);
      } catch {
        // Already started (can happen on a fast double-click) — ignore.
      }
    }
  }

  

  function speak(text: string) {
    if (!voiceReplies || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  }

  async function send(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, history: next }),
      });
      const data = await res.json();
      if (data.error) {
        setMessages((m) => [...m, { role: "assistant", content: `Error: ${data.error}` }]);
      } else {
        setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
        speak(data.reply);
      }
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", content: "Network error — please try again." }]);
    } finally {
      setLoading(false);
    }
  }

  const quickFills = [
    "Hi, I'm CUST-1003 and I'd like a refund for ORD-8843.",
    "I'm CUST-1005, order ORD-8845 — I want my money back.",
    "This is CUST-1004, please refund ORD-8844.",
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        {messages.map((m, i) => (
          <MessageBubble key={i} role={m.role} content={m.content} />
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-ink-800 border border-ink-600 rounded-2xl rounded-bl-sm px-4 py-3 text-ink-600 text-sm font-mono">
              agent is checking policy…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-ink-700 px-6 py-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {quickFills.map((q) => (
            <button
              key={q}
              onClick={() => setInput(q)}
              className="text-xs font-mono px-2.5 py-1 rounded-full border border-ink-600 text-ink-600 hover:border-teal-500 hover:text-teal-400 transition-colors"
            >
              {q.length > 42 ? q.slice(0, 42) + "…" : q}
            </button>
          ))}
          {voiceSupported && (
            <label className="ml-auto flex items-center gap-1.5 text-xs font-mono text-ink-600">
              <input
                type="checkbox"
                checked={voiceReplies}
                onChange={(e) => setVoiceReplies(e.target.checked)}
                className="accent-teal-500"
              />
              speak replies
            </label>
          )}
        </div>
        <div className="flex gap-3">
          {voiceSupported && (
            <button
              onClick={toggleListening}
              title={listening ? "Stop listening" : "Speak your request"}
              className={`px-4 py-3 rounded-xl border text-sm transition-colors ${
                listening
                  ? "bg-coral-500 border-coral-500 text-ink-950 animate-pulse"
                  : "border-ink-600 text-ink-600 hover:border-teal-500 hover:text-teal-400"
              }`}
            >
              {listening ? "● listening…" : "🎙"}
            </button>
          )}
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Describe your refund request, or use the mic…"
            className="flex-1 bg-ink-900 border border-ink-600 rounded-xl px-4 py-3 text-sm text-paper placeholder:text-ink-600 focus:border-teal-500 outline-none"
          />
          <button
            onClick={() => send()}
            disabled={loading}
            className="px-5 py-3 rounded-xl bg-teal-500 text-ink-950 text-sm font-medium hover:bg-teal-400 disabled:opacity-40 transition-colors"
          >
            Send
          </button>
        </div>
        {!voiceSupported && (
          <p className="text-[11px] font-mono text-ink-600">
            Voice input needs Chrome or Edge — text chat works everywhere.
          </p>
        )}
      </div>
    </div>
  );
}