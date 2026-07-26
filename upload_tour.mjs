import fs from "fs/promises";
import path from "path";
import dotenv from "dotenv";
import {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

// قراءة ملف البيئة المحلي
dotenv.config({ path: ".env.local" });

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const BUCKET_NAME = process.env.R2_BUCKET_NAME || "tours-storage";

if (!ACCOUNT_ID || !ACCESS_KEY_ID || !SECRET_ACCESS_KEY) {
  console.error(
    "❌ خطأ هندسي: مفاتيح Cloudflare R2 غير متوفرة في ملف .env.local",
  );
  process.exit(1);
}

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: ACCESS_KEY_ID,
    secretAccessKey: SECRET_ACCESS_KEY,
  },
});

const tourId = process.argv[2];
if (!tourId) {
  console.error(
    "❌ خطأ هندسي: يجب تحديد معرف الجولة المطلوب رفعها. مثال:\nnode upload_tour.mjs e4b165c9-63d3-47ca-8081-a2f6cd7a3172",
  );
  process.exit(1);
}

const distDir = path.join(process.cwd(), "dist_tour", tourId);

// دالة تحديد نوع الملف برمجياً
function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".json": "application/json",
    ".svg": "image/svg+xml",
  };
  return types[ext] || "application/octet-stream";
}

// دالة جلب قائمة الملفات الموجودة مسبقاً على السحابة لتوفير الباقة
async function getExistingRemoteKeys() {
  const existingKeys = new Set();
  let isTruncated = true;
  let continuationToken = undefined;
  const prefix = `${tourId}/`;

  try {
    while (isTruncated) {
      const command = new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      });

      const response = await s3.send(command);
      if (response.Contents) {
        for (const obj of response.Contents) {
          existingKeys.add(obj.Key);
        }
      }

      isTruncated = response.IsTruncated;
      continuationToken = response.NextContinuationToken;
    }
  } catch (err) {
    console.warn(
      "⚠️ تنبيه: تعذر استعلام الملفات القديمة على السحابة، سيتم الرفع العادي.",
    );
  }

  return existingKeys;
}

async function uploadFilesRecursively(currentDir, baseDir, existingKeys) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);

    if (entry.isDirectory()) {
      await uploadFilesRecursively(fullPath, baseDir, existingKeys);
    } else {
      const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, "/");
      const r2Key = `${tourId}/${relativePath}`;

      // التعديل الهندسي الذكي: إذا كان الملف موجوداً مسبقاً على السحابة وليس هو ملف البيانات الأساسي، يتم تخطيه لتوفير الباقة
      const isDataJson = relativePath === "data.json";
      if (existingKeys.has(r2Key) && !isDataJson) {
        console.log(`⏩ تخطي (موجود مسبقاً على السحابة): ${r2Key}`);
        continue;
      }

      const fileBuffer = await fs.readFile(fullPath);
      const contentType = getContentType(fullPath);

      console.log(`📤 ⏳ جاري رفع التحديث: ${r2Key} ...`);

      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: r2Key,
        Body: fileBuffer,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000",
      });

      await s3.send(command);
    }
  }
}

async function startUpload() {
  try {
    await fs.access(distDir);
    console.log(
      `🌐 بدء فحص ورفع الجولة [ ${tourId} ] بذكاء إلى باكت Cloudflare R2...`,
    );

    // جلب الملفات المرفوعة مسبقاً لتوفير النطاق الترددي
    console.log("🔍 جاري التحقق من الملفات الموجودة مسبقاً على السحابة...");
    const existingKeys = await getExistingRemoteKeys();
    console.log(`📌 تم رصد ${existingKeys.size} ملف موجود مسبقاً على السحابة.`);

    await uploadFilesRecursively(distDir, distDir, existingKeys);

    console.log(
      `✅ نجاح هندسي: تمت مزامنة الجولة ورفع التحديثات ومتاحة الآن على السحابة بأعلى توفير للباقة.`,
    );
  } catch (error) {
    if (error.code === "ENOENT") {
      console.error(
        `❌ المجلد dist_tour/${tourId} غير موجود. قم بتشغيل local_builder.mjs أولاً.`,
      );
    } else {
      console.error("❌ حدث خطأ أثناء الرفع السحابي:", error.message);
    }
    process.exit(1);
  }
}

startUpload();
