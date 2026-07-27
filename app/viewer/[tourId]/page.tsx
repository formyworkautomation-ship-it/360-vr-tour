"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useProjectStore } from "@/components/projectStore";
import { useParams } from "next/navigation";

const MarzipanoViewer = dynamic(() => import("@/components/MarzipanoViewer"), {
  ssr: false,
  loading: () => (
    <div
      className="flex items-center justify-center h-screen bg-[#141414] text-[#00ffcc] font-mono text-lg animate-pulse"
      dir="rtl"
    >
      ⚡ جاري تهيئة وتحميل المشهد التفاعلي...
    </div>
  ),
});

export default function ViewerPage() {
  const params = useParams();
  const tourId = params?.tourId as string;
  const { setProjectData, setCurrentSceneId } = useProjectStore();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // التحويل التلقائي الذكي: دعم كل مسميات المتغيرات مع معالجة وتصحيح أي نقص في الشرطات أو علامات تنصيص
  const rawR2Url =
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_IMAGE_BASE_URL ||
    "https://pub-b6034bcac1434951aa26f927765bf856.r2.dev";

  // تطبيع وتنظيف الرابط برمجياً (حذف علامات التنصيص الزائدة، تصحيح https:/ إلى https://، وإزالة الشرطات المائلة في النهاية)
  const r2PublicUrl = rawR2Url
    .replace(/["']/g, "")
    .replace(/^(https?):\/(?!\/)/, "$1://")
    .replace(/\/+$/, "");

  const cloudBaseUrl =
    process.env.NODE_ENV === "production"
      ? `${r2PublicUrl}/${tourId}`
      : `/api/local-storage/${tourId}`;

  useEffect(() => {
    if (!tourId) return;

    async function loadTourData() {
      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch(`${cloudBaseUrl}/data.json`, {
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error(
            `فشل جلب ملف إحداثيات الجولة (Status: ${res.status})`,
          );
        }

        const data = await res.json();

        if (data && data.scenes && data.scenes.length > 0) {
          setProjectData(data);
          // ضبط المشهد الافتراضي على أول غرفة في الفهرس
          const initialId = data.scenes[0].sceneId || data.scenes[0].id;
          if (initialId) {
            setCurrentSceneId(initialId);
          }
        } else {
          throw new Error("بيانات الجولة المستلمة فارغة أو غير صالحة هندسياً.");
        }
      } catch (err: any) {
        console.error("❌ خطأ أثناء تحميل الجولة الافتراضية:", err);
        setError(
          err.message || "حدث خطأ غير متوقع أثناء الاتصال بمصدر البيانات.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    loadTourData();
  }, [tourId, cloudBaseUrl, setProjectData, setCurrentSceneId]);

  if (isLoading) {
    return (
      <div
        className="flex flex-col items-center justify-center h-screen bg-[#141414] text-[#00ffcc] font-mono"
        dir="rtl"
      >
        <div className="w-12 h-12 border-4 border-[#00ffcc] border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm">
          جاري جلب المشاهد البانورامية للجولة [{tourId}]...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="flex flex-col items-center justify-center h-screen bg-[#141414] text-white font-sans p-6 text-center"
        dir="rtl"
      >
        <div className="text-[#ff0044] text-5xl mb-4">⚠️</div>
        <h2 className="text-xl font-bold text-[#ff0044] mb-2">
          تعذر تشغيل الجولة الافتراضية
        </h2>
        <p className="text-gray-300 text-xs max-w-md bg-black/60 p-4 rounded-lg border border-gray-800 font-mono mb-6 break-all leading-relaxed">
          {error}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="bg-[#00ffcc] text-black font-extrabold px-6 py-2.5 rounded-lg hover:bg-[#00e2b5] transition-colors text-xs cursor-pointer"
        >
          إعادة محاولة الاتصال 🔄
        </button>
      </div>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#141414]">
      <MarzipanoViewer cloudBaseUrl={cloudBaseUrl} />
    </main>
  );
}
