import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

export async function POST(request: Request) {
  // حماية أمنية لمنع الرفع من خارج بيئة التطوير المحلية
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, error: "غير مصرح بالرفع" },
      { status: 401 },
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("image") as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "لم يتم استلام أي ملف" },
        { status: 400 },
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // بناء مسار الحفظ وتأكيد وجود المجلد
    const uploadDir = path.join(process.cwd(), "public", "uploads", "hotspots");
    await fs.mkdir(uploadDir, { recursive: true });

    // تنظيف اسم الملف لتفادي أخطاء الروابط
    const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const uniqueFilename = `info_${Date.now()}_${safeName}`;
    const filePath = path.join(uploadDir, uniqueFilename);

    // كتابة الملف على القرص الصلب
    await fs.writeFile(filePath, buffer);

    // إعادة المسار النسبي لاستخدامه في محرك العرض
    return NextResponse.json({
      success: true,
      url: `/uploads/hotspots/${uniqueFilename}`,
    });
  } catch (error: any) {
    console.error("خطأ أثناء رفع الصورة:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
