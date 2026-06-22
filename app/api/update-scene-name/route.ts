import { withProjectData, findScene } from "@/lib/project-data";

export const POST = withProjectData((projectData, body) => {
  const { sceneId, newName } = body;

  const scene = findScene(projectData, sceneId);
  if (scene) scene.name = newName;
});
