import { describe, it, expect, beforeEach } from "vitest";
import { useProjectStore } from "./projectStore";
import type { ProjectData, Hotspot } from "./project";

const createTestData = (): ProjectData => ({
  scenes: [
    {
      sceneId: "scene-1",
      name: "Living Room",
      hotspots: [
        {
          targetSceneId: "scene-2",
          yaw: 1.5,
          pitch: -0.3,
          type: "arrow",
          label: "Go to kitchen",
        },
        {
          targetSceneId: "scene-3",
          yaw: -1.0,
          pitch: 0.1,
          type: "orb",
        },
      ],
    },
    {
      sceneId: "scene-2",
      name: "Kitchen",
      hotspots: [
        {
          targetSceneId: "scene-1",
          yaw: 0.5,
          pitch: -0.2,
          type: "ground-radar",
        },
      ],
    },
    {
      sceneId: "scene-3",
      name: "Bedroom",
      hotspots: [],
    },
  ],
});

describe("useProjectStore", () => {
  beforeEach(() => {
    useProjectStore.setState({
      projectData: null,
      currentSceneId: null,
    });
  });

  describe("setProjectData", () => {
    it("sets project data", () => {
      const data = createTestData();
      useProjectStore.getState().setProjectData(data);
      expect(useProjectStore.getState().projectData).toEqual(data);
    });
  });

  describe("setCurrentSceneId", () => {
    it("sets current scene ID", () => {
      useProjectStore.getState().setCurrentSceneId("scene-2");
      expect(useProjectStore.getState().currentSceneId).toBe("scene-2");
    });
  });

  describe("updateSceneName", () => {
    it("updates the name of an existing scene", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore.getState().updateSceneName("scene-1", "Updated Room");
      const scenes = useProjectStore.getState().projectData!.scenes;
      expect(scenes.find((s) => s.sceneId === "scene-1")!.name).toBe(
        "Updated Room",
      );
    });

    it("does nothing if scene ID does not exist", () => {
      const data = createTestData();
      useProjectStore.getState().setProjectData(data);
      useProjectStore.getState().updateSceneName("nonexistent", "New Name");
      const scenes = useProjectStore.getState().projectData!.scenes;
      expect(scenes.map((s) => s.name)).toEqual([
        "Living Room",
        "Kitchen",
        "Bedroom",
      ]);
    });
  });

  describe("updateHotspotCoordinates", () => {
    it("updates yaw and pitch of a hotspot", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .updateHotspotCoordinates("scene-1", "scene-2", 2.0, -0.5);
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      const hotspot = scene.hotspots.find(
        (h) => h.targetSceneId === "scene-2",
      )!;
      expect(hotspot.yaw).toBe(2.0);
      expect(hotspot.pitch).toBe(-0.5);
    });

    it("does nothing if source scene not found", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .updateHotspotCoordinates("nonexistent", "scene-2", 2.0, -0.5);
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      const hotspot = scene.hotspots.find(
        (h) => h.targetSceneId === "scene-2",
      )!;
      expect(hotspot.yaw).toBe(1.5);
      expect(hotspot.pitch).toBe(-0.3);
    });

    it("does nothing if target hotspot not found", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .updateHotspotCoordinates("scene-1", "nonexistent", 2.0, -0.5);
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      expect(scene.hotspots[0].yaw).toBe(1.5);
    });
  });

  describe("addHotspot", () => {
    it("adds a hotspot to an existing scene", () => {
      useProjectStore.getState().setProjectData(createTestData());
      const newHotspot: Hotspot = {
        targetSceneId: "scene-3",
        yaw: 0.8,
        pitch: -0.1,
        type: "map-pin",
        label: "Go to bedroom",
      };
      useProjectStore.getState().addHotspot("scene-2", newHotspot);
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-2")!;
      expect(scene.hotspots).toHaveLength(2);
      expect(scene.hotspots[1]).toEqual(newHotspot);
    });

    it("does nothing if scene not found", () => {
      useProjectStore.getState().setProjectData(createTestData());
      const newHotspot: Hotspot = {
        targetSceneId: "scene-3",
        yaw: 0.8,
        pitch: -0.1,
        type: "map-pin",
      };
      useProjectStore.getState().addHotspot("nonexistent", newHotspot);
      const totalHotspots = useProjectStore
        .getState()
        .projectData!.scenes.reduce(
          (sum, s) => sum + s.hotspots.length,
          0,
        );
      expect(totalHotspots).toBe(3);
    });
  });

  describe("deleteHotspot", () => {
    it("deletes a hotspot matching sceneId, targetId, yaw, and pitch", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore.getState().deleteHotspot("scene-1", "scene-2", 1.5, -0.3);
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      expect(scene.hotspots).toHaveLength(1);
      expect(scene.hotspots[0].targetSceneId).toBe("scene-3");
    });

    it("does not delete if coordinates don't match exactly", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .deleteHotspot("scene-1", "scene-2", 1.5, -0.31);
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      expect(scene.hotspots).toHaveLength(2);
    });

    it("does nothing if scene not found", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .deleteHotspot("nonexistent", "scene-2", 1.5, -0.3);
      const totalHotspots = useProjectStore
        .getState()
        .projectData!.scenes.reduce(
          (sum, s) => sum + s.hotspots.length,
          0,
        );
      expect(totalHotspots).toBe(3);
    });
  });

  describe("updateHotspot", () => {
    it("updates hotspot properties matching source, target, yaw, pitch", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .updateHotspot("scene-1", "scene-2", 1.5, -0.3, {
          type: "3d-arrow",
          opacity: 0.8,
          label: "Updated label",
        });
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      const hotspot = scene.hotspots.find(
        (h) => h.targetSceneId === "scene-2",
      )!;
      expect(hotspot.type).toBe("3d-arrow");
      expect(hotspot.opacity).toBe(0.8);
      expect(hotspot.label).toBe("Updated label");
      expect(hotspot.yaw).toBe(1.5);
      expect(hotspot.pitch).toBe(-0.3);
    });

    it("does nothing if hotspot not found", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore
        .getState()
        .updateHotspot("scene-1", "scene-2", 9.9, 9.9, {
          type: "3d-arrow",
        });
      const scene = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      const hotspot = scene.hotspots.find(
        (h) => h.targetSceneId === "scene-2",
      )!;
      expect(hotspot.type).toBe("arrow");
    });
  });

  describe("deleteScene", () => {
    it("removes the scene from the list", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore.getState().deleteScene("scene-3");
      const scenes = useProjectStore.getState().projectData!.scenes;
      expect(scenes).toHaveLength(2);
      expect(scenes.find((s) => s.sceneId === "scene-3")).toBeUndefined();
    });

    it("removes hotspots pointing to the deleted scene", () => {
      useProjectStore.getState().setProjectData(createTestData());
      useProjectStore.getState().deleteScene("scene-2");
      const scene1 = useProjectStore
        .getState()
        .projectData!.scenes.find((s) => s.sceneId === "scene-1")!;
      expect(
        scene1.hotspots.find((h) => h.targetSceneId === "scene-2"),
      ).toBeUndefined();
      expect(scene1.hotspots).toHaveLength(1);
    });

    it("does nothing if projectData is null", () => {
      useProjectStore.getState().deleteScene("scene-1");
      expect(useProjectStore.getState().projectData).toBeNull();
    });
  });
});
