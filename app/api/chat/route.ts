import { NextRequest, NextResponse } from "next/server";
import { runAgent } from "@/lib/agent";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { conversationId, history } = body as {
      conversationId: string;
      history: { role: "user" | "assistant"; content: string }[];
    };

    if (!conversationId || !Array.isArray(history)) {
      return NextResponse.json({ error: "Missing conversationId or history." }, { status: 400 });
    }

    const result = await runAgent(conversationId, history);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Unknown error" }, { status: 500 });
  }
}
