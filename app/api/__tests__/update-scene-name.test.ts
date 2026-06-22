import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("fs/promises", () => ({
  default: {
    readFile: vi.fn(),
    writeFile: vi.fn(),
  },
}));

import fs from "fs/promises";
import { POST } from "../update-scene-name/route";

const sampleData = {
  scenes: [
    { sceneId: "scene-1", name: "Room A", hotspots: [] },
    { sceneId: "scene-2", name: "Room B", hotspots: [] },
  ],
};

function createRequest(body: object): Request {
  return new Request("http://localhost:3000/api/update-scene-name", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/update-scene-name", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "development");
    vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(sampleData));
    vi.mocked(fs.writeFile).mockResolvedValue(undefined);
  });

  it("returns 401 in production mode", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const req = createRequest({ sceneId: "scene-1", newName: "New" });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("updates the scene name", async () => {
    const req = createRequest({ sceneId: "scene-1", newName: "Living Room" });
    const res = await POST(req);
    const body = await res.json();
    expect(body.success).toBe(true);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    expect(writtenData.scenes[0].name).toBe("Living Room");
    expect(writtenData.scenes[1].name).toBe("Room B");
  });

  it("does not change anything if sceneId not found", async () => {
    const req = createRequest({ sceneId: "nonexistent", newName: "New Name" });
    await POST(req);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    expect(writtenData.scenes[0].name).toBe("Room A");
    expect(writtenData.scenes[1].name).toBe("Room B");
  });

  it("returns 500 on error", async () => {
    vi.mocked(fs.readFile).mockRejectedValue(new Error("Read error"));
    const req = createRequest({ sceneId: "scene-1", newName: "X" });
    const res = await POST(req);
    expect(res.status).toBe(500);
  });
});
