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

    // 1. تحويل الملف وتوليد المعرفات
    const buffer = Buffer.from(await file.arrayBuffer());
    const sceneId = crypto.randomUUID();
    const fileExtension = file.name.split(".").pop();
    const fileName = `${sceneId}.${fileExtension}`;
    const originalName = file.name.replace(`.${fileExtension}`, "");

    // 2. المعالجة الهندسية (التقطيع)
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    const outputDir = path.join(process.cwd(), "public", "tiles", sceneId);
    await fs.mkdir(uploadDir, { recursive: true });
    const inputPath = path.join(uploadDir, fileName);
    await fs.writeFile(inputPath, buffer);
    await processPanorama(inputPath, outputDir);

    // تجهيز كيان المشهد الجديد
    const newScene = {
      sceneId: sceneId,
      name: originalName,
      hotspots: [],
    };

    // 3. التخزين في قاعدة بيانات Supabase
    if (supabaseUrl && supabaseKey) {
      const { error: dbError } = await supabase.from("scenes").insert({
        id: sceneId,
        tour_id: tourId, // حفظ ربط الصورة بالجولة هنا بدقة!
        scene_name: originalName,
        image_url: `/tiles/${sceneId}`,
      });

      if (dbError) {
        console.error("خطأ في قاعدة بيانات Supabase:", dbError);
      }
    }

    // 4. الدمج اللحظي في ملف JSON المرجعي لضمان توافق النظام
    const jsonPath = path.join(
      process.cwd(),
      "public",
      "data",
      "final_project_data.json",
    );
    try {
      const fileData = await fs.readFile(jsonPath, "utf-8");
      const projectData = JSON.parse(fileData);
      projectData.scenes.push(newScene);
      await fs.writeFile(
        jsonPath,
        JSON.stringify(projectData, null, 2),
        "utf-8",
      );
    } catch (jsonError) {
      console.error("خطأ في تحديث ملف JSON:", jsonError);
    }

    // 5. الإرجاع المباشر للواجهة
    return NextResponse.json({
      success: true,
      scene: newScene,
    });
  } catch (error: any) {
    console.error("Panorama Processing Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "حدث خطأ داخلي" },
      { status: 500 },
    );
  }
}
