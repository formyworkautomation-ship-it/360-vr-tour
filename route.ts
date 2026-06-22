import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ icons: [] });
  }

  try {
    const iconsDir = path.join(process.cwd(), "public", "icons");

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
