import { test, expect } from "@playwright/test";
import { mocked } from "./fixtures/api.mjs";

test("a first-time visitor can browse the feed and return after signing in", async ({ page }) => {
  const { calls } = await mocked(page);
  await page.goto("/");
  await expect(page).toHaveURL(/#\/home$/);
  const prompt = page.getByRole("dialog", { name: "Want to see more?" });
  await expect(prompt).toBeVisible();
  const bounds = await prompt.boundingBox();
  const viewport = page.viewportSize();
  expect(bounds.width).toBeLessThanOrEqual(viewport.width);
  if (viewport.width <= 600) {
    expect(bounds.y + bounds.height).toBeCloseTo(viewport.height, 0);
  } else {
    expect(bounds.y + bounds.height / 2).toBeCloseTo(viewport.height / 2, 0);
  }
  await prompt.getByRole("button", { name: "Continue browsing" }).click();
  await expect(page.getByRole("heading", { name: "Welcome to City4Christ" })).toBeVisible();
  const post = page.locator(".community-post").filter({ hasText: "Welcome to church this Sunday." });
  await expect(post).toBeVisible();
  expect(calls.find((call) => call.path === "/api/v1/posts").headers.authorization).toBeUndefined();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await expect(post).toBeVisible();
  await expect(prompt).toHaveCount(0);

  await page.getByRole("button", { name: /New here\?/ }).click();
  await expect(page).toHaveURL(/#\/welcome$/);
  await page.goBack();
  await page.getByRole("button", { name: /Messages/ }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await page.goBack();

  await post.getByRole("button", { name: "View comments (0)", exact: true }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await page.goBack();
  await page.getByRole("button", { name: "View all", exact: true }).click();
  await post.getByRole("button", { name: "Say Amen (0)", exact: true }).click();
  await expect(page).toHaveURL(/#\/login$/);
  expect(calls.some((call) => /\/(comments|reaction)$/.test(call.path))).toBe(false);

  await page.getByRole("link", { name: "Create one" }).click();
  await expect(page).toHaveURL(/#\/signup$/);
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  const loginForm = page.getByRole("form", { name: "Sign in", exact: true });
  await loginForm.getByLabel("Email", { exact: true }).fill("visitor@example.invalid");
  await loginForm.getByLabel("Password", { exact: true }).fill("ExamplePass1");
  await loginForm.getByRole("button", { name: "Sign in", exact: true }).click();
  try {
    await expect(page).toHaveURL(/#\/posts$/);
  } catch (error) {
    console.log("SIGN-IN DIAGNOSTICS", JSON.stringify({
      auth: calls.filter(({path}) => path.includes("/auth/") || path === "/api/v1/me").map(({path, method}) => [path, method]),
      alerts: await page.getByRole("alert").allTextContents(),
      active: await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.id),
      submitting: await page.getByRole("button", {name: "Signing in…"}).count(),
    }));
    throw error;
  }
  await post.getByRole("button", { name: "Say Amen (0)", exact: true }).click();
  await expect(post.getByRole("button", { name: "Remove Amen (1)", exact: true })).toBeVisible();
});

for (const [label, route, title] of [
  ["Log in", /#\/login$/, "Welcome back"],
  ["Sign up", /#\/signup$/, "Join the church"],
]) {
  test(`guest welcome prompt opens ${label}`, async ({ page }) => {
    await mocked(page);
    await page.goto("/#/home");
    const prompt = page.getByRole("dialog", { name: "Want to see more?" });
    await prompt.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(route);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Welcome to City4Christ" })).toBeVisible();
    await expect(prompt).toHaveCount(0);
  });
}

test("guest welcome prompt can be dismissed with Escape", async ({ page }) => {
  await mocked(page);
  await page.goto("/#/home");
  const prompt = page.getByRole("dialog", { name: "Want to see more?" });
  await expect(prompt.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(prompt).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Welcome to City4Christ" })).toBeVisible();
});

test("Home supports Amen and comments on the same posts shown in Community", async ({ page }) => {
  const { calls } = await mocked(page, { signedIn: true });
  const loaded = page.waitForRequest(r => new URL(r.url()).pathname === "/api/v1/posts");
  await page.goto("/#/home");
  expect(new URL((await loaded).url()).searchParams.get("limit")).toBe("3");
  const post = page.locator('.home-posts-feed .community-post').filter({ hasText: "Welcome to church this Sunday." });
  await expect(post).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Want to see more?" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Church community", exact: true })).toHaveCount(0);
  await post.getByRole("button", { name: "Say Amen (0)", exact: true }).click();
  await expect(post.getByRole("button", { name: "Remove Amen (1)", exact: true })).toHaveAttribute("aria-pressed", "true");
  await post.getByRole("button", { name: "View comments (0)", exact: true }).click();
  await post.getByLabel("Write a comment", { exact: true }).fill("Joining in prayer from Home.");
  await post.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(post.locator('.post-comment')).toContainText("Joining in prayer from Home.");
  await expect(post.getByRole("button", { name: "Hide comments (1)", exact: true })).toBeVisible();
  expect(calls.find(c => c.path.endsWith('/comments') && c.method === 'POST').body).toEqual({ body: "Joining in prayer from Home." });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "View all", exact: true }).click();
  const samePost = page.locator('.community-post').filter({ hasText: "Welcome to church this Sunday." });
  await expect(samePost.getByRole("button", { name: "Remove Amen (1)", exact: true })).toBeVisible();
  await samePost.getByRole("button", { name: "View comments (1)", exact: true }).click();
  await expect(samePost.locator('.post-comment')).toContainText("Joining in prayer from Home.");
});

test("failed Amen restores its count and a successful retry clears the error without refreshing", async ({ page }) => {
  await mocked(page, { signedIn: true });
  let fail = true;
  await page.route("**/api/v1/posts/*/reaction", async route => {
    if (!fail) return route.fallback();
    fail = false;
    return route.fulfill({ status: 503, json: { error: { code: "unavailable", message: "Reaction temporarily unavailable." } } });
  });
  await page.goto("/#/home");
  const post = page.locator('.home-posts-feed .community-post').filter({ hasText: "Welcome to church this Sunday." });
  await post.getByRole("button", { name: "Say Amen (0)", exact: true }).click();
  await expect(post.getByRole("alert")).toContainText("Reaction temporarily unavailable");
  await expect(post.getByRole("button", { name: "Say Amen (0)", exact: true })).toBeEnabled();
  await post.getByRole("button", { name: "Say Amen (0)", exact: true }).click();
  await expect(post.getByRole("button", { name: "Remove Amen (1)", exact: true })).toBeVisible();
  await expect(post.getByRole("alert")).toHaveCount(0);
});
