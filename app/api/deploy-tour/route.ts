import { NextResponse } from "next/server";
import { exec } from "child_process";
import util from "util";
import path from "path";

const execPromise = util.promisify(exec);

export async function POST(request: Request) {
  // حماية أمنية: منع تشغيل أوامر السيرفر الآلية خارج بيئة التطوير المحلية
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, error: "غير مصرح بإجراء النشر من بيئة الإنتاج" },
      { status: 401 },
    );
  }

  try {
    const { tourId } = await request.json();

    if (!tourId || typeof tourId !== "string") {
      return NextResponse.json(
        { success: false, error: "معرف الجولة (tourId) مفقود أو غير صحيح" },
        { status: 400 },
      );
    }

    const builderScript = path.join(process.cwd(), "local_builder.mjs");
    const uploaderScript = path.join(process.cwd(), "upload_tour.mjs");

    // 1. تنفيذ مرحلة التصدير المحلي (Build)
    try {
      await execPromise(`node "${builderScript}" "${tourId}"`);
    } catch (buildError: any) {
      console.error("Build Script Error:", buildError);
      return NextResponse.json(
        {
          success: false,
          error: `فشل خطوة التصدير المحلي: ${buildError.stderr || buildError.message}`,
        },
        { status: 500 },
      );
    }

    // 2. تنفيذ مرحلة الرفع السحابي على R2 (Upload)
    try {
      await execPromise(`node "${uploaderScript}" "${tourId}"`);
    } catch (uploadError: any) {
      console.error("Upload Script Error:", uploadError);
      return NextResponse.json(
        {
          success: false,
          error: `فشل خطوة الرفع السحابي: ${uploadError.stderr || uploadError.message}`,
        },
        { status: 500 },
      );
    }

    // 3. إرجاع استجابة النجاح مع رابط العرض
    return NextResponse.json({
      success: true,
      message: "تم تصدير ورفع الجولة بنجاح إلى Cloudflare R2",
      tourId: tourId,
      liveUrl: `/viewer/${tourId}`,
    });
  } catch (error: any) {
    console.error("Deploy API General Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "حدث خطأ داخلي غير متوقع أثناء عملية النشر",
      },
      { status: 500 },
    );
  }
}
