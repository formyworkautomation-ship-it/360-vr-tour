import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const PROJECT_DATA_PATH = path.join(
  process.cwd(),
  "public",
  "data",
  "final_project_data.json",
);

export async function readProjectData() {
  const raw = await fs.readFile(PROJECT_DATA_PATH, "utf-8");
  return JSON.parse(raw);
}

export async function writeProjectData(
  data: unknown,
  indent: number = 4,
): Promise<void> {
  await fs.writeFile(
    PROJECT_DATA_PATH,
    JSON.stringify(data, null, indent),
    "utf-8",
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function findScene(projectData: { scenes: any[] }, sceneId: string): any | undefined {
  return projectData.scenes.find((s: any) => s.sceneId === sceneId);
}

type ProjectMutationHandler = (
  projectData: ReturnType<typeof JSON.parse>,
  body: ReturnType<typeof JSON.parse>,
) => void | Promise<void>;

export function withProjectData(handler: ProjectMutationHandler) {
  return async (request: Request) => {
    if (process.env.NODE_ENV !== "development") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    try {
      const body = await request.json();
      const projectData = await readProjectData();

      await handler(projectData, body);

      await writeProjectData(projectData);
      return NextResponse.json({ success: true });
    } catch {
      return NextResponse.json(
        { success: false, error: "Internal Server Error" },
        { status: 500 },
      );
    }
  };
}
