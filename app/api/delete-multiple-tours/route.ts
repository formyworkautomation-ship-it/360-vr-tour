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
    const { tourIds } = await request.json();

    if (!tourIds || !Array.isArray(tourIds) || tourIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "مصفوفة معرفات الجولات مفقودة" },
        { status: 400 },
      );
    }

    if (supabaseUrl && supabaseKey) {
      // 1. جلب أرقام المشاهد لحذف مجلداتها الفيزيائية
      const { data: scenesData, error: fetchError } = await supabase
        .from("scenes")
        .select("id")
        .in("tour_id", tourIds);

      if (!fetchError && scenesData && scenesData.length > 0) {
        for (const scene of scenesData) {
          try {
            const dirPath = path.join(
              process.cwd(),
              "public",
              "tiles",
              scene.id,
            );
            await fs.rm(dirPath, { recursive: true, force: true });
          } catch (fileError) {}
        }
      }

      // 2. إبادة الجولات من قاعدة البيانات
      const { error: dbError } = await supabase
        .from("tours")
        .delete()
        .in("id", tourIds);

      if (dbError) {
        return NextResponse.json(
          { success: false, error: dbError.message },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({ success: true, deletedCount: tourIds.length });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
