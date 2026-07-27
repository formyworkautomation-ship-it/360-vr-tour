// app/api/upload-panorama/route.ts
import { NextRequest, NextResponse } from "next/server";
import { processPanorama } from "@/lib/panorama-processor";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

// تهيئة الاتصال المباشر بقاعدة بيانات Supabase المحلية
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("panorama") as File | null;
    const tourId = formData.get("tourId") as string | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "لم يتم استلام أي ملف" },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 1. التحديث الهندسي: توليد UUID حتمي بناءً على بصمة الصورة (SHA-256 Hash) لمنع التكرار نهائياً
    const hash = crypto.createHash("sha256").update(buffer).digest("hex");
    const sceneId = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;

    const fileExtension = file.name.split(".").pop() || "jpg";
    const fileName = `${sceneId}.${fileExtension}`;
    const originalName = file.name.replace(`.${fileExtension}`, "");

    // 2. فحص الذاكرة: هل تم معالجة هذه الصورة من قبل؟
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    const outputDir = path.join(process.cwd(), "public", "tiles", sceneId);
    let isAlreadyProcessed = false;

    try {
      await fs.access(outputDir);
      isAlreadyProcessed = true; // المكعبات جاهزة، لا داعي لضغط وإجهاد السيرفر مجدداً!
    } catch {
      isAlreadyProcessed = false;
    }

    // التنفيذ البرمجي فقط في حالة أن الصورة جديدة فعلياً
    if (!isAlreadyProcessed) {
      await fs.mkdir(uploadDir, { recursive: true });
      const inputPath = path.join(uploadDir, fileName);
      await fs.writeFile(inputPath, buffer);

      // تنفيذ التقطيع الهندسي
      await processPanorama(inputPath, outputDir);

      // التحديث الهندسي: التنظيف الذاتي ومسح الصورة الخام فور انتهاء التقطيع لتوفير الهارد
      await fs
        .unlink(inputPath)
        .catch((err) => console.error("تنبيه: فشل مسح الملف المؤقت:", err));
    }

    // تجهيز كيان المشهد الجديد
    const newScene = {
      sceneId: sceneId,
      name: originalName,
      hotspots: [],
    };

    // 3. التخزين في قاعدة بيانات Supabase
    if (supabaseUrl && supabaseKey) {
      const { error: dbError } = await supabase.from("scenes").upsert(
        {
          id: sceneId,
          tour_id: tourId, // التأكد من ربط الصورة بالجولة الصحيحة
          scene_name: originalName,
          image_url: `/tiles/${sceneId}`,
        },
        { onConflict: "id" },
      ); // منع تكرار السجلات لو البصمة واحدة

      if (dbError) {
        console.error("خطأ في قاعدة بيانات Supabase:", dbError);
      }
    }

    // 4. التحديث الهندسي: العزل التام للجولات في ملفات JSON منفصلة باسم الـ tourId
    const jsonFileName = tourId ? `${tourId}.json` : "final_project_data.json";
    const jsonPath = path.join(process.cwd(), "public", "data", jsonFileName);

    try {
      await fs.mkdir(path.dirname(jsonPath), { recursive: true });
      let projectData = { scenes: [] as any[] };

      try {
        const fileData = await fs.readFile(jsonPath, "utf-8");
        projectData = JSON.parse(fileData);
      } catch {
        // لو الملف مش موجود هيتم إنشاؤه جديد بنظافة
      }

      // إضافة المشهد فقط لو مش مضاف قبل كدا في الملف
      const sceneExists = projectData.scenes.some(
        (s: any) => s.sceneId === sceneId,
      );
      if (!sceneExists) {
        projectData.scenes.push(newScene);
        await fs.writeFile(
          jsonPath,
          JSON.stringify(projectData, null, 2),
          "utf-8",
        );
      }
    } catch (jsonError) {
      console.error("خطأ في تحديث ملف JSON:", jsonError);
    }

    // 5. الإرجاع المباشر للواجهة
    return NextResponse.json({
      success: true,
      scene: newScene,
      deduplicated: isAlreadyProcessed, // إشعار الواجهة هل الصورة كانت مكررة وتم توفير وقتها أم لا
    });
  } catch (error: any) {
    console.error("Panorama Processing Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "حدث خطأ داخلي" },
      { status: 500 },
    );
  }
}
