import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { sceneId, newName } = await request.json();

    if (!sceneId || !newName) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: sceneId, newName' },
        { status: 400 }
      );
    }

    const filePath = path.join(process.cwd(), 'public', 'data', 'final_project_data.json');
    const fileData = await fs.readFile(filePath, 'utf-8');
    const projectData = JSON.parse(fileData);

    const sceneToUpdate = projectData.scenes.find((s: any) => s.sceneId === sceneId);
    if (!sceneToUpdate) {
      return NextResponse.json(
        { success: false, error: `Scene not found: ${sceneId}` },
        { status: 404 }
      );
    }

    sceneToUpdate.name = newName;

    await fs.writeFile(filePath, JSON.stringify(projectData, null, 4), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Server Error in /api/update-scene-name:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}
