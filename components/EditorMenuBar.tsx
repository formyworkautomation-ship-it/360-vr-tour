"use client";
import React, { useState, useEffect } from "react";

interface EditorMenuBarProps {
  tourTitle: string;
  isDemo: boolean;
  tourId?: string;
}

export default function EditorMenuBar({
  tourTitle,
  isDemo,
  tourId,
}: EditorMenuBarProps) {
  const [isBlurActive, setIsBlurActive] = useState(false);
  const [isGalleryActive, setIsGalleryActive] = useState(true);
  const [isUploaderActive, setIsUploaderActive] = useState(false);

  const [isDeploying, setIsDeploying] = useState(false);
  const [deployedUrl, setDeployedUrl] = useState<string | null>(null);

  const triggerEvent = (eventName: string) => {
    window.dispatchEvent(new Event(eventName));
  };

  const handleDeployToR2 = async () => {
    if (!tourId) {
      alert("⚠️ تنبيه هندسي: معرف الجولة غير متوفر لنشر المشروع.");
      return;
    }

    // التعديل الهندسي الصارم: رسالة تأكيد حية لمنع استنزاف الباقة والخطأ في اختيار المشروع
    const confirmMsg = `⚠️ تأكيد أمني لحماية باقة الإنترنت:\n\nأنت على وشك تصدير ورفع الجولة التفاعلية التالية إلى السحابة (R2):\n📌 اسم المشروع: [ ${tourTitle} ]\n📌 المعرف (UUID): ${tourId}\n\nهل هذا هو المشروع الصحيح الذي تريد رفعه الآن؟`;
    if (!window.confirm(confirmMsg)) {
      return;
    }

    if (isDeploying) return;

    setIsDeploying(true);
    setDeployedUrl(null);

    try {
      const res = await fetch("/api/deploy-tour", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourId }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        const fullLiveUrl = `${window.location.origin}${data.liveUrl}`;
        setDeployedUrl(fullLiveUrl);
      } else {
        alert(`❌ فشل النشر السحابي: ${data.error || "خطأ غير معروف"}`);
      }
    } catch (err) {
      alert("❌ حدث خطأ في الاتصال بالخادم أثناء النشر السحابي.");
    } finally {
      setIsDeploying(false);
    }
  };

  useEffect(() => {
    const handleBlur = (e: Event) => setIsBlurActive((e as CustomEvent).detail);
    const handleGallery = (e: Event) =>
      setIsGalleryActive((e as CustomEvent).detail);
    const handleUploader = (e: Event) =>
      setIsUploaderActive((e as CustomEvent).detail);

    window.addEventListener("state:blur-changed", handleBlur);
    window.addEventListener("state:gallery-changed", handleGallery);
    window.addEventListener("state:uploader-changed", handleUploader);

    return () => {
      window.removeEventListener("state:blur-changed", handleBlur);
      window.removeEventListener("state:gallery-changed", handleGallery);
      window.removeEventListener("state:uploader-changed", handleUploader);
    };
  }, []);

  return (
    <>
      <div
        className="h-[40px] bg-[#0a0a0a] border-b border-[#222] flex items-center px-5 z-[100000] font-sans text-[13px] text-[#ccc] select-none shrink-0"
        dir="rtl"
      >
        <div className="font-bold text-[#00ffcc] ml-8 border-l border-[#333] pl-5">
          {tourTitle}
        </div>

        <div className="relative h-full flex items-center px-4 cursor-pointer hover:bg-[#1a1a1a] hover:text-white group transition-colors duration-150">
          ملف
          <div className="hidden group-hover:block absolute top-[40px] right-0 bg-[#111] border border-[#333] rounded-b-md min-w-[240px] shadow-2xl">
            {!isDemo && (
              <div
                className="px-4 py-2.5 flex justify-between hover:bg-[#00ffcc] hover:text-black hover:font-bold transition-colors"
                onClick={() => triggerEvent("menu:toggle-uploader")}
              >
                <span>استيراد مشاهد 360</span>
                <span>{isUploaderActive ? "✅" : ""}</span>
              </div>
            )}
            <div
              className="px-4 py-2.5 hover:bg-[#00ffcc] hover:text-black hover:font-bold transition-colors"
              onClick={() =>
                alert("تم حفظ المشروع تلقائياً في قاعدة البيانات.")
              }
            >
              حفظ المشروع محلياً
            </div>
            <div className="h-[1px] bg-[#222] my-1"></div>

            <div
              className={`px-4 py-2.5 transition-colors flex items-center justify-between ${
                isDeploying
                  ? "text-yellow-400 bg-[#1a1a1a] cursor-wait"
                  : "text-[#00ffcc] hover:bg-[#00ffcc] hover:text-black hover:font-bold cursor-pointer"
              }`}
              onClick={() => {
                if (!isDeploying) handleDeployToR2();
              }}
            >
              <span>
                {isDeploying
                  ? "⏳ جاري الرفع على R2..."
                  : "🚀 نشر الجولة على السحابة (R2)"}
              </span>
            </div>

            <div className="h-[1px] bg-[#222] my-1"></div>
            <div
              className="px-4 py-2.5 text-[#ff4444] hover:bg-[#ff4444] hover:text-white hover:font-bold transition-colors"
              onClick={() => triggerEvent("menu:close-tour")}
            >
              العودة للوحة التحكم
            </div>
          </div>
        </div>

        <div className="relative h-full flex items-center px-4 cursor-pointer hover:bg-[#1a1a1a] hover:text-white group transition-colors duration-150">
          تعديل
          <div className="hidden group-hover:block absolute top-[40px] right-0 bg-[#111] border border-[#333] rounded-b-md min-w-[220px] shadow-2xl">
            <div
              className="px-4 py-2.5 flex justify-between hover:bg-[#00ffcc] hover:text-black hover:font-bold transition-colors"
              onClick={() => triggerEvent("menu:toggle-blur")}
            >
              <span>أداة التشويش الحر</span>
              <span>{isBlurActive ? "✅" : ""}</span>
            </div>
            <div className="h-[1px] bg-[#222] my-1"></div>
            <div
              className="px-4 py-2.5 flex items-center gap-2 hover:bg-[#00ffcc] hover:text-black hover:font-bold transition-colors"
              onClick={() => triggerEvent("menu:save-initial-view")}
            >
              <span>🎯 حفظ زاوية الرؤية الحالية كبداية</span>
            </div>
          </div>
        </div>

        <div className="relative h-full flex items-center px-4 cursor-pointer hover:bg-[#1a1a1a] hover:text-white group transition-colors duration-150">
          عرض
          <div className="hidden group-hover:block absolute top-[40px] right-0 bg-[#111] border border-[#333] rounded-b-md min-w-[220px] shadow-2xl">
            <div
              className="px-4 py-2.5 flex justify-between hover:bg-[#00ffcc] hover:text-black hover:font-bold transition-colors"
              onClick={() => triggerEvent("menu:toggle-gallery")}
            >
              <span>شريط المشاهد الجانبي</span>
              <span>{isGalleryActive ? "✅" : ""}</span>
            </div>
            <div className="px-4 py-2.5 text-gray-500 cursor-not-allowed">
              خريطة المسار (قريباً)
            </div>
          </div>
        </div>

        {!isDemo && (
          <button
            onClick={() => triggerEvent("menu:save-initial-view")}
            className="mr-auto bg-[#00ffcc]/15 border border-[#00ffcc]/40 text-[#00ffcc] hover:bg-[#00ffcc] hover:text-black font-bold px-3 py-1 rounded transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
            title="تثبيت زاوية الكاميرا الحالية لتكون أول ما يراه العميل عند دخول الغرفة"
          >
            <span>🎯</span>
            <span>حفظ زاوية البداية للمشهد</span>
          </button>
        )}
      </div>

      {deployedUrl && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[1000000] p-4 font-sans text-white"
          dir="rtl"
        >
          <div className="bg-[#111] border border-[#00ffcc]/50 rounded-xl p-6 max-w-md w-full shadow-[0_0_40px_rgba(0,255,204,0.2)] flex flex-col gap-4 text-center">
            <div className="text-4xl">🎉</div>
            <h3 className="text-lg font-bold text-[#00ffcc]">
              تم نشر الجولة على السحابة بنجاح!
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              تم تصدير ورفع الجولة وتعمل الآن بشكل مستقل ومباشر من تخزين
              Cloudflare R2 السحابي. يمكنك مشاركة الرابط التالي مع عميلك:
            </p>
            <div
              className="bg-black border border-gray-800 rounded-lg p-3 text-left font-mono text-xs text-[#00ffcc] select-all break-all"
              dir="ltr"
            >
              {deployedUrl}
            </div>
            <div className="flex gap-3 mt-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(deployedUrl);
                  alert("📋 تم نسخ رابط الجولة إلى الحافظة بنجاح!");
                }}
                className="flex-1 bg-[#00ffcc] text-black font-extrabold py-2.5 px-4 rounded-lg hover:bg-[#00e2b5] transition-colors text-xs cursor-pointer"
              >
                نسخ الرابط 📋
              </button>
              <button
                onClick={() => setDeployedUrl(null)}
                className="bg-gray-800 text-gray-300 font-bold py-2.5 px-4 rounded-lg hover:bg-gray-700 transition-colors text-xs cursor-pointer"
              >
                إغلاق ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
