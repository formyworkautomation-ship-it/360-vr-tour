import { NextResponse } from "next/server";
import { processPanorama } from "@/lib/panorama-processor";
import path from "path";

export async function POST(request: Request) {
  try {
    const { fileName } = await request.json();

    // تحديد مسارات الملفات (بافتراض أن الصور الخام تُرفع مؤقتاً في مجلد uploads)
    const inputPath = path.join(process.cwd(), "public", "uploads", fileName);
    const sceneId = fileName.split(".")[0];
    const outputDir = path.join(process.cwd(), "public", "tiles", sceneId);

    // تشغيل معالج الصور
    await processPanorama(inputPath, outputDir);

    // إرجاع مسار المجلد الجديد ليتم استخدامه في Marzipano
    return NextResponse.json({
      success: true,
      sceneId: sceneId,
      tileUrl: `/tiles/${sceneId}`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 },
    );
  }
}
