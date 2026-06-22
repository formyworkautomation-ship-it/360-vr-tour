import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { isValidSceneId, isFiniteNumber, isValidHotspotType, isValidLabel, isValidCustomImageUrl } from '@/lib/validation';

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { sourceSceneId, targetSceneId, yaw, pitch, newYaw, newPitch, newTargetSceneId, type, customImageUrl, opacity, label, rotation } = body;

    if (!isValidSceneId(sourceSceneId) || !isValidSceneId(targetSceneId)) {
      return NextResponse.json({ success: false, error: 'Invalid scene ID' }, { status: 400 });
    }
    if (!isFiniteNumber(yaw) || !isFiniteNumber(pitch)) {
      return NextResponse.json({ success: false, error: 'Invalid coordinates' }, { status: 400 });
    }
    if (newYaw !== undefined && !isFiniteNumber(newYaw)) {
      return NextResponse.json({ success: false, error: 'Invalid new coordinates' }, { status: 400 });
    }
    if (newPitch !== undefined && !isFiniteNumber(newPitch)) {
      return NextResponse.json({ success: false, error: 'Invalid new coordinates' }, { status: 400 });
    }
    if (newTargetSceneId !== undefined && !isValidSceneId(newTargetSceneId)) {
      return NextResponse.json({ success: false, error: 'Invalid target scene ID' }, { status: 400 });
    }
    if (type !== undefined && !isValidHotspotType(type)) {
      return NextResponse.json({ success: false, error: 'Invalid hotspot type' }, { status: 400 });
    }
    if (customImageUrl !== undefined && !isValidCustomImageUrl(customImageUrl)) {
      return NextResponse.json({ success: false, error: 'Invalid custom image URL' }, { status: 400 });
    }
    if (opacity !== undefined && (!isFiniteNumber(opacity) || opacity < 0 || opacity > 1)) {
      return NextResponse.json({ success: false, error: 'Invalid opacity' }, { status: 400 });
    }
    if (label !== undefined && !isValidLabel(label)) {
      return NextResponse.json({ success: false, error: 'Invalid label' }, { status: 400 });
    }
    if (rotation !== undefined && (!isFiniteNumber(rotation) || rotation < 0 || rotation > 360)) {
      return NextResponse.json({ success: false, error: 'Invalid rotation' }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), 'public', 'data', 'final_project_data.json');
    const fileData = await fs.readFile(filePath, 'utf-8');
    const projectData = JSON.parse(fileData);

    const sceneToUpdate = projectData.scenes.find((s: any) => s.sceneId === sourceSceneId);
    
    if (sceneToUpdate) {
      const hotspot = sceneToUpdate.hotspots.find((h: any) => h.targetSceneId === targetSceneId && h.yaw === yaw && h.pitch === pitch);
      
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

    await fs.writeFile(filePath, JSON.stringify(projectData, null, 4), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}