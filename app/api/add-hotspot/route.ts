import { withProjectData, findScene } from "@/lib/project-data";

export const POST = withProjectData((projectData, body) => {
  const { sourceSceneId, targetSceneId, yaw, pitch, type, label } = body;

  const scene = findScene(projectData, sourceSceneId);
  if (scene) {
    // تم إلغاء شرط منع التكرار للسماح بوضع أكثر من نقطة تؤدي لنفس المشهد
    scene.hotspots.push({
      targetSceneId,
      yaw,
      pitch,
      type: type || "ground-radar",
      label: label || "",
    });
  }
});
