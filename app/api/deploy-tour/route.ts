// app/api/deploy-tour/route.ts
import { NextResponse } from "next/server";
import { exec } from "child_process";
import util from "util";
import path from "path";
import fs from "fs/promises";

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

    // 1. التحديث الهندسي: فحص استباقي للتأكد من وجود ملف بيانات الجولة المعزول قبل بدء البناء
    const isolatedJsonPath = path.join(
      process.cwd(),
      "public",
      "data",
      `${tourId}.json`,
    );
    const fallbackJsonPath = path.join(
      process.cwd(),
      "public",
      "data",
      "final_project_data.json",
    );

    let targetDataExists = false;
    try {
      await fs.access(isolatedJsonPath);
      targetDataExists = true;
    } catch {
      try {
        await fs.access(fallbackJsonPath);
        targetDataExists = true;
      } catch {
        targetDataExists = false;
      }
    }

    if (!targetDataExists) {
      return NextResponse.json(
        {
          success: false,
          error: `فشل الرفع: لم يتم العثور على ملف بيانات المشاهد للجولة (${tourId}). تأكد من حفظ الجولة أولاً.`,
        },
        { status: 404 },
      );
    }

    console.log(`🚀 [Deploy API] بدء تصدير ورفع الجولة: ${tourId}`);

    const builderScript = path.join(process.cwd(), "local_builder.mjs");
    const uploaderScript = path.join(process.cwd(), "upload_tour.mjs");

    // 2. تنفيذ مرحلة التصدير المحلي (Build)
    try {
      const { stdout: buildOut } = await execPromise(
        `node "${builderScript}" "${tourId}"`,
      );
      console.log(`📦 [Builder Output]:`, buildOut);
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

    // 3. تنفيذ مرحلة الرفع السحابي على R2 (Upload)
    try {
      const { stdout: uploadOut } = await execPromise(
        `node "${uploaderScript}" "${tourId}"`,
      );
      console.log(`☁️ [Uploader Output]:`, uploadOut);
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

    // 4. إرجاع استجابة النجاح مع رابط العرض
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
