import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }) => {
  if (baseURL) {
    // Keep the normal production build and route only this browser's requests to the test API.
    await page.route("**/api/**", (route) => {
      const { pathname, search } = new URL(route.request().url());
      return route.continue({ url: "http://127.0.0.1:4300" + pathname + search });
    });
  }
  await page.goto((baseURL ?? "http://localhost:3000") + "/chat");
});

test("offers an installable app and an offline navigation fallback without storing API data", async ({
  page,
  context,
}) => {
  const client = await context.newCDPSession(page);
  await client.send("Page.enable");
  const manifest = await client.send("Page.getAppManifest");
  expect(manifest.url).toBe(new URL("/manifest.webmanifest", page.url()).href);
  expect(manifest.errors).toEqual([]);
  expect(JSON.parse(manifest.data ?? "{}")).toMatchObject({
    start_url: "/chat",
    scope: "/",
    display: "standalone",
  });
  const worker = await page.request.get(new URL("/sw.js", page.url()).href);
  expect(worker.headers()["content-type"]).toContain("application/javascript");
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  expect((await client.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);
  for (const [path, size] of [
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["maskable-512.png", 512],
    ["apple-touch-icon.png", 180],
  ] as const) {
    expect(
      await page.evaluate(async (path) => {
        const image = new Image();
        image.src = "/" + path;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, path),
    ).toEqual([size, size]);
  }
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("shows a substitute total for two and waits for selection before preview", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Try the demo" }).click();
  await page.getByLabel("City").selectOption("Delhi");
  await page.getByLabel("Diet").selectOption("nonveg");
  await page.getByLabel("soy", { exact: true }).check();
  await page.getByRole("button", { name: "Start demo" }).click();
  await page.getByLabel("Message Genie").fill("chicken biryani for two");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(/other dishes instead/)).toBeVisible();
  await expect(page.locator(".empty")).toBeVisible();
  const first = page.locator(".choice").first();
  await expect(first.locator("strong")).toHaveText(/^2 × .+ · ₹\d+$/);
  const total = (await first.locator("strong").innerText()).split(" · ").at(-1);
  await first.getByRole("button", { name: "Add 2" }).click();
  await expect(page.locator(".controls")).toContainText("2");
  await expect(page.getByRole("button", { name: "Place order · " + total })).toBeVisible();
  await expect(page.getByText("PLACED", { exact: true })).toHaveCount(0);
});

test("demo orders, cart changes and two separate approvals", async ({ page }) => {
  await page.getByRole("button", { name: "Try the demo" }).click();
  await page.getByLabel("Budget per order").fill("10000");
  await page.getByRole("button", { name: "Start demo" }).click();
  const send = async (text: string) => {
    await page.getByLabel("Message Genie").fill(text);
    await page.getByRole("button", { name: "Send", exact: true }).click();
  };
  await send("make it two");
  await expect(page.getByText("Which dish should I change?")).toBeVisible();
  await send("order a dosa");
  const place = page.getByRole("button", { name: /Place order/ });
  await expect(place).toBeVisible();
  await send("make it two");
  await expect(page.locator(".controls")).toContainText("2");
  await expect(page.getByText("Review your order", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Add another/ }).click();
  await expect(page.locator(".controls")).toContainText("3");
  await send("make it 15");
  const ack = page.getByRole("button", { name: /Acknowledge/ });
  await expect(ack).toBeVisible();
  await expect(place).toHaveCount(0);
  await ack.click();
  await expect(page.getByText("Final confirmation")).toBeVisible();
  await expect(page.getByText("PLACED", { exact: true })).toHaveCount(0);
  await place.click();
  await expect(page.getByText("PLACED", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("CANCELLED", { exact: true })).toBeVisible();
});
