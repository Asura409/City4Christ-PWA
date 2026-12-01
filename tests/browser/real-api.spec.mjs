import { fillSignupDetails, signupFields } from "./fixtures/signup.mjs";
import { test, expect } from "@playwright/test";

if (
  process.env.E2E_BASE_URL &&
  new URL(process.env.E2E_BASE_URL).hostname !== "127.0.0.1"
) {
  throw new Error(
    "Use only the disposable loopback test server for real API browser tests.",
  );
}
test.skip(
  !process.env.E2E_BASE_URL,
  "Run through the backend frontend_e2e harness.",
);
// Real Argon2id runs on the shared test host; simulated UI tests keep short waits.
test.setTimeout(90000);
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "X-C4C-Test-Scenario": info.project.name + "/" + info.testId });
});

test("real registration, OTP, secure refresh, profile, directory, publication and logout", async ({
  page,
  context,
}, info) => {
  const email = `browser-${info.project.name}@example.invalid`;
  const password = "a long synthetic browser password";
  await page.goto("/auth.html");
  await page.getByRole("tab", { name: "Create account" }).click();
  const register = page.getByRole("form", { name: "Create account" });
  await register.getByLabel("First name", { exact: true }).fill("Grace");
  await register
    .getByLabel("Last name", { exact: true })
    .fill(info.project.name);
  await register.getByLabel("Email", { exact: true }).fill(email);
  await register
    .getByLabel("Password (at least 8 characters)", { exact: true })
    .fill(password);
  await register.getByLabel("Confirm password", { exact: true }).fill(password);
  await fillSignupDetails(register);
  await register.getByRole("checkbox", { name: /I confirm I am at least 13/ }).check();
  await register
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Check your email", {
    timeout: 30000,
  });
  const inbox = await context.request.get(
    "/__test/inbox?" + new URLSearchParams({ email }),
  );
  expect(inbox.ok()).toBeTruthy();
  const { code } = await inbox.json();
  const verify = page.getByRole("form", { name: "Verify email" });
  await verify.getByLabel("Verification code").fill(code);
  await verify
    .getByRole("button", { name: "Verify email", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Email verified");
  const login = page.getByRole("form", { name: "Sign in", exact: true });
  await login.getByLabel("Password", { exact: true }).fill(password);
  await login.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Grace" }),
  ).toBeVisible({ timeout: 45000 });
  const cookies = await context.cookies();
  const refresh = cookies.find((c) => c.name.includes("refresh"));
  expect(refresh).toBeTruthy();
  expect(refresh.secure).toBe(true);
  expect(refresh.httpOnly).toBe(true);
  await page.goto("/profile.html");
  await expect(page.getByLabel("First name", { exact: true })).toHaveValue(
    "Grace",
  );
  expect(
    (await context.cookies()).find((c) => c.name === refresh.name).value,
  ).not.toBe(refresh.value);
  await page.getByLabel("First name", { exact: true }).fill("Hope");
  await page
    .getByRole("checkbox", { name: "Show my name in the member directory" })
    .check();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText("saved");
  await page.goto("/members.html");
  await expect(
    page.getByRole("heading", { name: `Hope ${info.project.name}` }),
  ).toBeVisible();
  expect(await page.locator("#member-results").textContent()).not.toContain(
    email,
  );
  const accessHeaders = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/me/access")
      accessHeaders.push(request.headers().authorization);
  });
  await page.goto("/profile.html");
  await page
    .getByRole("button", { name: "Refresh permissions", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Staff tools", exact: true }),
  ).toBeHidden();
  const tokenBeforeAppointment = accessHeaders.at(-1);
  const fixture = await context.request.post(
    "/__test/editor?" + new URLSearchParams({ email }),
  );
  expect(fixture.status()).toBe(204);
  await page
    .getByRole("button", { name: "Refresh permissions", exact: true })
    .click();
  await expect(page.locator("#access-roles")).toContainText("Content editor");
  expect(accessHeaders.at(-1)).toBe(tokenBeforeAppointment);
  await page.getByRole("link", { name: "Staff tools", exact: true }).click();
  const editor = page.getByRole("form", { name: "Sermon editor" });
  const title = `Browser sermon ${info.project.name}`;
  await editor.getByLabel("Title", { exact: true }).fill(title);
  await editor.getByLabel("Speaker", { exact: true }).fill("Test Speaker");
  await editor
    .getByLabel("Preached at (your local time)")
    .fill("2026-10-17T12:00");
  await editor
    .getByRole("button", { name: "Create draft", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Draft created");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("published");
  const revoked = await context.request.post(
    "/__test/editor/revoke?" + new URLSearchParams({ email }),
  );
  expect(revoked.status()).toBe(204);
  await page
    .getByRole("button", { name: "Refresh permissions", exact: true })
    .click();
  await expect(editor).toBeHidden();
  await expect(
    page.getByRole("link", { name: "Staff tools", exact: true }),
  ).toBeHidden();
  const denied = await context.request.post("/api/v1/admin/sermons", {
    headers: {
      Origin: process.env.E2E_BASE_URL,
      Authorization: accessHeaders.at(-1),
    },
    data: {
      title: "Must not be saved",
      speaker: "Test",
      preachedAt: "2026-10-17T12:00:00Z",
    },
  });
  expect(denied.status()).toBe(403);
  await page.goto("/word.html");
  await page
    .getByRole("searchbox", { name: "Search sermons", exact: true })
    .fill(title);
  await page
    .getByRole("button", { name: "Search sermons", exact: true })
    .click();
  await expect(page.locator("#sermon-results h2")).toHaveText(title);
  await page.getByRole("link", { name: "Open sermon" }).click();
  await expect(page.locator("#sermon-detail h2")).toHaveText(title);
  await page.goto("/profile.html");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("form", { name: "Sign in", exact: true }),
  ).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === refresh.name)).toBe(
    false,
  );
  await page.goto("/members.html");
  await expect(page.getByRole("alert")).toContainText("sign in");
});

