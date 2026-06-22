import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { isValidSceneId, isFiniteNumber, isValidHotspotType, isValidLabel } from '@/lib/validation';

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { sourceSceneId, targetSceneId, yaw, pitch, type, label } = body;

    if (!isValidSceneId(sourceSceneId) || !isValidSceneId(targetSceneId)) {
      return NextResponse.json({ success: false, error: 'Invalid scene ID' }, { status: 400 });
    }
    if (!isFiniteNumber(yaw) || !isFiniteNumber(pitch)) {
      return NextResponse.json({ success: false, error: 'Invalid coordinates' }, { status: 400 });
    }
    if (type !== undefined && !isValidHotspotType(type)) {
      return NextResponse.json({ success: false, error: 'Invalid hotspot type' }, { status: 400 });
    }
    if (label !== undefined && !isValidLabel(label)) {
      return NextResponse.json({ success: false, error: 'Invalid label' }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), 'public', 'data', 'final_project_data.json');
    const fileData = await fs.readFile(filePath, 'utf-8');
    const projectData = JSON.parse(fileData);

    const sceneToUpdate = projectData.scenes.find((s: any) => s.sceneId === sourceSceneId);
    
    if (sceneToUpdate) {
      sceneToUpdate.hotspots.push({
        targetSceneId,
        yaw,
        pitch,
        type: type || 'ground-radar',
        label: label || ''
      });
    }

    await fs.writeFile(filePath, JSON.stringify(projectData, null, 4), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}