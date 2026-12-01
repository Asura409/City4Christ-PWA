import { test, expect } from "@playwright/test";
import { BOOKING, pastoralMock } from "./fixtures/pastoral.mjs";
import { mocked } from "./fixtures/api.mjs";

const historyPath = "**/api/v1/me/pastoral/bookings/history?**";

test("pastor can browse past appointments and reopen notes without editing them", async ({ page }) => {
  await pastoralMock(page, { pastor: true });
  const first = {
    id: BOOKING,
    memberFirstName: "Grace",
    memberLastName: "Member",
    startsAt: "2026-10-31T14:00:00Z",
    timeZone: "Europe/London",
    status: "approved",
    memberNote: "I’d like to discuss joining a church group.",
    pastorNote: "Send the group directory next week.",
  };
  const second = {
    ...first,
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab",
    memberFirstName: "Ada",
    startsAt: "2026-10-24T14:00:00Z",
    memberNote: "",
    pastorNote: "",
  };
  await page.route(historyPath, (route) => {
    const after = new URL(route.request().url()).searchParams.get("cursor");
    return route.fulfill({ json: { data: after ? [second] : [first], meta: { nextCursor: after ? "" : first.id } } });
  });

  await page.goto("/#/pastor-dashboard");
  await page.getByRole("link", { name: "Past appointments", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Past appointments" })).toBeVisible();
  const appointment = page.getByRole("button", { name: /Grace Member/ });
  await expect(appointment).toBeVisible();
  await expect(page.getByText(first.pastorNote)).toHaveCount(0);
  await appointment.click();
  const notes = page.getByRole("region", { name: "Grace Member", exact: true });
  await expect(notes).toContainText(first.memberNote);
  await expect(notes).toContainText(first.pastorNote);
  await expect(notes.getByRole("textbox")).toHaveCount(0);
  await notes.getByRole("button", { name: "Close notes" }).click();
  await expect(appointment).toBeFocused();
  await page.getByRole("button", { name: "Load more" }).click();
  await page.getByRole("button", { name: /Ada Member/ }).click();
  await expect(page.getByText("No private note saved.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a member opening the history route sees an access error with no notes", async ({ page }) => {
  await mocked(page, { signedIn: true });
  await page.route(historyPath, (route) => route.fulfill({
    status: 403,
    json: { error: { message: "Pastoral access is required." } },
  }));
  await page.goto("/#/pastor-appointments/history");
  await expect(page.getByRole("alert")).toHaveText("Pastoral access is required.");
  await expect(page.getByRole("heading", { name: "Private pastoral note" })).toHaveCount(0);
});
