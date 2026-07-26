"use client";

import { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import PanoramaUploader from "@/components/PanoramaUploader";
import EditorMenuBar from "@/components/EditorMenuBar";
import { useProjectStore } from "@/components/projectStore";
import { createClient } from "@/utils/supabase/client";

const MarzipanoViewer = dynamic(() => import("@/components/MarzipanoViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-screen bg-gray-950 text-[#00ffcc] font-mono text-lg animate-pulse">
      ⚡ جاري تهيئة بيئة العرض ثلاثية الأبعاد...
    </div>
  ),
});

export default function Home() {
  const supabase = createClient();
  const { projectData, setProjectData, setCurrentSceneId } = useProjectStore();

  const [tours, setTours] = useState<any[]>([]);
  const [selectedTour, setSelectedTour] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [newTourTitle, setNewTourTitle] = useState("");
  const [newTourDesc, setNewTourDesc] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);

  const [isTourMultiSelectMode, setIsTourMultiSelectMode] = useState(false);
  const [selectedTourIds, setSelectedTourIds] = useState<string[]>([]);
  const lastSelectedTourIdxRef = useRef<number | null>(null);

  useEffect(() => {
    const handleCloseTour = () => setSelectedTour(null);
    const handleToggleUploader = () => setIsUploaderOpen((prev) => !prev);

    window.addEventListener("menu:close-tour", handleCloseTour);
    window.addEventListener("menu:toggle-uploader", handleToggleUploader);

    return () => {
      window.removeEventListener("menu:close-tour", handleCloseTour);
      window.removeEventListener("menu:toggle-uploader", handleToggleUploader);
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("state:uploader-changed", { detail: isUploaderOpen }),
    );
  }, [isUploaderOpen]);

  useEffect(() => {
    async function loadTours() {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("tours")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setTours(data);
      }
      setIsLoading(false);
    }
    loadTours();
  }, [supabase]);

  const handleSelectTour = async (tour: any) => {
    setIsLoading(true);

    const { data: scenesData, error: scenesError } = await supabase
      .from("scenes")
      .select("*")
      .eq("tour_id", tour.id)
      .order("created_at", { ascending: true });

    if (!scenesError && scenesData) {
      const sceneIds = scenesData.map((s) => s.id);
      let hotspotsData: any[] = [];
      if (sceneIds.length > 0) {
        const { data: hsData, error: hsError } = await supabase
          .from("hotspots")
          .select("*")
          .in("scene_id", sceneIds);

        if (!hsError && hsData) {
          hotspotsData = hsData;
        }
      }

      const formattedScenes = scenesData.map((s: any) => {
        const sceneHotspots = hotspotsData
          .filter((h: any) => h.scene_id === s.id)
          .map((h: any) => ({
            targetSceneId: h.metadata?.targetSceneId || "",
            yaw: h.position?.yaw ?? 0,
            pitch: h.position?.pitch ?? 0,
            type: h.type,
            label: h.metadata?.label || "",
            opacity: h.metadata?.opacity ?? 1,
            rotation: h.metadata?.rotation ?? 0,
            width: h.metadata?.width ?? 100,
            height: h.metadata?.height ?? 100,
            borderRadius: h.metadata?.borderRadius ?? 8,
            customImageUrl: h.metadata?.customImageUrl || "",
            polygonPoints: h.metadata?.polygonPoints || null,
            infoTitle: h.metadata?.infoTitle || "",
            infoDescription: h.metadata?.infoDescription || "",
            infoImage: h.metadata?.infoImage || "",
            infoLink: h.metadata?.infoLink || "",
          }));

        return {
          sceneId: s.id,
          name: s.scene_name,
          initialYaw: s.initial_yaw != null ? parseFloat(s.initial_yaw) : 0,
          initialPitch:
            s.initial_pitch != null ? parseFloat(s.initial_pitch) : 0,
          hotspots: sceneHotspots,
        };
      });

      setProjectData({ scenes: formattedScenes });
      setSelectedTour(tour);

      if (formattedScenes.length > 0) {
        setCurrentSceneId(formattedScenes[0].sceneId);
      }
    } else {
      alert("فشل في جلب مشاهد هذه الجولة.");
    }
    setIsLoading(false);
  };

  const handleCreateTour = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTourTitle.trim()) return;

    setIsCreating(true);
    const { data, error } = await supabase
      .from("tours")
      .insert({
        title: newTourTitle,
        description: newTourDesc,
      })
      .select()
      .single();

    if (!error && data) {
      setTours([data, ...tours]);
      setNewTourTitle("");
      setNewTourDesc("");
      alert(
        "✅ تم إنشاء الجولة بنجاح! يمكنك الآن اختيارها للبدء في رفع الصور.",
      );
    } else {
      alert("حدث خطأ أثناء إنشاء الجولة.");
    }
    setIsCreating(false);
  };

  const handleBulkDeleteTours = async () => {
    if (selectedTourIds.length === 0) return;

    const confirmMessage = `تحذير أمني صارم: أنت على وشك حذف (${selectedTourIds.length}) جولات بالكامل من الجذور.\n\nسيتم تدمير:\n1. الجولات من قاعدة البيانات.\n2. كافة المشاهد التابعة لها.\n3. كافة النقاط الساخنة المرتبطة.\n4. المسح الفيزيائي النهائي لجميع مجلدات الصور من السيرفر.\n\nهذا الإجراء لا يمكن التراجع عنه. هل أنت متأكد تماماً؟`;

    if (!window.confirm(confirmMessage)) return;

    try {
      const res = await fetch("/api/delete-multiple-tours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourIds: selectedTourIds }),
      });

      const result = await res.json();

      if (result.success) {
        setTours(tours.filter((t) => !selectedTourIds.includes(t.id)));
        setIsTourMultiSelectMode(false);
        setSelectedTourIds([]);
        lastSelectedTourIdxRef.current = null;
      } else {
        alert(`فشل الحذف العميق: ${result.error}`);
      }
    } catch (err) {
      alert("حدث خطأ في الخادم أثناء دورة الإبادة.");
    }
  };

  if (isLoading && !selectedTour) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-950 text-[#00ffcc] font-mono">
        <div className="w-12 h-12 border-4 border-[#00ffcc] border-t-transparent rounded-full animate-spin mb-4"></div>
        <p>جاري جلب المشروعات الحية من قاعدة البيانات...</p>
      </div>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-gray-950 text-white font-sans">
      {!selectedTour ? (
        <div className="h-full w-full overflow-y-auto p-8 flex flex-col items-center justify-start bg-radial from-gray-900 to-black">
          <div className="w-full max-w-6xl">
            <div className="flex flex-col md:flex-row items-center justify-between border-b border-gray-800 pb-6 mb-8 gap-4">
              <div className="text-center md:text-right">
                <h1 className="text-3xl font-extrabold text-[#00ffcc] tracking-wide">
                  منصة صناعة الجولات الافتراضية
                </h1>
                <p className="text-gray-400 text-sm mt-1">
                  مرحباً بك يا مهندس أيمن - لوحة التحكم الشاملة لإدارة مشروعاتك
                </p>
              </div>
              <div className="text-xs font-mono bg-gray-800/80 px-4 py-2 rounded-lg border border-gray-700 text-[#00ffcc]">
                Status: System Connected
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="bg-gray-900/60 p-6 rounded-xl border border-gray-800 backdrop-blur-sm flex flex-col justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <span>🏗️</span> إنشاء مشروع جولة جديد
                  </h2>
                  <form onSubmit={handleCreateTour} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-400 mb-2">
                        اسم الجولة / العميل:
                      </label>
                      <input
                        type="text"
                        placeholder="مثال: شقة التجمع الخامس - عميل أ"
                        value={newTourTitle}
                        onChange={(e) => setNewTourTitle(e.target.value)}
                        className="w-full bg-black/50 border border-gray-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-[#00ffcc] transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-400 mb-2">
                        الوصف أو التفاصيل:
                      </label>
                      <textarea
                        placeholder="مثال: تصوير بانورامي Insta360 عالي الدقة..."
                        value={newTourDesc}
                        onChange={(e) => setNewTourDesc(e.target.value)}
                        className="w-full bg-black/50 border border-gray-700 rounded-lg p-3 text-sm text-white h-24 focus:outline-none focus:border-[#00ffcc] transition-colors resize-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isCreating}
                      className="w-full bg-[#00ffcc] text-black font-extrabold py-3 px-4 rounded-lg hover:bg-[#00e2b5] transition-colors text-sm disabled:bg-gray-700 disabled:text-gray-400"
                    >
                      {isCreating
                        ? "جاري الإنشاء الفني..."
                        : "إنشاء المشروع وحفظه 💾"}
                    </button>
                  </form>
                </div>
              </div>

              <div className="lg:col-span-2 bg-gray-900/60 p-6 rounded-xl border border-gray-800 backdrop-blur-sm flex flex-col">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <span>📂</span> الجولات الافتراضية المفعلة في النظام (
                    {tours.length})
                  </h2>

                  <div className="flex gap-2">
                    {isTourMultiSelectMode && selectedTourIds.length > 0 && (
                      <button
                        onClick={handleBulkDeleteTours}
                        className="bg-[#ff0044] text-white font-bold py-1.5 px-4 rounded-md text-xs hover:bg-red-600 transition-colors shadow-lg animate-pulse"
                      >
                        إبادة الجولات المحددة ({selectedTourIds.length}) 🗑️
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setIsTourMultiSelectMode(!isTourMultiSelectMode);
                        setSelectedTourIds([]);
                        lastSelectedTourIdxRef.current = null;
                      }}
                      className={`${isTourMultiSelectMode ? "bg-gray-700 text-white" : "bg-[#00ffcc]/10 text-[#00ffcc] border border-[#00ffcc]/30"} font-bold py-1.5 px-4 rounded-md text-xs transition-colors`}
                    >
                      {isTourMultiSelectMode
                        ? "إلغاء التحديد ❌"
                        : "تحديد متعدد 📑"}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[420px] overflow-y-auto pr-2 custom-scrollbar">
                  {tours.map((tour, idx) => {
                    const isSelected = selectedTourIds.includes(tour.id);

                    return (
                      <div
                        key={tour.id}
                        onClick={(e) => {
                          if (isTourMultiSelectMode) {
                            let newSelection = [...selectedTourIds];
                            if (
                              e.shiftKey &&
                              lastSelectedTourIdxRef.current !== null
                            ) {
                              const start = Math.min(
                                lastSelectedTourIdxRef.current,
                                idx,
                              );
                              const end = Math.max(
                                lastSelectedTourIdxRef.current,
                                idx,
                              );
                              const rangeIds = tours
                                .slice(start, end + 1)
                                .map((t) => t.id);

                              if (isSelected) {
                                newSelection = newSelection.filter(
                                  (id) => !rangeIds.includes(id),
                                );
                              } else {
                                newSelection = Array.from(
                                  new Set([...newSelection, ...rangeIds]),
                                );
                              }
                            } else {
                              if (isSelected) {
                                newSelection = newSelection.filter(
                                  (id) => id !== tour.id,
                                );
                              } else {
                                newSelection.push(tour.id);
                              }
                            }
                            setSelectedTourIds(newSelection);
                            lastSelectedTourIdxRef.current = idx;
                          } else {
                            handleSelectTour(tour);
                          }
                        }}
                        className={`group relative p-5 rounded-lg transition-all hover:scale-[1.02] flex flex-col justify-between border ${
                          isSelected
                            ? "bg-[#ff0044]/10 border-[#ff0044]"
                            : "bg-black/40 border-gray-800 hover:border-[#00ffcc]/60 cursor-pointer"
                        } cursor-pointer`}
                      >
                        {isTourMultiSelectMode && (
                          <div
                            className={`absolute top-4 left-4 z-10 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                              isSelected
                                ? "bg-[#ff0044] border-[#ff0044] text-white"
                                : "border-gray-500 bg-black/50"
                            }`}
                          >
                            {isSelected && (
                              <span className="text-xs font-bold">✓</span>
                            )}
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded text-[#00ffcc] bg-[#00ffcc]/10">
                              CLOUD ACTIVE
                            </span>
                            <span className="text-[10px] text-gray-500">
                              {new Date(tour.created_at).toLocaleDateString(
                                "ar-EG",
                              )}
                            </span>
                          </div>
                          <h3 className="font-bold text-base transition-colors mb-1 pr-6 text-white group-hover:text-[#00ffcc]">
                            {tour.title}
                          </h3>
                          <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                            {tour.description}
                          </p>
                        </div>
                        <div className="mt-4 pt-4 border-t border-gray-950 flex justify-between items-center text-xs">
                          <span className="text-gray-500">
                            {isTourMultiSelectMode
                              ? "انقر للتحديد، Shift للتحديد المتسلسل"
                              : "اضغط لفتح محرر المشاهد 🛠️"}
                          </span>
                          {!isTourMultiSelectMode && (
                            <span className="text-[#00ffcc] font-bold group-hover:translate-x-[-4px] transition-transform">
                              ←
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-full w-full flex flex-col">
          {/* التعديل الهندسي الصارم: تمرير معرف الجولة والاسم بضمان الحصر والربط مع التوكيد قبل النشر */}
          <EditorMenuBar
            tourTitle={selectedTour?.title || ""}
            tourId={selectedTour?.id || ""}
            isDemo={false}
          />

          <div className="relative w-full flex-1">
            {isUploaderOpen && (
              <div className="absolute top-[30px] left-1/2 transform -translate-x-1/2 z-[100005] shadow-[0_0_50px_rgba(0,255,204,0.15)] rounded-xl overflow-hidden border border-[#00ffcc]/50 bg-[#0a0a0a] w-[90%] max-w-[800px]">
                <div className="flex justify-between items-center bg-black px-5 py-3 border-b border-gray-800">
                  <span className="text-sm text-[#00ffcc] font-bold tracking-wider">
                    استيراد مشاهد 360 درجة 📥
                  </span>
                  <button
                    onClick={() => setIsUploaderOpen(false)}
                    className="text-gray-500 hover:text-[#ff0044] transition-colors cursor-pointer text-xl font-bold"
                  >
                    ✕
                  </button>
                </div>
                <div className="max-h-[80vh] overflow-y-auto p-2">
                  <PanoramaUploader
                    tourId={selectedTour.id}
                    onUploadSuccess={(newScenes) => {
                      if (projectData) {
                        setProjectData({
                          ...projectData,
                          scenes: [...projectData.scenes, ...newScenes],
                        });
                      } else {
                        setProjectData({ scenes: newScenes });
                      }
                      if (newScenes.length > 0) {
                        setCurrentSceneId(newScenes[0].sceneId);
                      }
                      alert(
                        `تم رفع ودمج ${newScenes.length} مشاهد بنجاح داخل مشروع: ${selectedTour.title}`,
                      );
                    }}
                  />
                </div>
              </div>
            )}

            <MarzipanoViewer />
          </div>
        </div>
      )}
    </main>
  );
}
