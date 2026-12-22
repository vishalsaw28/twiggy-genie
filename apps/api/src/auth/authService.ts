import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { Prisma, type Diet } from "@prisma/client";
import { z } from "zod";
import {
  profile,
  type login,
  type profilePatch,
  type evalProfile,
  type register,
  type Preferences,
} from "@twiggy/contracts/auth";
import { Problem, type Context } from "../http.js";

const centers = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
} as const;
const diets = {
  veg: "VEG",
  jain: "JAIN",
  eggetarian: "EGGETARIAN",
  nonveg: "NONVEG",
} as const satisfies Record<Preferences["diet"], Diet>;
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
const audience = "twiggy-commerce",
  issuer = "twiggy-genie";
async function issue({ env, now }: Context, userId: string) {
  const seconds = Math.floor(now().getTime() / 1000);
  return {
    token: await new SignJWT({})
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(userId)
      .setAudience(audience)
      .setIssuer(issuer)
      .setIssuedAt(seconds)
      .setExpirationTime(seconds + 3600)
      .sign(Buffer.from(env.JWT_SECRET)),
  };
}
const denied = () => new Problem(401, "UNAUTHORIZED", "Sign in again to continue.");
export async function verify(ctx: Context, header: string | undefined) {
  const bearer = header?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!bearer) throw denied();
  try {
    const { payload } = await jwtVerify(bearer, Buffer.from(ctx.env.JWT_SECRET), {
      issuer,
      audience,
      algorithms: ["HS256"],
      typ: "JWT",
      requiredClaims: ["sub", "iat", "exp"],
      currentDate: ctx.now(),
    });
    return { userId: z.cuid().parse(payload.sub), bearer };
  } catch {
    throw denied();
  }
}
async function create(
  ctx: Context,
  p: Preferences,
  credentials?: { email: string; passwordHash: string },
) {
  try {
    const user = await ctx.db.user.create({
      data: {
        ...credentials,
        diet: diets[p.diet],
        budget: p.budget,
        allergens: p.allergens,
        address: { create: p.address },
      },
    });
    return issue(ctx, user.id);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      throw new Problem(409, "EMAIL_TAKEN", "This email is registered. Try signing in.");
    throw error;
  }
}
export async function signUp(ctx: Context, input: z.infer<typeof register>) {
  const salt = randomBytes(16).toString("hex");
  return create(ctx, input, {
    email: input.email,
    passwordHash: salt + ":" + (await derive(input.password, salt)).toString("hex"),
  });
}
export async function signIn(ctx: Context, { email, password }: z.infer<typeof login>) {
  const user = await ctx.db.user.findUnique({ where: { email } });
  const [salt, hash] = user?.passwordHash?.split(":") ?? [];
  const key = await derive(password, salt ?? randomBytes(16).toString("hex"));
  if (!user || !hash || !timingSafeEqual(key, Buffer.from(hash, "hex")))
    throw new Problem(401, "LOGIN_FAILED", "Check your email and password.");
  return issue(ctx, user.id);
}
export async function createEvalUser(ctx: Context, p: z.infer<typeof evalProfile>) {
  const [latitude, longitude] = centers[p.city];
  return create(ctx, {
    ...p,
    address: { city: p.city, line1: p.city + " city centre", latitude, longitude },
  });
}
export async function readProfile(db: Prisma.TransactionClient, id: string) {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      email: true,
      diet: true,
      allergens: true,
      budget: true,
      address: { select: { line1: true, city: true, latitude: true, longitude: true } },
    },
  });
  if (!user) throw denied();
  return profile.parse({ ...user, diet: user.diet.toLowerCase() });
}
export async function editProfile(
  ctx: Context,
  id: string,
  { address, diet, ...rest }: z.infer<typeof profilePatch>,
) {
  return ctx.db.$transaction(async (db) => {
    await db.user.update({
      where: { id },
      data: {
        ...(rest.allergens && { allergens: rest.allergens }),
        ...(rest.budget && { budget: rest.budget }),
        ...(diet && { diet: diets[diet] }),
        ...(address && { address: { update: address } }),
      },
    });
    await db.cart.updateMany({
      where: { userId: id, status: "ACTIVE" },
      data: { version: { increment: 1 } },
    });
    return readProfile(db, id);
  });
}
