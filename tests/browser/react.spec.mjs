import { fillSignupDetails, signupFields } from "./fixtures/signup.mjs";
import { test, expect } from "@playwright/test";
import { mocked } from "./fixtures/api.mjs";
test("React signup requires OTP, signs in, edits real profile and logs out", async ({
  page,
}) => {
  const { calls } = await mocked(page);
  await page.goto("/#/signup");
  await expect(page.getByRole("button", { name: "Create account", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Sign up with Google", exact: true })).toBeDisabled();
  await page.getByLabel("First name", { exact: true }).fill("Grace");
  const privacyButton = page.getByRole("button", { name: "Privacy Policy", exact: true });
  await privacyButton.click();
  const notice = page.getByRole("dialog", { name: "Privacy Policy", exact: true });
  await expect(notice.getByRole("heading", { name: "Who we are", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#\/signup$/);
  await page.keyboard.press("Escape");
  await expect(notice).toBeHidden();
  await expect(privacyButton).toBeFocused();
  await page.getByRole("button", { name: "Terms of Service", exact: true }).click();
  const terms = page.getByRole("dialog", { name: "Terms of Service", exact: true });
  await expect(terms.getByRole("heading", { name: "Using City4Christ", exact: true })).toBeVisible();
  await terms.getByRole("button", { name: "Close", exact: true }).click();
  await expect(terms).toBeHidden();
  await expect(page.getByLabel("First name", { exact: true })).toHaveValue("Grace");
  await expect(page.getByRole("checkbox", { name: /I confirm I am at least 13/ })).not.toBeChecked();
  await page.getByLabel("Last name", { exact: true }).fill("Member");
  await page
    .getByLabel("Email", { exact: true })
    .fill("tester@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a sufficiently long test password");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("a sufficiently long test password");
  await fillSignupDetails(page);
  const phone = page.getByLabel("Phone number", { exact: true });
  const phoneCountry = page.getByLabel("Phone country or region");
  await phone.fill("");
  await phoneCountry.selectOption("GB");
  await phone.fill("02079460018");
  await expect(phone).toHaveValue("020 7946 0018");
  await phone.fill("+1 202 555 0123");
  await expect(phoneCountry).toHaveValue("US");
  await phone.fill("");
  await phoneCountry.selectOption("NG");
  await phone.fill("08031234567");
  await expect(phone).toHaveValue("0803 123 4567");
  const customOccupation = page.getByLabel("Your occupation", { exact: true });
  await expect(customOccupation).toHaveCount(0);
  await page.getByLabel("Occupation", { exact: true }).selectOption({ label: "Other" });
  await customOccupation.fill(" Set designer ");
  await page.getByRole("checkbox", { name: /Show my birthday on my directory profile/ }).check();
  const socialLinks = page.getByRole("group", { name: "Social links (optional)" });
  const firstLink = socialLinks.getByRole("textbox", { name: "Social link 1" });
  await firstLink.fill("instagram.com/grace");
  await expect(socialLinks.getByText("Instagram", { exact: true })).toBeVisible();
  await socialLinks.getByRole("button", { name: "Save social link 1" }).click();
  await expect(socialLinks.getByText("instagram.com/grace", { exact: true })).toBeVisible();
  const editLink = socialLinks.getByRole("button", { name: "Edit social link 1" });
  await expect(editLink).toBeFocused();
  await editLink.click();
  await expect(firstLink).toBeFocused();
  await firstLink.fill("instagram.com/grace.updated");
  await firstLink.press("Enter");
  await expect(socialLinks.getByText("instagram.com/grace.updated", { exact: true })).toBeVisible();
  const addLink = socialLinks.getByRole("button", { name: "Add a link" });
  await addLink.click();
  const secondLink = socialLinks.getByRole("textbox", { name: "Social link 2" });
  await expect(secondLink).toBeFocused();
  await secondLink.fill("https://instagram.com.example.org/grace");
  await expect(socialLinks.getByText("Website", { exact: true })).toBeVisible();
  await addLink.click();
  await socialLinks.getByRole("textbox", { name: "Social link 3" }).fill("https://www.linkedin.com/in/grace");
  await expect(socialLinks.getByText("LinkedIn", { exact: true })).toBeVisible();
  await socialLinks.getByRole("button", { name: "Remove social link 3" }).click();
  await expect(secondLink).toBeFocused();
  await expect(socialLinks.getByText("LinkedIn", { exact: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: /I confirm I am at least 13/ }).check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Verify email", exact: true }),
  ).toBeVisible();
  expect(calls.find(({ path }) => path === "/api/v1/auth/register").body).toMatchObject({
    ...signupFields,
    occupation: "Set designer",
    showBirthday: true,
    socialLinks: ["https://instagram.com/grace.updated", "https://instagram.com.example.org/grace"],
  });
  await page.getByLabel("Verification code").fill("12345678");
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page
    .getByLabel("Email", { exact: true })
    .fill("tester@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a sufficiently long test password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Grace" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "My profile", exact: true }).click();
  await page.getByLabel("First name", { exact: true }).fill("Hope");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "saved" }),
  ).toContainText("saved");
  expect(
    calls.find((c) => c.path === "/api/v1/me" && c.method === "PATCH").body,
  ).toEqual({ firstName: "Hope" });
  expect(
    await page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
        url: location.href,
      }),
    ),
  ).not.toContain("private-browser-token");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});
