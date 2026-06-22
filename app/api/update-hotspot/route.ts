import { withProjectData, findScene } from "@/lib/project-data";

export const POST = withProjectData((projectData, body) => {
  const {
    sourceSceneId,
    targetSceneId,
    yaw,
    pitch,
    newYaw,
    newPitch,
    newTargetSceneId,
    type,
    customImageUrl,
    opacity,
    label,
    rotation,
  } = body;

  const scene = findScene(projectData, sourceSceneId);
  if (scene) {
    // البحث عن النقطة المحددة بدقة باستخدام الإحداثيات القديمة لضمان عدم الخطأ
    const hotspot = scene.hotspots.find(
      (h: { targetSceneId: string; yaw: number; pitch: number }) =>
        h.targetSceneId === targetSceneId && h.yaw === yaw && h.pitch === pitch,
    );

    if (hotspot) {
      if (newYaw !== undefined) hotspot.yaw = newYaw;
      if (newPitch !== undefined) hotspot.pitch = newPitch;
      if (newTargetSceneId !== undefined) hotspot.targetSceneId = newTargetSceneId;
      if (type !== undefined) hotspot.type = type;
      if (customImageUrl !== undefined) hotspot.customImageUrl = customImageUrl;
      if (opacity !== undefined) hotspot.opacity = opacity;
      if (label !== undefined) hotspot.label = label;
      if (rotation !== undefined) hotspot.rotation = rotation;
    }
  }
});