test("real email password recovery, single-use link and new-password login", async ({
  page,
  context,
}, info) => {
  const email = `recovery-${info.project.name}@example.invalid`;
  const password = "original synthetic browser password";
  const origin = process.env.E2E_BASE_URL;
  const post = (path, data) =>
    context.request.post(`/api/v1/auth/${path}`, {
      data,
      headers: { Origin: origin },
    });
  expect(
    (
      await post("register", {
        ...signupFields,
        email,
        password,
        firstName: "Recovery",
        lastName: "Tester",
      })
    ).status(),
  ).toBe(201);
  const verification = await context.request.get(
    "/__test/inbox?" + new URLSearchParams({ email }),
  );
  const { code } = await verification.json();
  expect((await post("verification/verify", { email, code })).status()).toBe(
    200,
  );
  expect((await post("login", { email, password })).status()).toBe(200);
  await page.goto("/auth.html");
  // Recovery must remain available even when an existing cookie signs us in.
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  const forgot = page.getByRole("form", {
    name: "Request password reset",
    exact: true,
  });
  await forgot.getByLabel("Email", { exact: true }).fill(email);
  await forgot
    .getByRole("button", { name: "Send reset link", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("If this email");
  const inbox = await context.request.get(
    "/__test/recovery-inbox?" + new URLSearchParams({ email }),
  );
  expect(inbox.ok()).toBeTruthy();
  const { resetURL } = await inbox.json();
  await page.goto(resetURL);
  await expect(page).not.toHaveURL(/reset_token/);
  const reset = page.getByRole("form", { name: "Reset password", exact: true });
  await expect(reset).toBeVisible();
  await reset
    .getByLabel("New password (at least 8 characters)", { exact: true })
    .fill("replacement synthetic password");
  await reset
    .getByLabel("Confirm new password", { exact: true })
    .fill("different synthetic password");
  await reset
    .getByRole("button", { name: "Save new password", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("do not match");
  await reset
    .getByLabel("Confirm new password", { exact: true })
    .fill("replacement synthetic password");
  await reset
    .getByRole("button", { name: "Save new password", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Password updated", {
    timeout: 45000,
  });
  const login = page.getByRole("form", { name: "Sign in", exact: true });
  await login.getByLabel("Email", { exact: true }).fill(email);
  await login.getByLabel("Password", { exact: true }).fill(password);
  await login.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("incorrect", {
    timeout: 45000,
  });
  await login
    .getByLabel("Password", { exact: true })
    .fill("replacement synthetic password");
  await login.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Recovery" }),
  ).toBeVisible({ timeout: 45000 });
  await page.goto(resetURL);
  await reset
    .getByLabel("New password (at least 8 characters)", { exact: true })
    .fill("another synthetic password");
  await reset
    .getByLabel("Confirm new password", { exact: true })
    .fill("another synthetic password");
  await reset
    .getByRole("button", { name: "Save new password", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("invalid or expired", {
    timeout: 45000,
  });
});

test("React real signup, OTP, cookie restoration, profile update and logout", async ({
  page,
  context,
}, info) => {
  const email = `react-${info.project.name}@example.invalid`,
    password = "a long synthetic React password",
    updatedName = `Connected ${info.project.name}`;
  await page.goto("/#/signup");
  await page.getByLabel("First name", { exact: true }).fill("React");
  await page.getByLabel("Last name", { exact: true }).fill("Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await fillSignupDetails(page);
  await page.getByRole("checkbox", { name: /I confirm I am at least 13/ }).check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Verify email", exact: true }),
  ).toBeVisible({ timeout: 45000 });
  const inbox = await context.request.get(
    "/__test/inbox?" + new URLSearchParams({ email }),
  );
  expect(inbox.ok()).toBeTruthy();
  await page.getByLabel("Verification code").fill((await inbox.json()).code);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, React" }),
  ).toBeVisible({ timeout: 45000 });
  const original = (await context.cookies()).find((c) =>
    c.name.includes("refresh"),
  );
  expect(original.secure && original.httpOnly).toBeTruthy();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Welcome, React" }),
  ).toBeVisible();
  expect(
    (await context.cookies()).find((c) => c.name === original.name).value,
  ).not.toBe(original.value);
  await page.getByRole("button", { name: "My profile", exact: true }).click();
  const dateOfBirth = page.getByLabel("Date of birth (private)");
  await expect(dateOfBirth).toHaveValue(signupFields.dateOfBirth);
  await expect(dateOfBirth).not.toBeEditable();
  const gender = page.getByLabel("Gender assigned at birth", { exact: true });
  await expect(gender).toHaveValue("Female");
  await expect(gender).not.toBeEditable();
  const phone = page.getByLabel("Phone number", { exact: true });
  await phone.fill("+44 20 7946 0018");
  await page.getByLabel("Occupation", { exact: true }).selectOption({ label: "Other" });
  await page.getByLabel("Your occupation", { exact: true }).fill("Set designer");
  const relationship = page.getByLabel("Relationship status", { exact: true });
  await relationship.selectOption("married");
  const links = page.getByRole("group", { name: "Social links (optional)", exact: true });
  await links.getByRole("button", { name: "Add a link" }).click();
  await links.getByRole("textbox", { name: "Social link 1" }).fill("instagram.com/test-member");
  await links.getByRole("button", { name: "Save social link 1" }).click();
  const birthdaySharing = page.getByRole("checkbox", { name: /Show my birthday on my directory profile/ });
  await expect(birthdaySharing).not.toBeChecked();
  await birthdaySharing.check();
  await page.getByRole("checkbox", { name: /List my profile in the member directory/ }).check();
  await page.getByLabel("First name", { exact: true }).fill(updatedName);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "saved" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("First name", { exact: true })).toHaveValue(
    updatedName,
  );
  await expect(birthdaySharing).toBeChecked();
  await expect(page.getByLabel("Phone country or region")).toHaveValue("GB");
  await expect(phone).toHaveValue("020 7946 0018");
  await expect(page.getByLabel("Your occupation", { exact: true })).toHaveValue("Set designer");
  await expect(relationship).toHaveValue("married");
  await expect(links.getByText("https://instagram.com/test-member", { exact: true })).toBeVisible();
  await page.goto("/#/members");
  await page.getByRole("button", { name: `View ${updatedName} Tester's profile` }).click();
  const publicProfile = page.getByRole("dialog", { name: `${updatedName} Tester` });
  await expect(publicProfile.getByText("15 June", { exact: true })).toBeVisible();
  await expect(publicProfile.getByText(/1990/)).toHaveCount(0);
  await page.goto("/#/profile");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === original.name)).toBe(
    false,
  );
  await page.goto("/#/profile");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("real Google-only fresh confirmation keeps the linked account and session", async ({
  page,
  context,
}, info) => {
  const subject = `e2e-google-${info.project.name}`;
  const email = subject + "@example.invalid";
  expect(
    (
      await context.request.post(
        "/__test/google-account?" + new URLSearchParams({ subject }),
      )
    ).status(),
  ).toBe(204);
  expect(
    (
      await context.request.post(
        "/__test/session/age?" + new URLSearchParams({ email }),
      )
    ).status(),
  ).toBe(204);
  await page.goto("/profile.html");
  const panel = page.getByRole("region", { name: "Confirm your identity" });
  await expect(panel).toContainText("Confirm your identity to continue");
  await expect(panel.getByLabel("Current password")).toBeHidden();
  const origin = new URL(page.url()).origin;
  await page.route("https://accounts.google.com/**", async (route) => {
    const state = new URL(route.request().url()).searchParams.get("state");
    const callback =
      origin +
      "/api/v1/auth/google/callback?" +
      new URLSearchParams({ state, code: subject });
    await route.fulfill({
      contentType: "text/html",
      body: `<a href="${callback.replaceAll("&", "&amp;")}">Confirm synthetic Google identity</a>`,
    });
  });
  await panel.getByRole("button", { name: "Confirm with Google" }).click();
  await page
    .getByRole("link", { name: "Confirm synthetic Google identity" })
    .click();
  await expect(page).toHaveURL(/\/auth.html$/);
  await expect(
    page.getByRole("region", { name: "Confirm your identity" }),
  ).toContainText("Identity confirmed");
  await page.goto("/profile.html");
  await expect(page.locator("#profile-email")).toHaveText(email);
  await expect(page.getByLabel("Current password")).toBeHidden();
  await exerciseMFA(page, context, { disable: false });
});

async function exerciseMFA(page, context, { disable = true } = {}) {
  const panel = page.getByRole("region", { name: "Authenticator protection" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Set up authenticator" }).click();
  await expect(panel.locator("[data-mfa-setup-secret]")).toHaveText(
    /^[A-Z2-7]{52}$/,
  );
  const secret = await panel.locator("[data-mfa-setup-secret]").textContent();
  expect(secret.length).toBeGreaterThan(20);
  await expect(panel.getByAltText("Authenticator setup QR code")).toBeVisible();
  const generated = await context.request.post("/__test/mfa-code", {
    data: { secret },
  });
  expect(generated.ok()).toBeTruthy();
  const { code } = await generated.json();
  await panel.getByLabel("Setup verification code").fill(code);
  await panel.getByRole("button", { name: "Enable authenticator" }).click();
  await expect(panel).toContainText("10 recovery codes remaining");
  await expect(panel).not.toContainText(secret);
  const backup = await panel.locator("ul li").first().textContent();
  expect(backup.length).toBe(43);
  await panel.getByRole("button", { name: "Hide private details" }).click();
  await expect(panel).not.toContainText(backup);
  await panel.getByLabel("Recovery code", { exact: true }).fill(backup);
  await panel.getByRole("button", { name: "Use recovery code" }).click();
  await expect(panel).toContainText("9 recovery codes remaining");
  await expect(panel.getByLabel("Recovery code", { exact: true })).toHaveValue(
    "",
  );
  if (disable) {
    await panel
      .getByRole("checkbox", {
        name: "I want to disable authenticator protection",
      })
      .check();
    await panel.getByRole("button", { name: "Disable authenticator" }).click();
    await expect(panel).toContainText(
      "Authenticator protection is not enabled",
    );
  }
}

test("real protected church appointment, same-token visibility and revocation", async ({
  page,
  context,
  browser,
}, info) => {
  const origin = process.env.E2E_BASE_URL,
    password = "synthetic church-role browser password";
  const targetContext = await browser.newContext({
    baseURL: origin,
    ignoreHTTPSErrors: true,
  });
  async function account(request, email, firstName) {
    const post = (path, data, token) =>
      request.post("/api/v1/auth/" + path, {
        headers: {
          Origin: origin,
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        data,
      });
    expect(
      (
        await post("register", {
        ...signupFields,
          email,
          password,
          firstName,
          lastName: info.project.name,
        })
      ).status(),
    ).toBe(201);
    const inbox = await request.get(
      "/__test/inbox?" + new URLSearchParams({ email }),
    );
    const { code } = await inbox.json();
    expect((await post("verification/verify", { email, code })).status()).toBe(
      200,
    );
    const signed = await post("login", { email, password });
    expect(signed.ok()).toBeTruthy();
    const token = (await signed.json()).data.accessToken;
    const enrolled = await post("mfa/enroll", {}, token);
    expect(enrolled.ok()).toBeTruthy();
    const enrollment = (await enrolled.json()).data;
    const generated = await request.post("/__test/mfa-code", {
      data: { secret: enrollment.secret },
    });
    const otp = (await generated.json()).code;
    expect(
      (
        await post(
          "mfa/confirm",
          { enrollmentId: enrollment.id, code: otp },
          token,
        )
      ).status(),
    ).toBe(200);
    return token;
  }
  try {
    const email = `church-admin-${info.project.name}@example.invalid`;
    await account(context.request, email, "ChurchAdmin");
    const targetEmail = `church-target-${info.project.name}@example.invalid`;
    const targetToken = await account(
      targetContext.request,
      targetEmail,
      "ChurchTarget",
    );
    expect(
      (
        await context.request.post(
          "/__test/super-admin?" + new URLSearchParams({ email }),
        )
      ).status(),
    ).toBe(204);
    await page.goto("/staff.html");
    await expect(page.locator("#access-roles")).toContainText("Super Admin");
    const find = page.getByRole("form", {
      name: "Find member for appointment",
    });
    await find.getByRole("textbox").fill(targetEmail);
    await find.getByRole("button", { name: "Search members" }).click();
    await page
      .getByRole("button", {
        name: new RegExp(targetEmail.replaceAll(".", "\\.")),
      })
      .click();
    const form = page.getByRole("form", {
      name: "Church role appointment",
      exact: true,
    });
    await form.getByRole("combobox").selectOption("staff");
    await form
      .getByRole("textbox", { name: "Reason" })
      .fill("Disposable browser appointment");
    await form.getByRole("checkbox").check();
    await form
      .getByRole("button", { name: "Grant church role", exact: true })
      .click();
    await expect(page.locator("#page-status")).toContainText(
      "Church role granted",
    );
    await expect(page.locator("#church-role-results")).toContainText("Staff");
    async function targetAccess() {
      const response = await targetContext.request.get("/api/v1/me/access", {
        headers: { Authorization: "Bearer " + targetToken },
      });
      expect(response.ok()).toBeTruthy();
      return (await response.json()).data;
    }
    expect((await targetAccess()).roles).toContainEqual({
      role: "staff",
      scope: "",
    });
    await form.getByRole("checkbox").check();
    await form
      .getByRole("button", { name: "Revoke church role", exact: true })
      .click();
    await expect(page.locator("#page-status")).toContainText(
      "Church role revoked",
    );
    expect((await targetAccess()).roles).not.toContainEqual({
      role: "staff",
      scope: "",
    });
  } finally {
    await targetContext.close();
  }
});

test("React real password change revokes the session and requires the replacement password", async ({ page, context }, info) => {
  test.setTimeout(120000);
  const email = `password-change-${info.project.name}@example.invalid`;
  const oldPassword = "long synthetic original password";
  const newPassword = "long synthetic replacement password";
  await page.goto("/#/signup");
  await page.getByLabel("First name", { exact: true }).fill("Password");
  await page.getByLabel("Last name", { exact: true }).fill("Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(oldPassword);
  await page.getByLabel("Confirm password", { exact: true }).fill(oldPassword);
  await fillSignupDetails(page);
  await page.getByRole("checkbox", { name: /I confirm I am at least 13/ }).check();
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Verify email", exact: true })).toBeVisible({ timeout: 45000 });
  const inbox = await context.request.get("/__test/inbox?" + new URLSearchParams({ email }));
  expect(inbox.ok()).toBeTruthy();
  await page.getByLabel("Verification code").fill((await inbox.json()).code);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(oldPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Password" })).toBeVisible({ timeout: 45000 });
  const refresh = (await context.cookies()).find((cookie) => cookie.name.includes("refresh"));
  expect(refresh?.secure && refresh.httpOnly).toBeTruthy();
  await page.getByRole("button", { name: "My profile", exact: true }).click();
  const panel = page.getByRole("region", { name: "Change password", exact: true });
  await panel.getByLabel("Current password", { exact: true }).fill(oldPassword);
  await panel.getByLabel("New password", { exact: true }).fill(newPassword);
  await panel.getByLabel("Confirm new password", { exact: true }).fill(newPassword);
  await panel.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await expect(page.getByRole("status")).toContainText("Password changed. Sign in again");
  expect((await context.cookies()).some((cookie) => cookie.name === refresh.name)).toBe(false);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(oldPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid email or password");
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Password" })).toBeVisible({ timeout: 45000 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome, Password" })).toBeVisible();
});

test("React real account deletion request disables sign-in without claiming permanent deletion", async ({ page, context }, info) => {
  test.setTimeout(120000);
  const email = `deletion-request-${info.project.name}@example.invalid`;
  const password = "long synthetic deletion request password";
  await page.goto("/#/signup");
  await page.getByLabel("First name", { exact: true }).fill("Deletion");
  await page.getByLabel("Last name", { exact: true }).fill("Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await fillSignupDetails(page);
  await page.getByRole("checkbox", { name: /I confirm I am at least 13/ }).check();
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Verify email", exact: true })).toBeVisible({ timeout: 45000 });
  const inbox = await context.request.get("/__test/inbox?" + new URLSearchParams({ email }));
  expect(inbox.ok()).toBeTruthy();
  await page.getByLabel("Verification code").fill((await inbox.json()).code);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Deletion" })).toBeVisible({ timeout: 45000 });
  const refresh = (await context.cookies()).find(c => c.name.includes("refresh"));
  expect(refresh?.secure && refresh.httpOnly).toBeTruthy();
  await page.getByRole("button", { name: "My profile", exact: true }).click();
  const panel = page.getByRole("region", { name: "Request account deletion", exact: true });
  await panel.getByRole("checkbox").check();
  await expect(panel.getByRole("button", { name: "Request account deletion", exact: true })).toBeEnabled();
  await panel.getByRole("button", { name: "Request account deletion", exact: true }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await expect(page.getByRole("status")).toContainText("Your account is disabled while it is reviewed");
  await expect(page.getByRole("status")).toContainText("not confirmation of permanent deletion");
  expect((await context.cookies()).some(c => c.name === refresh.name)).toBe(false);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/#\/login$/);
  await page.goto("/#/profile");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});
