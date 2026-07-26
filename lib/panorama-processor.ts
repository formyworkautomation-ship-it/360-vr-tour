import sharp from "sharp";
import fs from "fs/promises";
import path from "path";

export interface PanoramaMetadata {
  width: number;
  height: number;
  format: string;
  processedAt: string;
}

export async function processPanorama(
  inputPath: string,
  outputDir: string,
): Promise<boolean> {
  await fs.mkdir(outputDir, { recursive: true });

  const outputPath = path.join(outputDir, "pano.webp");
  const thumbPath = path.join(outputDir, "thumb.webp");
  const metaPath = path.join(outputDir, "metadata.json");

  // 1. قراءة الأبعاد الخام الأصلية للصورة القادمة من الكاميرا مباشرة
  const imageInput = sharp(inputPath, { limitInputPixels: false });
  const metadata = await imageInput.metadata();

  // الاعتماد الصارم على الأبعاد الفعلية (الافتراضي 3840x1920 في حال تعذر القراءة) ومنع أي تمديد اصطناعي
  const nativeWidth = metadata.width || 3840;
  const nativeHeight = metadata.height || 1920;

  // 2. تصدير الصورة الأساسية بنفس الأبعاد الأصلية بصيغة WebP لأعلى جودة وأقل مساحة
  await sharp(inputPath, { limitInputPixels: false })
    .resize(nativeWidth, nativeHeight, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    })
    .webp({
      quality: 95,
      effort: 6, // أقصى جهد للمعالج لضغط المساحة بدون فقدان الجودة
      smartSubsample: true, // الحفاظ على دقة الألوان والحواف
    })
    .toFile(outputPath);

  // 3. توليد النسخة المصغرة الخفيفة جداً للشريط الجانبي
  await sharp(inputPath, { limitInputPixels: false })
    .resize(400, 200, { fit: "fill" })
    .webp({
      quality: 80,
      effort: 4,
    })
    .toFile(thumbPath);

  // 4. توثيق الأبعاد الحقيقية في ملف مستقل ليعتمد عليه محرك العرض لاحقاً
  const panoMeta: PanoramaMetadata = {
    width: nativeWidth,
    height: nativeHeight,
    format: "webp",
    processedAt: new Date().toISOString(),
  };

  await fs.writeFile(metaPath, JSON.stringify(panoMeta, null, 2), "utf-8");

  try {
    await fs.unlink(inputPath);
  } catch (e) {
    console.warn("لم يتم العثور على الملف المؤقت لحذفه.");
  }

  return true;
}
