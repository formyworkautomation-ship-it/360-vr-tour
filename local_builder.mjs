import fs from "fs/promises";
import path from "path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

// قراءة ملف البيئة المحلي
dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ خطأ هندسي: مفاتيح Supabase غير موجودة في ملف .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// تحديد معرف الجولة من أمر التشغيل أو استخدام جولة الزيتون كافتراضي
const tourId = process.argv[2] || "elzaytoon_house";
const outputDir = path.join(process.cwd(), "dist_tour", tourId);

async function copyDirectory(src, dest) {
  try {
    await fs.mkdir(dest, { recursive: true });
    const entries = await fs.readdir(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      if (entry.isDirectory()) {
        await copyDirectory(srcPath, destPath);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn(`⚠️ تنبيه: تعذر نسخ المسار ${src}:`, error.message);
    }
  }
}

async function buildLocalTour() {
  console.log(`⚡ بدء التصدير المحلي للجولة: [ ${tourId} ]...`);

  try {
    // 1. إنشاء مجلد التصدير النظيف
    await fs.mkdir(outputDir, { recursive: true });

    // 2. جلب المشاهد من قاعدة البيانات المحلية الخاصة بهذه الجولة فقط
    const { data: scenes, error: scenesError } = await supabase
      .from("scenes")
      .select("*")
      .eq("tour_id", tourId)
      .order("id", { ascending: true });

    if (scenesError)
      throw new Error(`خطأ في جلب المشاهد: ${scenesError.message}`);

    // 3. جلب النقاط التفاعلية المرتبطة بمشاهد هذه الجولة حصراً
    const sceneIds = scenes ? scenes.map((s) => s.id) : [];
    let hotspots = [];
    if (sceneIds.length > 0) {
      const { data: hsData, error: hotspotsError } = await supabase
        .from("hotspots")
        .select("*")
        .in("scene_id", sceneIds);

      if (hotspotsError)
        throw new Error(`خطأ في جلب النقاط: ${hotspotsError.message}`);
      hotspots = hsData || [];
    }

    // 4. تجميع وبناء ملف البيانات الشامل data.json
    const projectData = {
      id: tourId,
      build_time: new Date().toISOString(),
      scenes: scenes || [],
      hotspots: hotspots || [],
    };

    const jsonPath = path.join(outputDir, "data.json");
    await fs.writeFile(jsonPath, JSON.stringify(projectData, null, 2), "utf-8");
    console.log("✅ تم توليد ملف data.json بنجاح.");

    // 5. التعديل الهندسي الصارم: نسخ صور المشاهد التابعة لهذه الجولة فقط!
    console.log(
      "📦 جاري نسخ ملفات المشاهد والصور الخاصة بالجولة المحددة فقط...",
    );
    const destPanosDir = path.join(outputDir, "tiles");
    await fs.mkdir(destPanosDir, { recursive: true });

    for (const scene of scenes || []) {
      const sceneTileSrc = path.join(
        process.cwd(),
        "public",
        "tiles",
        scene.id,
      );
      const sceneTileDest = path.join(destPanosDir, scene.id);
      try {
        await copyDirectory(sceneTileSrc, sceneTileDest);
      } catch (err) {
        console.warn(
          `⚠️ مجلد الصور للمشهد ${scene.id} غير موجود في public/tiles.`,
        );
      }
    }

    // 6. نسخ الأيقونات واللوجو الأرضي إن وجد
    const iconsSrc = path.join(process.cwd(), "public", "icons");
    const iconsDest = path.join(outputDir, "icons");
    await copyDirectory(iconsSrc, iconsDest);

    const logoSrc = path.join(process.cwd(), "public", "logo.png");
    const logoDest = path.join(outputDir, "logo.png");
    try {
      await fs.copyFile(logoSrc, logoDest);
    } catch (e) {}

    console.log(
      `🚀 نجاح هندسي: تم تصدير الجولة بالكامل داخل المجلد: dist_tour/${tourId}`,
    );
  } catch (error) {
    console.error("❌ فشل عملية التصدير المحلي:", error.message);
    process.exit(1);
  }
}

buildLocalTour();
