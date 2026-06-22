import type { Scene } from "@/components/project";

interface MarzipanoView {
  yaw: () => number;
  pitch: () => number;
  fov: () => number;
  setParameters: (params: { yaw: number; pitch: number; fov: number }) => void;
}

interface SceneEntry {
  scene: {
    view: () => MarzipanoView;
    switchTo: (opts: { transitionDuration: number }) => void;
  };
  data: Scene;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function performCinematicTransition(
  viewer: any,
  hotspot: { yaw: number; pitch: number; targetSceneId: string },
  sourceSceneData: Scene,
  targetEntry: SceneEntry,
  setCurrentSceneId: (id: string) => void,
) {
  const currentView = viewer.view();
  if (!currentView) return;

  let newTargetYaw = currentView.yaw();
  if (
    sourceSceneData.northOffset !== undefined &&
    targetEntry.data.northOffset !== undefined
  ) {
    newTargetYaw =
      hotspot.yaw + sourceSceneData.northOffset - targetEntry.data.northOffset;
  }

  viewer.lookTo(
    {
      yaw: hotspot.yaw,
      pitch: hotspot.pitch,
      fov: currentView.fov() * 0.6,
    },
    { duration: 700 },
  );

  setTimeout(() => {
    targetEntry.scene.view().setParameters({
      yaw: newTargetYaw,
      pitch: currentView.pitch(),
      fov: Math.PI / 2,
    });
    targetEntry.scene.switchTo({ transitionDuration: 1500 });
    setCurrentSceneId(hotspot.targetSceneId);
  }, 400);
}
