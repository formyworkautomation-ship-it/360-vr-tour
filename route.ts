import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const iconsDir = path.join(process.cwd(), "public", "icons");

    // إذا لم يكن المجلد موجوداً، نرسل مصفوفة فارغة بدلاً من إظهار خطأ
    if (!fs.existsSync(iconsDir)) {
      return NextResponse.json({ icons: [] });
    }

    const files = fs.readdirSync(iconsDir);
    const icons = files
      .filter((file) => /\.(png|jpg|jpeg|svg|webp)$/i.test(file))
      .map((file) => `/icons/${file}`);

    return NextResponse.json({ icons });
  } catch (error) {
    return NextResponse.json({ icons: [] }, { status: 500 });
  }
}
