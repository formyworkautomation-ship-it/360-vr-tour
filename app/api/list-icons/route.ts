import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

export async function GET() {
  try {
    const iconsDir = path.join(process.cwd(), "public", "icons");

    // محاولة قراءة ملفات المجلد بشكل فيزيائي آمن
    try {
      const files = await fs.readdir(iconsDir);
      const icons = files
        .filter((file) => /\.(png|jpg|jpeg|svg|webp)$/i.test(file))
        .map((file) => `/icons/${file}`);

      return NextResponse.json({ icons });
    } catch (err: any) {
      // التعامل الهندسي الصارم: إذا كان المجلد غير موجود (ENOENT) نرجع مصفوفة فارغة بدون تدمير السيرفر
      if (err.code === "ENOENT") {
        return NextResponse.json({ icons: [] });
      }
      throw err;
    }
  } catch (error) {
    console.error("خطأ في قراءة مجلد الأيقونات:", error);
    return NextResponse.json({ icons: [] }, { status: 500 });
  }
}
