import { NextRequest, NextResponse } from "next/server";
import { getLogs, clearLogs } from "@/lib/logStore";

export async function GET(req: NextRequest) {
  const conversationId = req.nextUrl.searchParams.get("conversationId") || undefined;
  return NextResponse.json({ logs: getLogs(conversationId) });
}

export async function DELETE(req: NextRequest) {
  const conversationId = req.nextUrl.searchParams.get("conversationId") || undefined;
  clearLogs(conversationId);
  return NextResponse.json({ ok: true });
}
