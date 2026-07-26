import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";
import fs from "fs";

// بيانات الاتصال بحسابك في Cloudflare R2
const ACCOUNT_ID = "3390bdfa0340d2986a72c0904a31245c";
const ACCESS_KEY_ID = "bae85d1ce8aef945d9cb3b353035a9fa";
const SECRET_ACCESS_KEY =
  "d7b746a2a5fc2225d96c1d25c07ba2ed47c2ffb8a7c53822a7d2fedf1101ea52";
const BUCKET_NAME = "tours-storage";

const S3 = new S3Client({
  region: "auto",
  endpoint: `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`,
  forcePathStyle: true,
  credentials: {
    accessKeyId: ACCESS_KEY_ID,
    secretAccessKey: SECRET_ACCESS_KEY,
  },
});

async function exportR2Structure() {
  let isTruncated = true;
  let continuationToken = undefined;
  const allObjects = [];

  while (isTruncated) {
    const command = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      ContinuationToken: continuationToken,
    });

    const response = await S3.send(command);
    if (response.Contents) {
      allObjects.push(...response.Contents);
    }

    isTruncated = response.IsTruncated;
    continuationToken = response.NextContinuationToken;
  }

  fs.writeFileSync("r2_structure.json", JSON.stringify(allObjects, null, 2));
  console.log(
    `✅ تم استخراج بيانات ${allObjects.length} ملف وحفظها في r2_structure.json بنجاح.`,
  );
}

exportR2Structure().catch(console.error);
