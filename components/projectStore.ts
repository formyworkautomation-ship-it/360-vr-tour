import { create } from "zustand";
import { produce } from "immer";
import type { ProjectData, Scene, Hotspot } from "./project";

interface ProjectState {
  projectData: ProjectData | null;
  currentSceneId: string | null;
  isEditMode: boolean;

  // الإجراءات (Actions)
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
}

export const useProjectStore = create<ProjectState>((set) => ({
  projectData: null,
  currentSceneId: null,
  isEditMode: process.env.NODE_ENV === "development",

  setProjectData: (data) => set({ projectData: data }),

  setCurrentSceneId: (sceneId) => set({ currentSceneId: sceneId }),

  // استخدام Immer يسمح بتعديل عميق وسريع جداً دون الحاجة لنسخ المصفوفات بالكامل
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

        // 1. حذف المشهد نفسه
        draft.projectData.scenes = draft.projectData.scenes.filter(
          (s) => s.sceneId !== sceneId,
        );

        // 2. حذف كل النقاط الساخنة التي كانت تؤدي إلى هذا المشهد المحذوف
        draft.projectData.scenes.forEach((scene) => {
          scene.hotspots = scene.hotspots.filter(
            (h) => h.targetSceneId !== sceneId,
          );
        });
      }),
    ),
}));
