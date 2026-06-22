import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { isValidSceneId, isFiniteNumber } from '@/lib/validation';

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { sourceSceneId, targetSceneId, yaw, pitch } = body;

    if (!isValidSceneId(sourceSceneId) || !isValidSceneId(targetSceneId)) {
      return NextResponse.json({ success: false, error: 'Invalid scene ID' }, { status: 400 });
    }
    if (!isFiniteNumber(yaw) || !isFiniteNumber(pitch)) {
      return NextResponse.json({ success: false, error: 'Invalid coordinates' }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), 'public', 'data', 'final_project_data.json');
    const fileData = await fs.readFile(filePath, 'utf-8');
    const projectData = JSON.parse(fileData);

    const sceneToUpdate = projectData.scenes.find((s: any) => s.sceneId === sourceSceneId);
    
    if (sceneToUpdate) {
      sceneToUpdate.hotspots = sceneToUpdate.hotspots.filter((h: any) => !(h.targetSceneId === targetSceneId && h.yaw === yaw && h.pitch === pitch));
    }

    await fs.writeFile(filePath, JSON.stringify(projectData, null, 4), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
