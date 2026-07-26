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
    const {
      sourceSceneId,
      targetSceneId,
      yaw,
      pitch,
      type,
      label,
      polygonPoints,
      infoTitle,
      infoDescription,
      infoImage,
      infoLink,
    } = await request.json();

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        {
          success: false,
          error: "بيانات الاتصال بقاعدة بيانات Supabase مفقودة",
        },
        { status: 500 },
      );
    }

    const { error: dbError } = await supabase.from("hotspots").insert({
      scene_id: sourceSceneId,
      type: type || "ground-radar",
      position: { yaw, pitch },
      metadata: {
        targetSceneId,
        label: label || "",
        opacity: 1,
        rotation: 0,
        width: 100,
        height: 100,
        borderRadius: 8,
        polygonPoints: polygonPoints || null,
        infoTitle: infoTitle || "",
        infoDescription: infoDescription || "",
        infoImage: infoImage || "",
        infoLink: infoLink || "",
      },
    });

    if (dbError) {
      console.error("خطأ في حفظ الهوتسبوت في Supabase:", dbError);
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
