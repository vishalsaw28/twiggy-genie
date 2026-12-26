import { createHash, createHmac, randomUUID } from "node:crypto";
import { CompactEncrypt, compactDecrypt } from "jose";
import { z } from "zod";
import { preview } from "@twiggy/contracts/cart";
import { choice } from "@twiggy/contracts/chat";
import { filters, restrictions } from "@twiggy/contracts/catalog";
import { withOwner } from "../commerce/cartService.js";
import { Problem, type Context } from "../http.js";

const session = z.strictObject({
  constraints: restrictions.optional(),
  pending: z
    .strictObject({
      turn: z.uuid(),
      value: preview.pick({ confirmationId: true, requiresAdditionalConfirmation: true }),
    })
    .optional(),
  options: z.strictObject({ choices: z.array(choice), criteria: filters }).optional(),
  orderId: z.cuid().optional(),
});
export type Session = z.infer<typeof session>;

export async function beginTurn(ctx: Context, userId: string, bearer: string) {
  const tokenHash = createHash("sha256").update(bearer).digest("hex");
  const key = createHmac("sha256", ctx.env.JWT_SECRET)
    .update("chat:" + tokenHash)
    .digest();
  const lease = randomUUID();
  const now = ctx.now();
  // Release the owner row before calling the model or MCP. A terminated function cannot lock out a user indefinitely.
  const sealed = await withOwner(ctx, userId, async (db) => {
    await db.chatSession.deleteMany({ where: { expiresAt: { lte: now } } });
    const where = { userId_tokenHash: { userId, tokenHash } };
    const prior = await db.chatSession.findUnique({ where });
    if (prior?.busyUntil && prior.busyUntil > now)
      throw new Problem(409, "BUSY", "Wait for the current message to finish.");
    const lock = { lease, busyUntil: new Date(now.getTime() + 90_000) };
    if (prior) await db.chatSession.update({ where, data: lock });
    else
      await db.chatSession.create({
        data: { userId, tokenHash, ...lock, expiresAt: new Date(now.getTime() + 3_600_000) },
      });
    return prior?.sealed;
  });
  const state: Session = sealed
    ? session.parse(
        JSON.parse(
          new TextDecoder().decode(
            (
              await compactDecrypt(sealed, key, {
                keyManagementAlgorithms: ["dir"],
                contentEncryptionAlgorithms: ["A256GCM"],
              })
            ).plaintext,
          ),
        ),
      )
    : {};
  async function finish() {
    const payload = new TextEncoder().encode(JSON.stringify(session.parse(state)));
    const encrypted = await new CompactEncrypt(payload)
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .encrypt(key);
    const result = await ctx.db.chatSession.updateMany({
      where: { userId, tokenHash, lease },
      data: { sealed: encrypted, lease: null, busyUntil: null },
    });
    if (!result.count) throw new Problem(409, "STALE", "Check the cart and request a new preview.");
  }
  return { state, finish };
}
