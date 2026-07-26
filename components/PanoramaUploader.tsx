"use client";

import React, { useState } from "react";
import type { Scene } from "./project";

interface PanoramaUploaderProps {
  onUploadSuccess?: (scenes: Scene[]) => void;
  tourId?: string; // إضافة معرّف الجولة هنا
}

export default function PanoramaUploader({
  onUploadSuccess,
  tourId, // أضفنا المتغير هنا لترتفع المشكلة فوراً
}: PanoramaUploaderProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState<string>("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFiles(Array.from(e.target.files));
      setStatus("idle");
      setErrorMessage("");
      setProgress({ current: 0, total: 0 });
    }
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setStatus("processing");
    setErrorMessage("");
    const successfulScenes: Scene[] = [];

    // طابور المعالجة المتتابع للحفاظ على الذاكرة
    for (let i = 0; i < files.length; i++) {
      setProgress({ current: i + 1, total: files.length });

      const formData = new FormData();
      formData.append("panorama", files[i]);
      if (tourId) {
        formData.append("tourId", tourId); // إرسال معرّف الجولة إلى السيرفر
      }

      try {
        const response = await fetch("/api/upload-panorama", {
          method: "POST",
          body: formData,
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.error || `فشل في معالجة الصورة ${files[i].name}`,
          );
        }

        // استلام كيان المشهد المتكامل من الخادم
        successfulScenes.push(data.scene);
      } catch (error: any) {
        setStatus("error");
        setErrorMessage(error.message);
        return;
      }
    }

    setStatus("success");
    if (onUploadSuccess) {
      onUploadSuccess(successfulScenes);
    }
  };

  return (
    <div className="p-6 bg-gray-900 text-white rounded-lg border border-gray-700 w-full max-w-md shadow-2xl">
      <h2 className="text-xl font-bold mb-4">استيراد المشاهد البانورامية</h2>

      <div className="mb-4">
        <input
          type="file"
          accept="image/jpeg, image/png"
          multiple
          onChange={handleFileChange}
          disabled={status === "processing"}
          className="block w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-gray-800 file:text-white hover:file:bg-gray-700 cursor-pointer"
        />
        {files.length > 0 && (
          <p className="text-sm mt-2 text-gray-300 font-monospace">
            تم تحديد {files.length} مشهد جاهز للمعالجة.
          </p>
        )}
      </div>

      <button
        onClick={handleUpload}
        disabled={files.length === 0 || status === "processing"}
        className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-gray-600 text-white font-bold py-2 px-4 rounded transition-colors"
      >
        {status === "idle" && "بدء المعالجة والتخزين"}
        {status === "processing" &&
          `جاري التقطيع: المشهد ${progress.current} من ${progress.total}...`}
        {status === "success" && "تمت المعالجة بنجاح"}
        {status === "error" && "إعادة المحاولة"}
      </button>

      {status === "error" && (
        <div className="mt-4 text-red-400 text-sm bg-red-900/20 p-2 rounded border border-red-800">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
