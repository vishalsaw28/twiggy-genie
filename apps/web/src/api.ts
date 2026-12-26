import { z } from "zod";
import { errorResponse } from "@twiggy/contracts/auth";
import { event, type ChatEvent, type ChatMessage } from "@twiggy/contracts/chat";
const base = z
  .union([
    z.literal(""),
    z.url({ protocol: /^https?$/ }).refine((value) => new URL(value).origin === value),
  ])
  .parse(process.env.NEXT_PUBLIC_API_URL ?? "");
async function request(
  path: string,
  token: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  const response = await fetch(base + "/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const result = errorResponse.safeParse(await response.json());
    throw Error(result.data?.error ?? "Request failed. Please retry.");
  }
  return response;
}
export async function api<T>(
  schema: z.ZodType<T>,
  path: string,
  token = "",
  body?: unknown,
  method?: string,
) {
  return schema.parse(await (await request(path, token, body, method)).json());
}
export async function stream(token: string, input: ChatMessage, receive: (e: ChatEvent) => void) {
  const response = await request("chat", token, input);
  if (!response.body) throw Error("Chat is unavailable.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    complete = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const e = event.parse(JSON.parse(line));
      receive(e);
      if (e.type === "result") complete = true;
    }
  }
  if (!complete) throw Error("Connection interrupted. Check the cart before retrying.");
}
