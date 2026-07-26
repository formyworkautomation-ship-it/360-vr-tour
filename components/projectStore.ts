import { create } from "zustand";
import { produce } from "immer";
import type { ProjectData, Scene, Hotspot } from "./project";

interface ProjectState {
  projectData: ProjectData | null;
  currentSceneId: string | null;
  isEditMode: boolean;

  setProjectData: (data: ProjectData) => void;
  setCurrentSceneId: (sceneId: string) => void;
  updateSceneName: (sceneId: string, newName: string) => void;
  updateHotspotCoordinates: (
    sourceId: string,
    targetId: string,
    newYaw: number,
    newPitch: number,
  ) => void;
  addHotspot: (sceneId: string, hotspot: Hotspot) => void;
  deleteHotspot: (
    sceneId: string,
    targetId: string,
    yaw: number,
    pitch: number,
  ) => void;
  updateHotspot: (
    sourceSceneId: string,
    targetSceneId: string,
    yaw: number,
    pitch: number,
    updates: Partial<Hotspot>,
  ) => void;
  deleteScene: (sceneId: string) => void;
  deleteMultipleScenes: (sceneIds: string[]) => void; // إضافة دالة الحذف المتعدد
}

export const useProjectStore = create<ProjectState>((set) => ({
  projectData: null,
  currentSceneId: null,
  isEditMode: process.env.NODE_ENV === "development",

  setProjectData: (data) => set({ projectData: data }),
  setCurrentSceneId: (sceneId) => set({ currentSceneId: sceneId }),

  updateSceneName: (sceneId, newName) =>
    set(
      produce((draft: ProjectState) => {
        const scene = draft.projectData?.scenes.find(
          (s) => s.sceneId === sceneId,
        );
        if (scene) scene.name = newName;
      }),
    ),

  updateHotspotCoordinates: (sourceId, targetId, newYaw, newPitch) =>
    set(
      produce((draft: ProjectState) => {
        const scene = draft.projectData?.scenes.find(
          (s) => s.sceneId === sourceId,
        );
        if (scene) {
          const hotspot = scene.hotspots.find(
            (h) => h.targetSceneId === targetId,
          );
          if (hotspot) {
            hotspot.yaw = newYaw;
            hotspot.pitch = newPitch;
          }
        }
      }),
    ),

  addHotspot: (sceneId, hotspot) =>
    set(
      produce((draft: ProjectState) => {
        const scene = draft.projectData?.scenes.find(
          (s) => s.sceneId === sceneId,
        );
        if (scene) scene.hotspots.push(hotspot);
      }),
    ),

  deleteHotspot: (sceneId, targetId, yaw, pitch) =>
    set(
      produce((draft: ProjectState) => {
        const scene = draft.projectData?.scenes.find(
          (s) => s.sceneId === sceneId,
        );
        if (scene) {
          scene.hotspots = scene.hotspots.filter(
            (h) =>
              !(
                h.targetSceneId === targetId &&
                h.yaw === yaw &&
                h.pitch === pitch
              ),
          );
        }
      }),
    ),

  updateHotspot: (sourceSceneId, targetSceneId, yaw, pitch, updates) =>
    set(
      produce((draft: ProjectState) => {
        const scene = draft.projectData?.scenes.find(
          (s) => s.sceneId === sourceSceneId,
        );
        if (scene) {
          const hotspot = scene.hotspots.find(
            (h) =>
              h.targetSceneId === targetSceneId &&
              h.yaw === yaw &&
              h.pitch === pitch,
          );
          if (hotspot) Object.assign(hotspot, updates);
        }
      }),
    ),

  deleteScene: (sceneId) =>
    set(
      produce((draft: ProjectState) => {
        if (!draft.projectData) return;
        draft.projectData.scenes = draft.projectData.scenes.filter(
          (s) => s.sceneId !== sceneId,
        );
        draft.projectData.scenes.forEach((scene) => {
          scene.hotspots = scene.hotspots.filter(
            (h) => h.targetSceneId !== sceneId,
          );
        });
      }),
    ),

  deleteMultipleScenes: (sceneIds) =>
    set(
      produce((draft: ProjectState) => {
        if (!draft.projectData) return;
        draft.projectData.scenes = draft.projectData.scenes.filter(
          (s) => !sceneIds.includes(s.sceneId),
        );
        draft.projectData.scenes.forEach((scene) => {
          scene.hotspots = scene.hotspots.filter(
            (h) => !sceneIds.includes(h.targetSceneId),
          );
        });
      }),
    ),
}));
