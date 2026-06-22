import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { sourceSceneId, targetSceneId, yaw, pitch, type, label } = await request.json();

    if (!sourceSceneId || !targetSceneId || yaw === undefined || pitch === undefined) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: sourceSceneId, targetSceneId, yaw, pitch' },
        { status: 400 }
      );
    }

    const filePath = path.join(process.cwd(), 'public', 'data', 'final_project_data.json');
    const fileData = await fs.readFile(filePath, 'utf-8');
    const projectData = JSON.parse(fileData);

    const sceneToUpdate = projectData.scenes.find((s: any) => s.sceneId === sourceSceneId);
    
    if (!sceneToUpdate) {
      return NextResponse.json(
        { success: false, error: `Scene not found: ${sourceSceneId}` },
        { status: 404 }
      );
    }

    // تم إلغاء شرط منع التكرار للسماح بوضع أكثر من نقطة تؤدي لنفس المشهد
    sceneToUpdate.hotspots.push({
      targetSceneId,
      yaw,
      pitch,
      type: type || 'ground-radar',
      label: label || ''
    });

    await fs.writeFile(filePath, JSON.stringify(projectData, null, 4), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Server Error in /api/add-hotspot:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}