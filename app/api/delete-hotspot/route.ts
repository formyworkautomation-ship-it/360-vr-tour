import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const { sourceSceneId, yaw, pitch } = await request.json();

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        {
          success: false,
          error: "بيانات الاتصال بقاعدة بيانات Supabase مفقودة",
        },
        { status: 500 },
      );
    }

    const { error: dbError } = await supabase
      .from("hotspots")
      .delete()
      .eq("scene_id", sourceSceneId)
      .contains("position", { yaw, pitch });

    if (dbError) {
      console.error("خطأ في حذف الهوتسبوت من Supabase:", dbError);
      return NextResponse.json(
        { success: false, error: dbError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, mode: "supabase-only" });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
