// local_builder.mjs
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

// 1. التعديل الهندسي الصارم: إلغاء القيمة الافتراضية الصامتة ومنع الـ Fallback لجولة الزيتون!
const tourId = process.argv[2];

if (!tourId || tourId.trim() === "" || tourId === "undefined") {
  console.error(
    "❌ خطأ فادح: لم يتم تمرير معرف الجولة (tourId) للاسكربت. تم إيقاف التصدير لمنع رفع جولة خاطئة.",
  );
  process.exit(1);
}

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
  console.log(`⚡ بدء التصدير المحلي المعزول للجولة: [ ${tourId} ]...`);

  try {
    // 2. تنظيف مجلد التصدير بالكامل قبل البناء لمنع تراكم الصور القديمة التقيلة
    await fs.rm(outputDir, { recursive: true, force: true }).catch(() => {});
    await fs.mkdir(outputDir, { recursive: true });

    let scenes = [];
    let hotspots = [];
    let dataSource = "Supabase DB";

    // 3. نظام الجلب الهجين: المحاولة من Supabase أولاً
    try {
      const { data: dbScenes, error: scenesError } = await supabase
        .from("scenes")
        .select("*")
        .eq("tour_id", tourId)
        .order("id", { ascending: true });

      if (scenesError) throw new Error(scenesError.message);

      if (dbScenes && dbScenes.length > 0) {
        scenes = dbScenes;
        const sceneIds = scenes.map((s) => s.id);

        if (sceneIds.length > 0) {
          const { data: hsData } = await supabase
            .from("hotspots")
            .select("*")
            .in("scene_id", sceneIds);
          hotspots = hsData || [];
        }
      } else {
        throw new Error(
          "لم يتم العثور على مشاهد في قاعدة البيانات، سيتم الانتقال للملفات المحلية.",
        );
      }
    } catch (dbError) {
      console.warn(`⚠️ [تنبيه الجلب]: ${dbError.message}`);
      console.log(
        `📂 جاري التحويل التلقائي لجلب المشاهد من ملفات JSON المحلية المعزولة...`,
      );
      dataSource = "Local JSON File";

      const isolatedJson = path.join(
        process.cwd(),
        "public",
        "data",
        `${tourId}.json`,
      );
      const fallbackJson = path.join(
        process.cwd(),
        "public",
        "data",
        "final_project_data.json",
      );

      try {
        const fileData = await fs.readFile(isolatedJson, "utf-8");
        const parsed = JSON.parse(fileData);
        scenes = parsed.scenes || [];
        hotspots = parsed.hotspots || [];
      } catch {
        try {
          const fileData = await fs.readFile(fallbackJson, "utf-8");
          const parsed = JSON.parse(fileData);
          scenes = (parsed.scenes || []).filter(
            (s) => s.tour_id === tourId || parsed.id === tourId || s.sceneId,
          );
          hotspots = parsed.hotspots || [];
        } catch (jsonErr) {
          throw new Error(
            `فشل جلب البيانات من السحابة ومن الملفات المحلية للجولة: ${tourId}`,
          );
        }
      }
    }

    if (scenes.length === 0) {
      throw new Error(
        `الجولة [ ${tourId} ] فارغة تماماً ولا تحتوي على أي مشاهد صالحة للتصدير!`,
      );
    }

    console.log(
      `📌 تم جلب (${scenes.length}) مشهد بنجاح المصدر: [ ${dataSource} ]`,
    );

    // 4. التحديث الهندسي الحاسم: طبقة توحيد وتطبيع البيانات (Data Normalization Layer)
    // تحويل أعمدة قاعدة البيانات (id, scene_name) إلى الصيغة القياسية للعارض (sceneId, name)
    const formattedScenes = scenes.map((s) => {
      const sceneId = s.sceneId || s.id;
      const sceneName =
        s.name ||
        s.scene_name ||
        `مشهد_${sceneId ? sceneId.toString().slice(0, 8) : "بدون_اسم"}`;

      // فلترة النقاط التفاعلية التابعة لهذا المشهد
      const sceneHotspotsRaw = hotspots.filter(
        (h) => h.scene_id === sceneId || h.sceneId === sceneId,
      );

      // تجهيز النقاط التفاعلية بالصيغة القياسية للعارض
      const formattedHotspots =
        s.hotspots && Array.isArray(s.hotspots)
          ? s.hotspots
          : sceneHotspotsRaw.map((h) => ({
              targetSceneId: h.metadata?.targetSceneId || h.targetSceneId || "",
              yaw: h.position?.yaw ?? h.yaw ?? 0,
              pitch: h.position?.pitch ?? h.pitch ?? 0,
              type: h.type || "info",
              label: h.metadata?.label || h.label || "",
              opacity: h.metadata?.opacity ?? h.opacity ?? 1,
              rotation: h.metadata?.rotation ?? h.rotation ?? 0,
              width: h.metadata?.width ?? h.width ?? 100,
              height: h.metadata?.height ?? h.height ?? 100,
              borderRadius: h.metadata?.borderRadius ?? h.borderRadius ?? 8,
              customImageUrl:
                h.metadata?.customImageUrl || h.customImageUrl || "",
              polygonPoints:
                h.metadata?.polygonPoints || h.polygonPoints || null,
              infoTitle: h.metadata?.infoTitle || h.infoTitle || "",
              infoDescription:
                h.metadata?.infoDescription || h.infoDescription || "",
              infoImage: h.metadata?.infoImage || h.infoImage || "",
              infoLink: h.metadata?.infoLink || h.infoLink || "",
            }));

      return {
        sceneId: sceneId,
        name: sceneName,
        initialYaw:
          s.initialYaw != null
            ? parseFloat(s.initialYaw)
            : s.initial_yaw != null
              ? parseFloat(s.initial_yaw)
              : 0,
        initialPitch:
          s.initialPitch != null
            ? parseFloat(s.initialPitch)
            : s.initial_pitch != null
              ? parseFloat(s.initial_pitch)
              : 0,
        hotspots: formattedHotspots,
      };
    });

    // 5. تجميع وبناء ملف البيانات الشامل data.json بصيغة الواجهة القياسية
    const projectData = {
      id: tourId,
      build_time: new Date().toISOString(),
      source: dataSource,
      scenes: formattedScenes, // إدراج المشاهد بعد توحيد أسمائها وهيكلتها
    };

    const jsonPath = path.join(outputDir, "data.json");
    await fs.writeFile(jsonPath, JSON.stringify(projectData, null, 2), "utf-8");
    console.log("✅ تم توليد ملف data.json المعزول والموحد بنجاح.");

    // 6. النسخ الصارم لمكعبات الصور (Tiles) التابعة لهذه الجولة فقط!
    console.log(
      "📦 جاري نسخ مكعبات الصور (Tiles) الخاصة بمشاهد هذه الجولة فقط...",
    );
    const destPanosDir = path.join(outputDir, "tiles");
    await fs.mkdir(destPanosDir, { recursive: true });

    let copiedCount = 0;
    for (const scene of formattedScenes) {
      const targetId = scene.sceneId;
      if (!targetId) continue;

      const sceneTileSrc = path.join(
        process.cwd(),
        "public",
        "tiles",
        targetId,
      );
      const sceneTileDest = path.join(destPanosDir, targetId);

      try {
        await copyDirectory(sceneTileSrc, sceneTileDest);
        copiedCount++;
      } catch (err) {
        console.warn(
          `⚠️ مجلد الصور للمشهد [ ${targetId} ] غير موجود في public/tiles.`,
        );
      }
    }

    // 7. نسخ الأيقونات واللوجو الأرضي إن وجد
    const iconsSrc = path.join(process.cwd(), "public", "icons");
    const iconsDest = path.join(outputDir, "icons");
    await copyDirectory(iconsSrc, iconsDest);

    const logoSrc = path.join(process.cwd(), "public", "logo.png");
    const logoDest = path.join(outputDir, "logo.png");
    await fs.copyFile(logoSrc, logoDest).catch(() => {});

    console.log(
      `🚀 نجاح هندسي باهر: تم تصدير الجولة (${tourId}) بعدد (${copiedCount}) مشهد داخل المجلد: dist_tour/${tourId}`,
    );
  } catch (error) {
    console.error("❌ فشل عملية التصدير المحلي:", error.message);
    process.exit(1);
  }
}

buildLocalTour();
