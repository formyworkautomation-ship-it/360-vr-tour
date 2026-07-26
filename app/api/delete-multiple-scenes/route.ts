import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, error: "غير مصرح بإجراء هذا التعديل في بيئة الإنتاج" },
      { status: 401 },
    );
  }

  try {
    const { sceneIds } = await request.json();

    if (!sceneIds || !Array.isArray(sceneIds) || sceneIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "مصفوفة معرفات المشاهد مفقودة" },
        { status: 400 },
      );
    }

    // فصل المشاهد السحابية عن المشاهد المحلية التراثية
    const cloudIds = sceneIds.filter((id) => !id.startsWith("IMG_"));
    const localIds = sceneIds.filter((id) => id.startsWith("IMG_"));

    // 1. معالجة المشاهد السحابية (Supabase)
    if (cloudIds.length > 0 && supabaseUrl && supabaseKey) {
      const { error: dbError } = await supabase
        .from("scenes")
        .delete()
        .in("id", cloudIds); // الحذف بالجملة من الداتا بيز

      if (dbError) {
        console.error("خطأ أثناء الحذف المتعدد من سوبابيز:", dbError);
        return NextResponse.json(
          { success: false, error: dbError.message },
          { status: 500 },
        );
      }

      // الحذف الفيزيائي لمجلدات مكعبات الصور
      for (const id of cloudIds) {
        try {
          const dirPath = path.join(process.cwd(), "public", "tiles", id);
          await fs.rm(dirPath, { recursive: true, force: true });
        } catch (fileError) {
          console.warn(`مجلد الصور للمشهد ${id} غير موجود.`);
        }
      }
    }

    // 2. معالجة المشاهد المحلية (JSON)
    const filePath = path.join(
      process.cwd(),
      "public",
      "data",
      "final_project_data.json",
    );
    let projectData;

    try {
      const fileData = await fs.readFile(filePath, "utf-8");
      projectData = JSON.parse(fileData);

      // فلترة المشاهد المحذوفة وإزالة الروابط الميتة
      projectData.scenes = projectData.scenes.filter(
        (s: any) => !sceneIds.includes(s.sceneId),
      );
      projectData.scenes.forEach((scene: any) => {
        if (scene.hotspots) {
          scene.hotspots = scene.hotspots.filter(
            (h: any) => !sceneIds.includes(h.targetSceneId),
          );
        }
      });

      await fs.writeFile(
        filePath,
        JSON.stringify(projectData, null, 4),
        "utf-8",
      );

      // الحذف الفيزيائي للصور الأصلية
      for (const id of localIds) {
        try {
          const imagePath = path.join(
            process.cwd(),
            "public",
            "images",
            `${id}.jpg`,
          );
          await fs.unlink(imagePath);
        } catch (fileError) {
          console.warn(`الصورة الأصلية ${id}.jpg غير موجودة.`);
        }
      }
    } catch (err) {
      // تجاهل الخطأ إذا لم يكن ملف JSON موجوداً
    }

    return NextResponse.json({ success: true, deletedCount: sceneIds.length });
  } catch (error: any) {
    console.error("خطأ في الخادم أثناء دورة الحذف المتعدد:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
