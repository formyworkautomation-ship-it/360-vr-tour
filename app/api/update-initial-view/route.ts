import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import fs from "fs/promises";
import path from "path";

export async function POST(request: Request) {
  try {
    const { sceneId, initialYaw, initialPitch } = await request.json();

    if (
      !sceneId ||
      typeof initialYaw !== "number" ||
      typeof initialPitch !== "number"
    ) {
      return NextResponse.json(
        { success: false, error: "بيانات الإحداثيات مفقودة" },
        { status: 400 },
      );
    }

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "";

    let savedToSupabase = false;
    let savedToJson = false;

    // 1. التحديث الجذري في قاعدة البيانات (Supabase)
    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { data, error } = await supabase
        .from("scenes")
        .update({
          initial_yaw: initialYaw,
          initial_pitch: initialPitch,
        })
        .eq("id", sceneId)
        .select();

      if (!error && data && data.length > 0) {
        savedToSupabase = true;
      }
    }

    // 2. استعادة المسار القديم: التحديث الاحتياطي في ملف JSON المحلي
    try {
      const filePath = path.join(
        process.cwd(),
        "public",
        "data",
        "final_project_data.json",
      );
      const fileData = await fs.readFile(filePath, "utf-8");
      const projectData = JSON.parse(fileData);

      const sceneToUpdate = projectData.scenes.find(
        (s: any) => s.sceneId === sceneId,
      );
      if (sceneToUpdate) {
        sceneToUpdate.initialYaw = initialYaw;
        sceneToUpdate.initialPitch = initialPitch;
        await fs.writeFile(
          filePath,
          JSON.stringify(projectData, null, 4),
          "utf-8",
        );
        savedToJson = true;
      }
    } catch (fsError) {
      console.error("خطأ في تحديث ملف JSON:", fsError);
    }

    if (!savedToSupabase && !savedToJson) {
      return NextResponse.json(
        {
          success: false,
          error: "فشل الحفظ: لا يوجد اتصال بالقاعدة أو الملف المحلي.",
        },
        { status: 500 },
      );
    }

    // 3. إبادة كاش Next.js الإجباري لضمان قراءة البيانات الجديدة مباشرة عند التنشيط (Refresh)
    revalidatePath("/");

    return NextResponse.json({
      success: true,
      supabase: savedToSupabase,
      json: savedToJson,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
