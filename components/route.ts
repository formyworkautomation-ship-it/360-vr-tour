import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { isValidSceneId } from "@/lib/validation";

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const { sceneId } = await request.json();
    if (!isValidSceneId(sceneId)) {
      return NextResponse.json(
        { success: false, error: "Invalid scene ID" },
        { status: 400 },
      );
    }

    const filePath = path.join(
      process.cwd(),
      "public",
      "data",
      "final_project_data.json",
    );
    const fileData = await fs.readFile(filePath, "utf-8");
    const projectData = JSON.parse(fileData);

    // 1. إزالة المشهد من مصفوفة المشاهد
    projectData.scenes = projectData.scenes.filter(
      (s: any) => s.sceneId !== sceneId,
    );

    // 2. إزالة كل النقاط الساخنة التي تشير إلى هذا المشهد المحذوف
    projectData.scenes.forEach((scene: any) => {
      scene.hotspots = scene.hotspots.filter(
        (h: any) => h.targetSceneId !== sceneId,
      );
    });

    // 3. حفظ التغييرات في ملف JSON
    await fs.writeFile(filePath, JSON.stringify(projectData, null, 2), "utf-8");

    // 4. حذف ملفات الصور المرتبطة (الصورة الأصلية والمصغرة)
    const safeFilename = `${sceneId}.jpg`;
    const imagePath = path.join(
      process.cwd(),
      "public",
      "images",
      safeFilename,
    );
    const previewPath = path.join(
      process.cwd(),
      "public",
      "previews",
      safeFilename,
    );

    // Verify resolved paths stay within expected directories
    const imagesBase = path.join(process.cwd(), "public", "images");
    const previewsBase = path.join(process.cwd(), "public", "previews");

    if (
      !path.resolve(imagePath).startsWith(imagesBase) ||
      !path.resolve(previewPath).startsWith(previewsBase)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid scene ID" },
        { status: 400 },
      );
    }

    // استخدام try-catch لكل ملف على حدة لتجنب فشل العملية إذا كان أحد الملفات محذوفاً بالفعل
    try {
      await fs.unlink(imagePath);
    } catch (err: any) {
      if (err.code !== "ENOENT")
        console.error("Failed to delete image file");
    }
    try {
      await fs.unlink(previewPath);
    } catch (err: any) {
      if (err.code !== "ENOENT")
        console.error("Failed to delete preview file");
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Server Error in /api/delete-scene");
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
