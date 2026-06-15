const { test, expect } = require("@playwright/test");

test("Cinematic Ghostly Transition works without crashing", async ({
  page,
}) => {
  await page.goto("http://localhost:3000");

  // انتظار تحميل المشاهد
  await page.waitForSelector(".hotspot-visual", { timeout: 15000 });

  const firstHotspot = page.locator(".hotspot-visual").first();
  await expect(firstHotspot).toBeVisible();

  // النقر لتفعيل الاندفاع والانتقال السينمائي
  await firstHotspot.click();

  // الانتظار حتى انتهاء فترة الاندفاع (700ms) والعبور الشبحي (1500ms)
  await page.waitForTimeout(2500);

  // يجب أن تستمر واجهة العرض في العمل ولا تنهار الصفحة
  const viewer = page.locator('div[style*="width: 100%; height: 100%"]');
  await expect(viewer).toBeVisible();
});
