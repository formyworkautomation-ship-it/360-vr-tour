import { withProjectData, findScene } from "@/lib/project-data";

export const POST = withProjectData((projectData, body) => {
  // استقبال الإحداثيات لضمان مسح النقطة المحددة فقط
  const { sourceSceneId, targetSceneId, yaw, pitch } = body;

  const scene = findScene(projectData, sourceSceneId);
  if (scene) {
    // الفلترة باستخدام الوجهة + الإحداثيات لعدم حذف النقاط المشابهة
    scene.hotspots = scene.hotspots.filter(
      (h: { targetSceneId: string; yaw: number; pitch: number }) =>
        !(
          h.targetSceneId === targetSceneId &&
          h.yaw === yaw &&
          h.pitch === pitch
        ),
    );
  }
});
