type Props = {
  role: "user" | "assistant";
  content: string;
};

export default function MessageBubble({ role, content }: Props) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap ${
          isUser
            ? "bg-teal-500 text-ink-950 rounded-br-sm"
            : "bg-ink-800 text-paper border border-ink-600 rounded-bl-sm"
        }`}
      >
        {content}
      </div>
    </div>
  );
}
