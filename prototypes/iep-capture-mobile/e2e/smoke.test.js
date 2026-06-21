/* eslint-env detox/detox, jest */

// Smoke E2E — boots the app, walks the bottom-tabbed IA, and captures
// labeled stills for the screenshot-iteration loop (see
// docs/screenshot-iteration.md).
//
// IA: BottomTabs[Capture, Caseload, Settings] over a RootStack. The Capture
// screen is pushed modally above the tab bar, reachable from both
// CaptureRoot (Capture tab) and from StudentDetail (Caseload tab).

describe("iep-capture-mobile · smoke", () => {
  beforeEach(async () => {
    await E2E.launchAppForTest();
  });

  // --- Capture tab root (continue-last-session) ---

  it("01-capture-root", async () => {
    await waitFor(element(by.id("capture-root.screen")))
      .toBeVisible()
      .withTimeout(20_000);
    await element(by.id("capture-root.screen")).takeScreenshot(
      "01-capture-root",
    );
  });

  // --- Caseload tab ---

  it("02-caseload", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.list")).takeScreenshot("02-caseload");
  });

  it("03-student-detail", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.row.0")).tap();
    await waitFor(element(by.id("student.detail")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("student.detail")).takeScreenshot("03-student-detail");
  });

  it("03d-student-progress", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.row.0")).tap();
    await waitFor(element(by.id("student.tabs")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("student.tabs.progress")).tap();
    await element(by.id("student.detail")).takeScreenshot("03d-student-progress");
  });

  it("03b-student-recent", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.row.0")).tap();
    await waitFor(element(by.id("student.tabs")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("student.tabs.recent")).tap();
    await element(by.id("student.detail")).takeScreenshot("03b-student-recent");
  });

  it("03c-student-edit", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.row.0")).tap();
    await waitFor(element(by.id("student.header.edit-toggle")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("student.header.edit-toggle")).tap();
    await element(by.id("student.detail")).takeScreenshot("03c-student-edit");
  });

  // --- Capture screen (Phase 1 redesign) ---

  it("04-capture-collapsed", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.row.0")).tap();
    await waitFor(element(by.id("goal.card.0")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("goal.card.0")).tap();
    await waitFor(element(by.id("capture.screen")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("capture.screen")).takeScreenshot(
      "04-capture-collapsed",
    );
  });

  it("05-capture-reference-sheet", async () => {
    await element(by.label("Caseload")).atIndex(0).tap();
    await waitFor(element(by.id("students.list")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("students.row.0")).tap();
    await waitFor(element(by.id("goal.card.0")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("goal.card.0")).tap();
    await waitFor(element(by.id("capture.prompt-help")))
      .toBeVisible()
      .withTimeout(15_000);
    await element(by.id("capture.prompt-help")).tap();
    await waitFor(element(by.id("capture.reference-sheet")))
      .toBeVisible()
      .withTimeout(5_000);
    await element(by.id("capture.reference-sheet")).takeScreenshot(
      "05-capture-reference-sheet",
    );
  });

  // --- Settings tab ---

  it("06-settings", async () => {
    await element(by.label("Settings")).atIndex(0).tap();
    await waitFor(element(by.id("settings.screen")))
      .toBeVisible()
      .withTimeout(10_000);
    await element(by.id("settings.screen")).takeScreenshot("06-settings");
  });
});
