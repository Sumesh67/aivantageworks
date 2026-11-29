import Anthropic from "@anthropic-ai/sdk";
import { CONTACT_EMAIL } from "@/lib/site";
import {
  LIMITS,
  parseTakeMessage,
  parseTurns,
  RECEPTIONIST_MODEL,
  SYSTEM_PROMPT,
  TAKE_MESSAGE_TOOL,
  type TakeMessageInput,
} from "@/lib/receptionist";

export const runtime = "nodejs";
export const maxDuration = 30;

const FALLBACK =
  "Sorry, I'm having trouble right now. You can email us at support@aivantageworks.com and a person will get back to you.";

/* ---------- in-memory limits (per function instance) ---------- */
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 20_000) hits.clear();
  return recent.length > max;
}
const ipOf = (req: Request) =>
  req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
const reply = (text: string, status = 200, extra: Record<string, unknown> = {}) =>
  Response.json({ reply: text, ...extra }, { status, headers: { "cache-control": "no-store" } });

/* ---------- the one tool: email a message to the team ---------- */
async function sendMessage(m: TakeMessageInput): Promise<string> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "Error: messages can't be sent right now. Ask the visitor to email support@aivantageworks.com instead.";
  const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.contact) ? m.contact : undefined;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.RECEPTIONIST_FROM ?? "AIVantageWorks Receptionist <receptionist@aivantageworks.com>",
      to: [CONTACT_EMAIL],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: `Website message from ${m.name}${m.business ? ` (${m.business})` : ""}`,
      text: `Taken by the AI receptionist on aivantageworks.com.\n\nName: ${m.name}\nContact: ${m.contact}\nBusiness: ${m.business || "-"}\n\nMessage:\n${m.message}\n`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    console.error("receptionist email failed", res.status, (await res.text()).slice(0, 200));
    return "Error: the message didn't send. Apologise and ask the visitor to email support@aivantageworks.com.";
  }
  return "Sent. Tell the visitor the team will be in touch, without promising when.";
}

export async function POST(req: Request) {
  const ip = ipOf(req);
  if (limited(`r:${ip}`, LIMITS.perIpPerMinute, 60_000)) {
    return reply("You're going a bit fast for me. Please wait a moment and try again.", 429);
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return reply(FALLBACK, 400);
  }
  const turns = parseTurns(body);
  if (!turns) return reply("Sorry, I couldn't read that. Please try again, or start a new conversation.", 400);

  if (!process.env.ANTHROPIC_API_KEY) {
    return reply("The receptionist isn't switched on yet. Please email support@aivantageworks.com and we'll get back to you.", 503);
  }

  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = turns.map((t) => ({ role: t.role, content: t.text }));
  let messageSent = false;

  try {
    // Short loop: at most one tool call per visitor turn, then the spoken reply.
    for (let i = 0; i < 3; i++) {
      const response = await client.messages.create({
        model: RECEPTIONIST_MODEL,
        max_tokens: 4096, // replies are a few spoken sentences; thinking counts toward this
        output_config: { effort: "low" }, // fast answers on a live call
        cache_control: { type: "ephemeral" }, // system prompt + tool are stable, so they cache
        system: SYSTEM_PROMPT,
        tools: [TAKE_MESSAGE_TOOL],
        messages,
      });

      if (response.stop_reason === "refusal") {
        return reply("I can't help with that, but I'm happy to answer questions about our services or take a message for the team.");
      }

      if (response.stop_reason === "tool_use") {
        messages.push({ role: "assistant", content: response.content });
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of response.content) {
          if (block.type !== "tool_use") continue;
          let result = "Error: unknown tool.";
          if (block.name === TAKE_MESSAGE_TOOL.name) {
            const input = parseTakeMessage(block.input);
            if (!input) result = "Error: some details were missing. Ask the visitor for their name, contact and message.";
            else if (limited(`m:${ip}`, LIMITS.messagesPerIpPerDay, 86_400_000))
              result = "Error: too many messages today from this visitor. Ask them to email support@aivantageworks.com.";
            else {
              result = await sendMessage(input);
              messageSent = result.startsWith("Sent");
            }
          }
          results.push({ type: "tool_result", tool_use_id: block.id, content: result, is_error: result.startsWith("Error") });
        }
        messages.push({ role: "user", content: results });
        continue;
      }

      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join(" ")
        .trim();
      return reply(text || FALLBACK, 200, { messageSent });
    }
    return reply(FALLBACK, 200, { messageSent });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return reply("I'm a little busy right now. Please try again in a minute, or email support@aivantageworks.com.", 503);
    }
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("receptionist: Anthropic key rejected");
    } else if (error instanceof Anthropic.APIError) {
      console.error("receptionist: Claude API error", error.status, error.message);
    } else {
      console.error("receptionist: unexpected error", error);
    }
    return reply(FALLBACK, 502);
  }
}
