// One-shot generator: render a clean Task Analysis template (no "Enter steps
// here." placeholders) so the fill engine can overlay typed values without
// double-printing. Run once after editing the inline HTML; output is committed
// into public/forms/texas/.
import { chromium } from "playwright";
import { resolve } from "node:path";

const htmlPath = "/tmp/build-ta.html";
const pdfPath = resolve("public/forms/texas/task-analysis.pdf");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("file://" + htmlPath);
await page.pdf({
  path: pdfPath,
  format: "Letter",
  printBackground: true,
  margin: { top: "0.5in", bottom: "0.5in", left: "0.5in", right: "0.5in" },
});
await browser.close();
console.log("wrote", pdfPath);
