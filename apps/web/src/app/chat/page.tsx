import { connection } from "next/server";
import { z } from "zod";
import { capabilities } from "@twiggy/contracts/auth";
import Home from "./home";

async function demoEnabled() {
  // Service bindings exist only at request time. Standalone Docker builds keep their existing demo.
  if (!process.env.API_INTERNAL_URL) return process.env.VERCEL !== "1";
  const url = z.url({ protocol: /^https?$/ }).parse(process.env.API_INTERNAL_URL);
  try {
    const response = await fetch(new URL("/internal/capabilities", url), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    return response.ok && capabilities.parse(await response.json()).demo;
  } catch {
    return false;
  }
}

export default async function Page() {
  await connection();
  return <Home demo={await demoEnabled()} />;
}
