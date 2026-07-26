import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";

// تهيئة الاتصال بقاعدة بيانات سوبابيز
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: Request) {
  // تأمين المسار: السماح بالحذف في وضع التطوير فقط
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, error: "غير مصرح بإجراء هذا التعديل في بيئة الإنتاج" },
      { status: 401 },
    );
  }

  try {
    const { sceneId } = await request.json();

    if (!sceneId) {
      return NextResponse.json(
        { success: false, error: "معرف المشهد مفقود" },
        { status: 400 },
      );
    }

    // التفريق بين المشروعات السحابية (Supabase UUID) والمحلية التراثية (IMG_)
    const isCloudScene = !sceneId.startsWith("IMG_");

    if (isCloudScene && supabaseUrl && supabaseKey) {
      // 1. الحذف من قاعدة البيانات سوبابيز (سيقوم بحذف الهوتسبوتس المرتبطة تلقائياً إذا كان الـ Cascade مفعلاً)
      const { error: dbError } = await supabase
        .from("scenes")
        .delete()
        .eq("id", sceneId);

      if (dbError) {
        console.error("خطأ أثناء الحذف من سوبابيز:", dbError);
        return NextResponse.json(
          { success: false, error: dbError.message },
          { status: 500 },
        );
      }

      // 2. الحذف الفيزيائي لمجلد مكعبات الصور (Tiles) من السيرفر المحلي
      try {
        const dirPath = path.join(process.cwd(), "public", "tiles", sceneId);
        await fs.rm(dirPath, { recursive: true, force: true });
      } catch (fileError) {
        console.warn(
          `لم يتم العثور على مجلد الصور للمشهد ${sceneId} لحذفه فيزيائياً.`,
        );
      }

      return NextResponse.json({ success: true, mode: "cloud" });
    }

    // ==========================================
    // منطق الحذف للمشاهد المحلية (ملف JSON القديم)
    // ==========================================
    const filePath = path.join(
      process.cwd(),
      "public",
      "data",
      "final_project_data.json",
    );

    let fileData;
    try {
      fileData = await fs.readFile(filePath, "utf-8");
    } catch (err) {
      return NextResponse.json(
        { success: false, error: "ملف قاعدة البيانات المحلي غير موجود" },
        { status: 404 },
      );
    }

    const projectData = JSON.parse(fileData);

    // 1. إزالة المشهد نفسه من المصفوفة
    projectData.scenes = projectData.scenes.filter(
      (s: any) => s.sceneId !== sceneId,
    );

    // 2. تنظيف الروابط الميتة: إزالة أي نقطة ساخنة تؤدي لهذا المشهد من باقي المشاهد
    projectData.scenes.forEach((scene: any) => {
      if (scene.hotspots) {
        scene.hotspots = scene.hotspots.filter(
          (h: any) => h.targetSceneId !== sceneId,
        );
      }
    });

    // حفظ التعديلات في الملف
    await fs.writeFile(filePath, JSON.stringify(projectData, null, 4), "utf-8");

    // 3. الحذف الفيزيائي لصورة الـ JPG الأصلية
    try {
      const imagePath = path.join(
        process.cwd(),
        "public",
        "images",
        `${sceneId}.jpg`,
      );
      await fs.unlink(imagePath);
    } catch (fileError) {
      console.warn(
        `الصورة الأصلية ${sceneId}.jpg غير موجودة لحذفها فيزيائياً.`,
      );
    }

    return NextResponse.json({ success: true, mode: "local" });
  } catch (error: any) {
    console.error("خطأ في الخادم أثناء دورة الحذف:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
