const { test, expect } = require("@playwright/test");

test("Cinematic Map Radar and Parachute drop sequence completes properly", async ({
  page,
}) => {
  await page.goto("http://localhost:3000");

  // 1. التحقق من ظهور شاشة الرادار
  const radarOverlay = page.locator("text=TARGET LOCKED:");
  await expect(radarOverlay).toBeVisible({ timeout: 10000 });

  // 2. الانتظار حتى انتهاء مدة الانطلاق (1.5s + 1.2s للشفافية)
  await page.waitForTimeout(3000);

  // 3. التحقق من أن شاشة الرادار اختفت بصرياً (opacity: 0)
  const radarParent = radarOverlay.locator("..");
  await expect(radarParent).toHaveCSS("opacity", "0");

  // 4. التحقق من ظهور أدوات المشهد بسلام (الهبوط اكتمل)
  await expect(page.locator(".custom-scrollbar")).toBeVisible();
});
