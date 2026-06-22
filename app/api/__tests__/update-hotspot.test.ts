import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("fs/promises", () => ({
  default: {
    readFile: vi.fn(),
    writeFile: vi.fn(),
  },
}));

import fs from "fs/promises";
import { POST } from "../update-hotspot/route";

const sampleData = {
  scenes: [
    {
      sceneId: "scene-1",
      name: "Room A",
      hotspots: [
        { targetSceneId: "scene-2", yaw: 1.0, pitch: -0.2, type: "arrow", label: "old" },
      ],
    },
  ],
};

function createRequest(body: object): Request {
  return new Request("http://localhost:3000/api/update-hotspot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/update-hotspot", () => {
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

  it("updates hotspot coordinates", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
      newYaw: 2.5,
      newPitch: -0.8,
    });
    const res = await POST(req);
    const body = await res.json();
    expect(body.success).toBe(true);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const hotspot = writtenData.scenes[0].hotspots[0];
    expect(hotspot.yaw).toBe(2.5);
    expect(hotspot.pitch).toBe(-0.8);
  });

  it("updates hotspot type and label", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
      type: "3d-arrow",
      label: "new label",
    });
    await POST(req);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const hotspot = writtenData.scenes[0].hotspots[0];
    expect(hotspot.type).toBe("3d-arrow");
    expect(hotspot.label).toBe("new label");
  });

  it("updates hotspot opacity and rotation", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
      opacity: 0.5,
      rotation: 90,
    });
    await POST(req);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const hotspot = writtenData.scenes[0].hotspots[0];
    expect(hotspot.opacity).toBe(0.5);
    expect(hotspot.rotation).toBe(90);
  });

  it("updates target scene ID", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 1.0,
      pitch: -0.2,
      newTargetSceneId: "scene-5",
    });
    await POST(req);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const hotspot = writtenData.scenes[0].hotspots[0];
    expect(hotspot.targetSceneId).toBe("scene-5");
  });

  it("does not modify hotspot if not found", async () => {
    const req = createRequest({
      sourceSceneId: "scene-1",
      targetSceneId: "scene-2",
      yaw: 99,
      pitch: 99,
      newYaw: 5.0,
    });
    await POST(req);

    const writtenData = JSON.parse(
      vi.mocked(fs.writeFile).mock.calls[0][1] as string,
    );
    const hotspot = writtenData.scenes[0].hotspots[0];
    expect(hotspot.yaw).toBe(1.0);
    expect(hotspot.pitch).toBe(-0.2);
  });

  it("returns 500 on error", async () => {
    vi.mocked(fs.readFile).mockRejectedValue(new Error("Disk error"));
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
