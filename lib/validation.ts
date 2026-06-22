/**
 * Shared input validation and sanitization utilities for API routes.
 */

const SCENE_ID_PATTERN = /^[A-Za-z0-9_\-]+$/;

export function isValidSceneId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= 200 && SCENE_ID_PATTERN.test(id);
}

export function isFiniteNumber(val: unknown): val is number {
  return typeof val === "number" && Number.isFinite(val);
}

export function isValidHotspotType(type: unknown): type is string {
  const ALLOWED_TYPES = [
    "ground-radar",
    "orb",
    "map-pin",
    "arrow",
    "3d-arrow",
    "3d-blur",
    "custom-image",
  ];
  return typeof type === "string" && ALLOWED_TYPES.includes(type);
}

export function isValidLabel(label: unknown): label is string {
  return typeof label === "string" && label.length <= 500;
}

export function isValidCustomImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  if (url === "") return true;
  // Only allow relative paths starting with / (no protocol-relative or absolute URLs to prevent SSRF)
  return url.startsWith("/") && !url.includes("..") && url.length <= 500;
}

export function sanitizeForHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}
