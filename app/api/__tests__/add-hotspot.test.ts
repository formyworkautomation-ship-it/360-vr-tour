import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("fs/promises", () => ({
  default: {
    readFile: vi.fn(),
    writeFile: vi.fn(),
  },
}));

import fs from "fs/promises";
import { POST } from "../add-hotspot/route";

const sampleData = {
  scenes: [
    {
      sceneId: "scene-1",
      name: "Room A",
      hotspots: [],
    },
    {
      sceneId: "scene-2",
      name: "Room B",
      hotspots: [],
    },
  ],
};

function createRequest(body: object): Request {
  return new Request("http://localhost:3000/api/add-hotspot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/add-hotspot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "development");
    vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(sampleData));
    vi.mocked(fs.writeFile).mockResolvedValue(undefined);
  });

  it("returns 401 in production mode", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("adds a hotspot to the specified scene", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
      type: "orb",
      label: "Go to B",
    });
    const res = await POST(req);
    const body = await res.json();
    expect(body.success).toBe(true);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const scene = writtenData.scenes.find(
      (s: { sceneId: string }) => s.sceneId === "scene-1",
    );
    expect(scene.hotspots).toHaveLength(1);
    expect(scene.hotspots[0]).toEqual({
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
      type: "orb",
      label: "Go to B",
    });
  });

  it("uses default type and label when not provided", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 0.5,
      pitch: 0.1,
    });
    await POST(req);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const scene = writtenData.scenes.find(
      (s: { sceneId: string }) => s.sceneId === "scene-1",
    );
    expect(scene.hotspots[0].type).toBe("ground-radar");
    expect(scene.hotspots[0].label).toBe("");
  });

  it("returns 500 on file read error", async () => {
    vi.mocked(fs.readFile).mockRejectedValue(new Error("File not found"));
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
    });
    const res = await POST(req);
    expect(res.status).toBe(500);
  });
});
