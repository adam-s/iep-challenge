import { test, expect } from "@playwright/test";

/**
 * The cross-role + realtime capstone. Two browser contexts (separate tabs, each
 * its own dev persona): STAFF posts to the shared notice board; the PARENT's
 * already-open tab shows the new notice LIVE — pushed over SSE, no reload. Also
 * asserts the affordance: the parent tab has no post box (server-enforced too).
 */
test("staff posts a notice; a parent's open tab sees it live, without reloading", async ({ browser }) => {
  const staffCtx = await browser.newContext();
  const parentCtx = await browser.newContext();
  const staff = await staffCtx.newPage();
  const parent = await parentCtx.newPage();

  await staff.goto("/");
  // Wait for the parent's REAL SSE response (the EventSource opens when
  // NoticesPanel mounts) — a deterministic "subscription is live on the server"
  // signal, so staff's post can't race ahead of the parent's subscription. The
  // subscription is topic-based (persona-independent), so it persists across the
  // persona switch below.
  await Promise.all([
    parent.waitForResponse((r) => r.url().includes("/api/events"), { timeout: 15_000 }),
    parent.goto("/"),
  ]);

  // Each tab picks its persona via the shell's switcher (dev IdentityApi).
  await staff.getByLabel("Active persona").selectOption("casey"); // staff
  await parent.getByLabel("Active persona").selectOption("pat"); // family / parent

  // The parent can only READ — no post box (the same policy the server enforces).
  await expect(parent.getByTestId("notices-readonly")).toBeVisible();
  await expect(parent.getByLabel("notice")).toHaveCount(0);

  const unique = `E2E live notice ${Date.now()}`;
  await staff.getByLabel("notice").fill(unique);
  await staff.getByRole("button", { name: "Post" }).click();

  // Staff's own board refetches on success…
  await expect(staff.getByTestId("notice-list")).toContainText(unique);
  // …and the PARENT tab updates LIVE via the realtime push — no reload, no refetch button.
  await expect(parent.getByTestId("notice-list")).toContainText(unique, { timeout: 5_000 });

  await staffCtx.close();
  await parentCtx.close();
});
