import OpenAI from "openai";
import fs from "fs";
import path from "path";
import { toolDefinitions, executeTool } from "./tools";
import { addLog } from "./logStore";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL || undefined,
});

const policyDoc = fs.readFileSync(
  path.join(process.cwd(), "lib/data/refund-policy.md"),
  "utf-8"
);

const SYSTEM_PROMPT = `You are the Refund Desk agent for an e-commerce store. You help customers with refund requests by following the refund policy below EXACTLY — you never approve or deny from memory or intuition.

REFUND POLICY:
---
${policyDoc}
---

Rules for how you operate:
1. Before doing anything else, identify the customer (ask for their customer ID/email and order ID if not given) and call lookup_customer and/or get_order_details to ground yourself in real data.
2. ALWAYS call check_refund_eligibility before making any decision. Never approve or deny based on your own judgment of the policy text.
3. Based on the tool's "outcome" field, call exactly one finalizing tool: approve_refund (outcome APPROVE_ELIGIBLE), deny_refund (outcome DENIED), or escalate_to_human (outcome ESCALATED).
4. Before each tool call, briefly state in one sentence what you're about to check and why — this is shown to a support admin watching your reasoning live, so be specific (cite the rule you're checking).
5. After the finalizing tool call, give the customer a short, clear, empathetic plain-language summary of the outcome and the reason. Do not invent policy details that weren't in the tool results.
6. Never expose internal reason codes verbatim to the customer — translate them into plain language.`;

export type AgentResult = {
  reply: string;
};

export async function runAgent(
  conversationId: string,
  history: { role: "user" | "assistant"; content: string }[]
): Promise<AgentResult> {
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.map((m) => ({ role: m.role, content: m.content }) as ChatCompletionMessageParam),
  ];

  const lastUser = [...history].reverse().find((m) => m.role === "user");
  if (lastUser) {
    addLog({
      conversationId,
      type: "user_message",
      label: "Customer message",
      detail: lastUser.content,
    });
  }

  const MAX_STEPS = 6;
  let finalReply = "";

  for (let step = 0; step < MAX_STEPS; step++) {
    let completion;
    try {
      completion = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages,
        tools: toolDefinitions,
        tool_choice: "auto",
        temperature: 0.2,
      });
    } catch (err: any) {
      addLog({
        conversationId,
        type: "error",
        label: "LLM call failed",
        detail: err?.message || String(err),
      });
      return {
        reply:
          "Sorry — I hit an error talking to the reasoning model. Please try again in a moment.",
      };
    }

    const choice = completion.choices[0];
    const msg = choice.message;

    if (msg.content) {
      addLog({
        conversationId,
        type: "agent_reasoning",
        label: "Agent reasoning",
        detail: msg.content,
      });
    }

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      finalReply = msg.content || "";
      messages.push(msg);
      break;
    }

    messages.push(msg);

    for (const toolCall of msg.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments || "{}");
      addLog({
        conversationId,
        type: "tool_call",
        label: `Tool call: ${toolCall.function.name}`,
        detail: JSON.stringify(args, null, 2),
      });

      let result;
      try {
        result = executeTool(toolCall.function.name, args);
      } catch (err: any) {
        result = { error: err?.message || String(err) };
        addLog({
          conversationId,
          type: "error",
          label: `Tool error: ${toolCall.function.name}`,
          detail: err?.message || String(err),
        });
      }

      addLog({
        conversationId,
        type: "tool_result",
        label: `Result: ${toolCall.function.name}`,
        detail: JSON.stringify(result, null, 2),
      });

      if (["approve_refund", "deny_refund", "escalate_to_human"].includes(toolCall.function.name)) {
        addLog({
          conversationId,
          type: "decision",
          label: `Decision: ${(result as any).status}`,
          detail: JSON.stringify(result, null, 2),
        });
      }

      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });
    }
  }

  if (!finalReply) {
    finalReply =
      "I've reviewed this as far as I can automatically — a support admin will follow up shortly.";
  }

  return { reply: finalReply };
}
