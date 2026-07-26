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
      newYaw,
      newPitch,
      newTargetSceneId,
      type,
      customImageUrl,
      opacity,
      label,
      rotation,
      width,
      height,
      borderRadius,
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

    const { data: currentHs, error: fetchErr } = await supabase
      .from("hotspots")
      .select("*")
      .eq("scene_id", sourceSceneId)
      .contains("position", { yaw, pitch })
      .maybeSingle();

    if (fetchErr || !currentHs) {
      return NextResponse.json(
        {
          success: false,
          error:
            fetchErr?.message ||
            "لم يتم العثور على النقطة التفاعلية في قاعدة البيانات",
        },
        { status: 404 },
      );
    }

    const updatedPosition = {
      yaw: newYaw !== undefined ? newYaw : yaw,
      pitch: newPitch !== undefined ? newPitch : pitch,
    };

    const updatedMetadata = {
      ...(currentHs.metadata || {}),
      targetSceneId:
        newTargetSceneId !== undefined
          ? newTargetSceneId
          : currentHs.metadata?.targetSceneId || targetSceneId,
      label: label !== undefined ? label : currentHs.metadata?.label || "",
      customImageUrl:
        customImageUrl !== undefined
          ? customImageUrl
          : currentHs.metadata?.customImageUrl || "",
      opacity:
        opacity !== undefined ? opacity : (currentHs.metadata?.opacity ?? 1),
      rotation:
        rotation !== undefined ? rotation : (currentHs.metadata?.rotation ?? 0),
      width: width !== undefined ? width : (currentHs.metadata?.width ?? 100),
      height:
        height !== undefined ? height : (currentHs.metadata?.height ?? 100),
      borderRadius:
        borderRadius !== undefined
          ? borderRadius
          : (currentHs.metadata?.borderRadius ?? 8),
      polygonPoints:
        polygonPoints !== undefined
          ? polygonPoints
          : currentHs.metadata?.polygonPoints || null,
      infoTitle:
        infoTitle !== undefined
          ? infoTitle
          : currentHs.metadata?.infoTitle || "",
      infoDescription:
        infoDescription !== undefined
          ? infoDescription
          : currentHs.metadata?.infoDescription || "",
      infoImage:
        infoImage !== undefined
          ? infoImage
          : currentHs.metadata?.infoImage || "",
      infoLink:
        infoLink !== undefined ? infoLink : currentHs.metadata?.infoLink || "",
    };

    const { error: dbError } = await supabase
      .from("hotspots")
      .update({
        position: updatedPosition,
        type: type !== undefined ? type : currentHs.type,
        metadata: updatedMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", currentHs.id);

    if (dbError) {
      console.error("خطأ في تحديث الهوتسبوت في Supabase:", dbError);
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