test("React public sermons use API search and detail safely, old tools remain available", async ({
  page,
}) => {
  const { calls } = await mocked(page);
  await page.goto("/#/word");
  await expect(page.locator(".sermon img").first()).toHaveAttribute(
    "src",
    "https://images.unsplash.com/photo-1770097286875-0cbf4ca2f8c1?auto=format&fit=crop&w=1200&q=80",
  );
  await expect(
    page.getByRole("heading", { name: "<img src=x onerror=alert(1)>" }),
  ).toBeVisible();
  await expect(page.locator(".sermon img")).toHaveCount(1);
  await page.getByRole("searchbox").fill("faith");
  await page.getByRole("button", { name: "Search sermons" }).click();
  await expect
    .poll(() =>
      calls
        .filter((c) => c.path === "/api/v1/sermons")
        .at(-1)
        ?.query.get("query"),
    )
    .toBe("faith");
  await page.getByRole("button", { name: "Open sermon" }).click();
  await expect(
    page.getByRole("heading", { name: "Living in Faith" }),
  ).toBeVisible();
  await expect(page.locator(".sermon iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  );
  await page.goto("/auth.html#/login");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});
test("React protects member routes and provides password recovery without false success", async ({
  page,
}) => {
  const { calls } = await mocked(page);
  await page.route("**/api/v1/auth/password/forgot", (r) =>
    r.fulfill({ status: 202, json: { data: { message: "If eligible" } } }),
  );
  await page.goto("/#/profile");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  await page
    .getByLabel("Email", { exact: true })
    .fill("tester@example.invalid");
  await page.getByRole("button", { name: "Send reset email" }).click();
  await expect(page.getByRole("status")).toContainText(
    "If the account is eligible",
  );
  expect(
    calls.some((c) => c.path === "/api/v1/me" && c.method === "PATCH"),
  ).toBe(false);
});
test("React preserves errors, clears passwords and does not pretend logout succeeded", async ({
  page,
}) => {
  await mocked(page);
  await page.route("**/api/v1/auth/login", (r) =>
    r.fulfill({
      status: 429,
      json: { error: { code: "rate_limited", message: "Try again later." } },
    }),
  );
  await page.goto("/#/login");
  await page
    .getByLabel("Email", { exact: true })
    .fill("tester@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a sufficiently long test password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Try again later");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  await page.unroute("**/api/v1/auth/login");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a sufficiently long test password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "My profile", exact: true }).click();
  await page.route("**/api/v1/auth/logout", (r) =>
    r.fulfill({
      status: 503,
      json: {
        error: { code: "unavailable", message: "Please retry sign out." },
      },
    }),
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("retry sign out");
  await expect(
    page.getByRole("heading", { name: "Grace Member" }),
  ).toBeVisible();
});
test("Prayer requests load from the authenticated API", async ({
  page,
}) => {
  const { calls } = await mocked(page, { signedIn: true });
  await page.goto("/#/prayer");
  await expect(page.getByText("Please pray for peace in our community.")).toBeVisible();
  expect(calls.some((c) => c.path === "/api/v1/prayer/requests" && c.method === "GET")).toBe(true);
});
test("A delayed previous session cannot overwrite a newly signed-in profile", async ({
  page,
}) => {
  await mocked(page, { signedIn: true });
  let release,
    started = false,
    count = 0;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/me", async (route) => {
    count++;
    if (count === 1) {
      started = true;
      await gate;
      await route.fulfill({
        json: {
          data: {
            firstName: "Previous",
            lastName: "Member",
            email: "old@example.invalid",
          },
        },
      });
    } else
      await route.fulfill({
        json: {
          data: {
            firstName: "New",
            lastName: "Member",
            email: "new@example.invalid",
          },
        },
      });
  });
  await page.goto("/#/login");
  await expect.poll(() => started).toBe(true);
  await page.getByLabel("Email", { exact: true }).fill("new@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a sufficiently long test password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect.poll(() => count).toBe(2);
  release();
  await expect(
    page.getByRole("heading", { name: "Welcome, New" }),
  ).toBeVisible();
});
