import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("fs", () => ({
  default: {
    existsSync: vi.fn(),
    readdirSync: vi.fn(),
  },
}));

import fs from "fs";
import { GET } from "../../../route";

describe("GET /api/icons (route.ts)", () => {
  beforeEach(() => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readdirSync).mockReturnValue(
      ["arrow.png", "star.svg", "bg.webp", "readme.txt", "photo.jpg"] as unknown as ReturnType<typeof fs.readdirSync>,
    );
  });

  it("returns only image files from the icons directory", async () => {
    const res = await GET();
    const body = await res.json();
    expect(body.icons).toEqual([
      "/icons/arrow.png",
      "/icons/star.svg",
      "/icons/bg.webp",
      "/icons/photo.jpg",
    ]);
  });

  it("returns empty array if icons directory does not exist", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const res = await GET();
    const body = await res.json();
    expect(body.icons).toEqual([]);
  });

  it("filters out non-image files", async () => {
    vi.mocked(fs.readdirSync).mockReturnValue(
      ["data.json", "notes.txt", "script.js"] as unknown as ReturnType<typeof fs.readdirSync>,
    );
    const res = await GET();
    const body = await res.json();
    expect(body.icons).toEqual([]);
  });

  it("returns empty array with 500 status on error", async () => {
    vi.mocked(fs.existsSync).mockImplementation(() => {
      throw new Error("Permission denied");
    });
    const res = await GET();
    const body = await res.json();
    expect(body.icons).toEqual([]);
    expect(res.status).toBe(500);
  });

  it("supports jpeg extension", async () => {
    vi.mocked(fs.readdirSync).mockReturnValue(["photo.jpeg"] as unknown as ReturnType<typeof fs.readdirSync>);
    const res = await GET();
    const body = await res.json();
    expect(body.icons).toEqual(["/icons/photo.jpeg"]);
  });
});
