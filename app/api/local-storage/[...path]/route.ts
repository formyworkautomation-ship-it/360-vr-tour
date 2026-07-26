import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

// دالة تحديد صيغة الملف برمجياً لضمان قراءة المتصفح للصور والبيانات بشكل سليم
const getContentType = (filePath: string) => {
  const ext = path.extname(filePath).toLowerCase();
  const types: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".json": "application/json",
  };
  return types[ext] || "application/octet-stream";
};

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> | { path: string[] } },
) {
  try {
    // التوافق الصارم مع إصدارات Next.js الحديثة في قراءة المعلمات
    const params = await Promise.resolve(context.params);

    // بناء المسار الفيزيائي للملف المطلوب داخل مجلد dist_tour المحلي
    const filePath = path.join(process.cwd(), "dist_tour", ...params.path);

    const fileBuffer = await fs.readFile(filePath);
    const contentType = getContentType(filePath);

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store", // منع الكاش لضمان رؤية أي تعديل فوري
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: "الملف غير موجود في التخزين المحلي (dist_tour)",
      },
      { status: 404 },
    );
  }
}
