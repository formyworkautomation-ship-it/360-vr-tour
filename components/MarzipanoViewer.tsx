"use client";

import { useEffect, useRef, useState } from "react";
import Marzipano from "marzipano";
import type {
  ProjectData,
  Scene,
  Hotspot,
  EditingHotspot,
  HotspotType,
} from "./project";
import { getHotspotStyle, calculateScale } from "./hotspot";
import HotspotControls from "./HotspotControls";
import { useProjectStore } from "./projectStore";
import { useMarzipano } from "./useMarzipano";

export default function MarzipanoViewer() {
  const viewerRef = useRef<HTMLDivElement>(null);

  // حالة نافذة التعديل والتحكم المتقدمة
  const [editingHotspot, setEditingHotspot] = useState<EditingHotspot | null>(
    null,
  );
  const [availableIcons, setAvailableIcons] = useState<string[]>([]);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [tempSceneName, setTempSceneName] = useState<string>("");
  const [isGalleryOpen, setIsGalleryOpen] = useState(true);
  const [isLanding, setIsLanding] = useState(true);
  const [menuPos, setMenuPos] = useState({ x: 50, y: 50 });
  const {
    projectData,
    currentSceneId,
    setProjectData,
    setCurrentSceneId,
    updateSceneName,
    addHotspot,
    deleteHotspot,
    deleteScene,
    updateHotspot,
  } = useProjectStore();
  const lastUsedConfigRef = useRef({
    type: "ground-radar",
    customImageUrl: "",
    opacity: 1,
    rotation: 0,
    width: 100,
    height: 100,
    borderRadius: 8,
  });
  const hasLandedRef = useRef(false);

  // السماح بتعديل أماكن الأسهم فقط في بيئة التطوير (أثناء تشغيل npm run dev)
  const isEditMode = process.env.NODE_ENV === "development";

  // --- جلب البيانات بنمط نظيف (Native Fetch) لتجنب أخطاء الشبكة ---
  useEffect(() => {
    if (projectData) return; // تم جلب البيانات مسبقاً، لا داعي لإعادة الطلب

    fetch("/data/final_project_data.json")
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch project data: ${res.status} ${res.statusText}`);
        }
        return res.json();
      })
      .then((data) => {
        setProjectData(data);
        if (data.scenes.length > 0 && !currentSceneId) {
          setCurrentSceneId(data.scenes[0].sceneId);
        }
      })
      .catch((err) => console.error("Error fetching project data:", err));
  }, [projectData, currentSceneId, setProjectData, setCurrentSceneId]);

  // جلب الأيقونات المتوفرة آلياً لعرضها في لوحة التحكم
  useEffect(() => {
    if (isEditMode) {
      fetch("/api/list-icons")
        .then((res) => {
          if (!res.ok) {
            console.warn("مسار الأيقونات قيد التجهيز من قبل Turbopack...");
            return { icons: [] };
          }
          return res.json();
        })
        .then((data) => {
          if (data.icons) setAvailableIcons(data.icons);
        })
        .catch((err) => console.error("Error fetching icons:", err));
    }
  }, [isEditMode]);

  // --- استرجاع آخر إعدادات وموقع للقائمة من الذاكرة المحلية (الدخول الجديد) ---
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedConfig = localStorage.getItem("360_last_hotspot_config");
      if (savedConfig) {
        try {
          lastUsedConfigRef.current = JSON.parse(savedConfig);
        } catch (e) {
          console.warn("Failed to parse saved hotspot config from localStorage:", e);
        }
      }
      const savedMenuPos = localStorage.getItem("360_last_menu_pos");
      if (savedMenuPos) {
        try {
          setMenuPos(JSON.parse(savedMenuPos));
        } catch (e) {
          console.warn("Failed to parse saved menu position from localStorage:", e);
        }
      }
    }
  }, []);

  const { viewerInstanceRef, scenesRef, hotspotElementsRef } = useMarzipano({
    viewerRef,
    projectData,
    isEditMode,
    currentSceneId,
    setCurrentSceneId,
    setEditingHotspot,
    setIsLanding,
    hasLandedRef,
  });

  // --- منطق حذف المشهد بالكامل ---
  const handleDeleteScene = async (sceneId: string) => {
    if (
      !window.confirm(
        `هل أنت متأكد من رغبتك في حذف المشهد [${sceneId}] نهائياً؟ هذا الإجراء سيحذف كل النقاط المؤدية إليه أيضاً.`,
      )
    ) {
      return;
    }

    try {
      const res = await fetch("/api/delete-scene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sceneId }),
      });

      const result = await res.json();

      if (result.success) {
        console.log(`✅ تم حذف المشهد [${sceneId}] بنجاح من الخادم.`);
        deleteScene(sceneId);
      } else {
        alert(`فشل حذف المشهد: ${result.error}`);
      }
    } catch (err) {
      alert("حدث خطأ أثناء محاولة الاتصال بالخادم.");
    }
  };
  // --- منطق حذف النقطة التفاعلية ---
  const handleDeleteHotspot = async () => {
    if (!editingHotspot) return;

    // إخفاء العنصر بصرياً فقط لتجنب تعارض الـ DOM مع محرك Marzipano عند تدمير المشهد
    const wrapper = editingHotspot.domElement.parentElement;
    if (wrapper) {
      wrapper.style.display = "none";
    }

    try {
      const res = await fetch("/api/delete-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: editingHotspot.sourceSceneId,
          targetSceneId: editingHotspot.targetSceneId,
          yaw: editingHotspot.yaw,
          pitch: editingHotspot.pitch,
        }),
      });

      if (res.ok) {
        deleteHotspot(
          editingHotspot.sourceSceneId,
          editingHotspot.targetSceneId,
          editingHotspot.yaw,
          editingHotspot.pitch,
        );
      } else {
        const result = await res.json().catch(() => ({ error: 'Unknown error' }));
        console.error(`Failed to delete hotspot (${res.status}):`, result.error);
      }
    } catch (e) {
      console.error("❌ حدث خطأ أثناء الحذف:", e);
    }

    setEditingHotspot(null);
  };

  // دالة حفظ التغييرات من لوحة التحكم
  const handleSaveEdit = async () => {
    if (!editingHotspot) return;

    // تحديث الشكل فوراً في المشهد
    editingHotspot.domElement.title = editingHotspot.label || "";
    const tooltip = editingHotspot.domElement.querySelector(".hs-tooltip");
    if (tooltip) {
      if (editingHotspot.label) {
        tooltip.style.display = "block";
        const textSpan = tooltip.querySelector(".hs-tooltip-text");
        if (textSpan) textSpan.textContent = editingHotspot.label;
      } else {
        tooltip.style.display = "none";
      }
    }
    const iconContainer =
      editingHotspot.domElement.querySelector(".hs-icon-container");
    if (iconContainer) {
      iconContainer.innerHTML = getHotspotStyle(
        editingHotspot.type,
        editingHotspot.customImageUrl,
        editingHotspot.opacity,
        editingHotspot.rotation,
        editingHotspot.width,
        editingHotspot.height,
      );
    }

    // تحديث الوجهة في الذاكرة فوراً لتجنب الحاجة لعمل ريفريش
    if (editingHotspot.newTargetSceneId) {
      editingHotspot.originalHotspotRef.targetSceneId =
        editingHotspot.newTargetSceneId;
    }

    // حفظ الإعدادات كافتراضية للمرات القادمة
    lastUsedConfigRef.current = {
      type: editingHotspot.type,
      customImageUrl: editingHotspot.customImageUrl || "",
      opacity: editingHotspot.opacity,
      rotation: editingHotspot.rotation || 0,
      width: editingHotspot.width || 100,
      height: editingHotspot.height || 100,
      borderRadius: editingHotspot.borderRadius || 8,
    };
    localStorage.setItem(
      "360_last_hotspot_config",
      JSON.stringify(lastUsedConfigRef.current),
    );

    try {
      const res = await fetch("/api/update-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: editingHotspot.sourceSceneId,
          targetSceneId: editingHotspot.targetSceneId,
          yaw: editingHotspot.yaw,
          pitch: editingHotspot.pitch,
          newTargetSceneId: editingHotspot.newTargetSceneId,
          type: editingHotspot.type,
          customImageUrl: editingHotspot.customImageUrl,
          opacity: editingHotspot.opacity,
          label: editingHotspot.label,
          rotation: editingHotspot.rotation,
          width: editingHotspot.width,
          height: editingHotspot.height,
          borderRadius: editingHotspot.borderRadius,
        }),
      });
      if (res.ok) {
        updateHotspot(
          editingHotspot.sourceSceneId,
          editingHotspot.targetSceneId,
          editingHotspot.yaw,
          editingHotspot.pitch,
          {
            targetSceneId:
              editingHotspot.newTargetSceneId || editingHotspot.targetSceneId,
            type: editingHotspot.type,
            customImageUrl: editingHotspot.customImageUrl,
            opacity: editingHotspot.opacity,
            label: editingHotspot.label,
            rotation: editingHotspot.rotation,
            width: editingHotspot.width,
            height: editingHotspot.height,
            borderRadius: editingHotspot.borderRadius,
          },
        );
      } else {
        const result = await res.json().catch(() => ({ error: 'Unknown error' }));
        console.error(`Failed to update hotspot (${res.status}):`, result.error);
      }
    } catch (e) {
      console.error("❌ حدث خطأ أثناء الحفظ:", e);
    }
    setEditingHotspot(null);
  };

  // --- منطق حفظ الاسم العام للمشهد ---
  const handleSaveSceneName = async (sceneId: string) => {
    if (!tempSceneName.trim()) {
      setEditingSceneId(null);
      return;
    }
    try {
      const res = await fetch("/api/update-scene-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sceneId, newName: tempSceneName }),
      });
      if (res.ok) {
        updateSceneName(sceneId, tempSceneName);
      } else {
        const result = await res.json().catch(() => ({ error: 'Unknown error' }));
        console.error(`Failed to update scene name (${res.status}):`, result.error);
      }
    } catch (e) {
      console.error("❌ فشل حفظ اسم المشهد:", e);
    }
    setEditingSceneId(null);
  };

  // --- دالة لإضافة منطقة تشويش مستقلة تماماً في منتصف الشاشة الحالية ---
  const handleAddIndependentBlur = async () => {
    const viewer = viewerInstanceRef.current;
    if (!viewer || !currentSceneId) return;
    const view = viewer.view();
    if (!view) return;
    const yaw = view.yaw();
    const pitch = view.pitch();
    try {
      const res = await fetch("/api/add-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: currentSceneId,
          targetSceneId: "blur_layer_" + Date.now(), // معرف وهمي لتمييزه كطبقة
          yaw: yaw,
          pitch: pitch,
          type: "3d-blur",
          opacity: 1,
          rotation: 0,
          width: 150,
          height: 150,
          borderRadius: 8,
          label: "",
        }),
      });
      if (res.ok) {
        addHotspot(currentSceneId, {
          targetSceneId: "blur_layer_" + Date.now(),
          yaw,
          pitch,
          type: "3d-blur",
          opacity: 1,
          rotation: 0,
          width: 150,
          height: 150,
          borderRadius: 8,
          label: "",
        });
      } else {
        const result = await res.json().catch(() => ({ error: 'Unknown error' }));
        console.error(`Failed to add blur zone (${res.status}):`, result.error);
      }
    } catch (err) {
      console.error("❌ فشل إنشاء منطقة التشويش:", err);
    }
  };

  // --- منطق منصة البناء: استقبال الصورة المسحوبة وتحويلها لنقطة ساخنة ---
  const handleDropOnViewer = async (e: React.DragEvent) => {
    e.preventDefault();
    const targetId = e.dataTransfer.getData("targetSceneId");
    if (!targetId || targetId === currentSceneId) return;

    const viewer = viewerInstanceRef.current;
    if (!viewer || !viewerRef.current) return;

    const rect = viewerRef.current.getBoundingClientRect();
    const view = viewer.view();
    // قراءة إحداثيات الماوس الهندسية في مكان الإفلات
    const coords = view.screenToCoordinates({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });

    if (coords) {
      console.log(`🎯 تم إسقاط مشهد [${targetId}] لإنشاء نقطة انتقال!`);

      try {
        const res = await fetch("/api/add-hotspot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceSceneId: currentSceneId,
            targetSceneId: targetId,
            yaw: coords.yaw,
            pitch: coords.pitch,
            type: lastUsedConfigRef.current.type,
            opacity: lastUsedConfigRef.current.opacity,
            rotation: lastUsedConfigRef.current.rotation,
            width: lastUsedConfigRef.current.width,
            height: lastUsedConfigRef.current.height,
            borderRadius: lastUsedConfigRef.current.borderRadius || 8,
            customImageUrl: lastUsedConfigRef.current.customImageUrl,
            label: `إلى ${targetId.split("_").pop()}`,
          }),
        });

        if (res.ok) {
          // تحديث الواجهة فوراً لإظهار النقطة الجديدة
          addHotspot(currentSceneId, {
            targetSceneId: targetId,
            yaw: coords.yaw,
            pitch: coords.pitch,
            type: lastUsedConfigRef.current.type as HotspotType,
            opacity: lastUsedConfigRef.current.opacity,
            rotation: lastUsedConfigRef.current.rotation,
            width: lastUsedConfigRef.current.width,
            height: lastUsedConfigRef.current.height,
            borderRadius: lastUsedConfigRef.current.borderRadius || 8,
            customImageUrl: lastUsedConfigRef.current.customImageUrl,
            label: `إلى ${targetId.split("_").pop()}`,
          });
        } else {
          const result = await res.json().catch(() => ({ error: 'Unknown error' }));
          console.error(`Failed to add hotspot (${res.status}):`, result.error);
        }
      } catch (err) {
        console.error("❌ فشل حفظ النقطة الجديدة:", err);
      }
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        backgroundColor: "#141414",
      }}
      onDragEnter={(e) => {
        e.preventDefault();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={handleDropOnViewer}
    >
      <style>{`
        @keyframes pulse-animation {
          0% { transform: scale(0.8); opacity: 0.8; }
          100% { transform: scale(1.6); opacity: 0; }
        }

        /* --- تنسيقات الأشكال الإضافية --- */
        
        /* 1. الرادار الأرضي (يبدو مسطحاً على الأرض) */
        .hs-ground-radar {
          position: relative; width: 80px; height: 80px;
          transform: rotateX(70deg); /* هذه الخاصية تجعل العنصر نائماً على الأرض */
        }
        .hs-ground-radar .ring {
          position: absolute; top: 0; left: 0; width: 100%; height: 100%;
          border: 3px solid rgba(255, 255, 255, 0.9); border-radius: 50%;
          animation: radar-pulse 2s infinite ease-out;
          box-shadow: 0 0 10px rgba(255,255,255,0.7) inset, 0 0 10px rgba(255,255,255,0.7);
        }
        .hs-ground-radar .ring:nth-child(2) { animation-delay: 1s; }
        .hs-ground-radar .core {
          position: absolute; top: 50%; left: 50%;
          width: 18px; height: 18px; background: #ffffff; border-radius: 50%;
          transform: translate(-50%, -50%);
          box-shadow: 0 0 25px rgba(255, 255, 255, 1);
        }
        @keyframes radar-pulse {
          0% { transform: scale(0.1); opacity: 1; border-width: 4px; }
          100% { transform: scale(1.6); opacity: 0; border-width: 1px; }
        }

        /* 2. الكرة الزجاجية المضيئة */
        .hs-orb { position: relative; width: 30px; height: 30px; }
        .hs-orb .orb-ring {
          position: absolute; top: -8px; left: -8px; right: -8px; bottom: -8px;
          border: 2px solid rgba(255,255,255,0.8); border-radius: 50%;
          animation: pulse-animation 1.5s infinite;
        }
        .hs-orb .orb-core {
          width: 100%; height: 100%; border-radius: 50%;
          background: radial-gradient(circle at 30% 30%, #ffffff, #0078ff);
          box-shadow: 0 4px 10px rgba(0,0,0,0.5);
        }

        /* 3. دبوس الخريطة (Map Pin) */
        .hs-map-pin { position: relative; width: 30px; height: 45px; display: flex; justify-content: center; }
        .hs-map-pin .pin {
          width: 30px; height: 30px; background: #e74c3c; border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg); border: 2px solid white; z-index: 2;
          box-shadow: inset 0 0 5px rgba(0,0,0,0.3), 2px 2px 4px rgba(0,0,0,0.4);
        }
        .hs-map-pin .pin::after {
          content: ''; position: absolute; width: 12px; height: 12px; background: white;
          border-radius: 50%; top: 50%; left: 50%; transform: translate(-50%, -50%);
        }
        .hs-map-pin .pulse {
          position: absolute; bottom: 0; width: 14px; height: 6px; background: rgba(0,0,0,0.5);
          border-radius: 50%; animation: shadow-pulse 1.5s infinite; z-index: 1;
        }
        @keyframes shadow-pulse {
          0%, 100% { transform: scale(1); opacity: 0.8; }
          50% { transform: scale(1.5); opacity: 0.2; }
        }

        /* 4. السهم الثلاثي الأبعاد المتحرك (معدل ليتوافق مع Marzipano) */
        .hs-3d-arrow {
          width: 60px;
          height: 60px;
          position: relative;
        }
        .hs-3d-arrow .arrow-body {
          position: absolute;
          width: 100%;
          height: 100%;
          animation: arrow-move 2s infinite ease-in-out;
        }
        .hs-3d-arrow .arrow-body::before {
          content: '';
          position: absolute;
          width: 40%;
          height: 40%;
          border-style: solid;
          border-color: #00ffcc;
          border-width: 6px 0 0 6px;
          transform: translate(-50%, -50%) rotate(45deg);
          top: 50%;
          left: 50%;
          box-shadow: -2px -2px 12px rgba(0, 255, 204, 0.8);
        }
        @keyframes arrow-move {
          0%, 100% { transform: translateY(10px) scale(0.9); opacity: 0.6; }
          50% { transform: translateY(-10px) scale(1.1); opacity: 1; }
        }

        /* --- تنسيقات النقطة التفاعلية والنص التوضيحي --- */
        .hotspot-visual {
          position: absolute;
          display: flex;
          justify-content: center;
          align-items: center;
          transform: translate(-50%, -50%) scale(var(--depth-scale, 1));
          transition: transform 0.2s ease-in-out;
        }
        .hotspot-visual:hover {
          transform: translate(-50%, -50%) scale(calc(var(--depth-scale, 1) * 1.15));
          z-index: 9999;
        }
        .hs-tooltip {
          position: absolute;
          bottom: 100%;
          left: 50%;
          transform: translateX(-50%) translateY(5px);
          margin-bottom: 15px;
          background: rgba(0, 0, 0, 0.85);
          color: white;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 14px;
          font-weight: bold;
          white-space: nowrap;
          pointer-events: none;
          opacity: 0;
          visibility: hidden;
          transition: all 0.2s ease-in-out;
          box-shadow: 0 4px 10px rgba(0,0,0,0.4);
        }
        .hs-tooltip-arrow {
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          border-width: 6px;
          border-style: solid;
          border-color: rgba(0,0,0,0.85) transparent transparent transparent;
        }
        .hotspot-visual:hover .hs-tooltip {
          opacity: 1 !important;
          visibility: visible !important;
          transform: translateX(-50%) translateY(0) !important;
        }

        /* تنسيق شعار الأرضية 3D */
        .nadir-logo {
          width: 350px;
          height: 350px;
          pointer-events: none; /* لمنع إعاقة السحب بالماوس في الأرضية */
          opacity: 0.9;
          /* هذا السطر ضروري لإجبار المتصفح على التعامل مع الشعار كجسم ثلاثي الأبعاد */
          transform-style: preserve-3d;
        }
      `}</style>

      {!projectData && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            color: "#00ffcc",
            fontSize: "20px",
            zIndex: 10,
          }}
        >
          جاري جلب البيانات الحية...
        </div>
      )}

      {/* زر إضافة التشويش المستقل */}
      {isEditMode && projectData && (
        <button
          onClick={handleAddIndependentBlur}
          style={{
            position: "absolute",
            top: "20px",
            left: "20px",
            zIndex: 1001,
            background: "rgba(255, 50, 50, 0.8)",
            color: "white",
            border: "1px solid #ff4444",
            borderRadius: "8px",
            padding: "10px 16px",
            cursor: "pointer",
            backdropFilter: "blur(4px)",
            fontWeight: "bold",
            fontSize: "14px",
            boxShadow: "0 4px 10px rgba(0,0,0,0.5)",
          }}
        >
          + إضافة منطقة تشويش هنا
        </button>
      )}

      {/* --- شريط الصور المصغرة (متاح للجميع مع إمكانية الطي) --- */}
      {projectData && (
        <>
          {/* زر الإظهار والإخفاء */}
          <button
            onClick={() => setIsGalleryOpen(!isGalleryOpen)}
            style={{
              position: "absolute",
              bottom: "20px",
              right: isGalleryOpen ? "150px" : "20px",
              zIndex: 1001,
              background: "rgba(0,0,0,0.7)",
              color: "#00ffcc",
              border: "1px solid #00ffcc",
              borderRadius: "8px",
              padding: "10px 16px",
              cursor: "pointer",
              backdropFilter: "blur(4px)",
              transition: "right 0.3s ease, background 0.2s",
              fontWeight: "bold",
              fontSize: "14px",
              boxShadow: "0 4px 10px rgba(0,0,0,0.5)",
            }}
            onMouseOver={(e) =>
              (e.currentTarget.style.background = "rgba(0, 255, 204, 0.2)")
            }
            onMouseOut={(e) =>
              (e.currentTarget.style.background = "rgba(0,0,0,0.7)")
            }
          >
            {isGalleryOpen ? "إخفاء المشاهد ⏭" : "⏮ عرض المشاهد"}
          </button>

          <div
            className="custom-scrollbar"
            style={{
              position: "absolute",
              top: 0,
              right: isGalleryOpen ? 0 : "-150px",
              bottom: 0,
              width: "130px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              background: "rgba(10,10,10,0.85)",
              padding: "16px 12px",
              overflowY: "auto",
              overflowX: "hidden",
              zIndex: 1000,
              borderLeft: "1px solid #333",
              backdropFilter: "blur(10px)",
              transition: "right 0.3s ease",
            }}
          >
            <style>{`.custom-scrollbar::-webkit-scrollbar { width: 6px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: #555; border-radius: 4px; }`}</style>
            {projectData.scenes.map((s: Scene) => {
              const isActive = s.sceneId === currentSceneId;
              return (
                <div
                  key={s.sceneId}
                  draggable={isEditMode && !isActive}
                  onDragStart={(e) => {
                    if (!isEditMode) return;
                    e.dataTransfer.setData("targetSceneId", s.sceneId);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => {
                    if (!isActive && scenesRef.current[s.sceneId]) {
                      scenesRef.current[s.sceneId].scene.switchTo({
                        transitionDuration: 800,
                      });
                      setCurrentSceneId(s.sceneId);
                    }
                  }}
                  style={{
                    width: "100%",
                    height: "80px",
                    borderRadius: "8px",
                    overflow: "hidden",
                    border: isActive
                      ? "2px solid #00ffcc"
                      : "2px solid transparent",
                    boxShadow: isActive
                      ? "0 0 12px rgba(0, 255, 204, 0.5)"
                      : "none",
                    cursor: isActive
                      ? "default"
                      : isEditMode
                        ? "grab"
                        : "pointer",
                    opacity: 1,
                    position: "relative",
                    flexShrink: 0,
                    transition: "all 0.3s ease",
                  }}
                  onMouseOver={(e) => {
                    if (!isActive)
                      e.currentTarget.style.transform = "scale(1.05)";
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = "scale(1)";
                  }}
                >
                  <img
                    src={`/images/${s.sceneId}.jpg`}
                    alt="Preview"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      filter: isActive ? "brightness(1.1)" : "brightness(0.8)",
                    }}
                  />

                  {isActive && (
                    <div
                      style={{
                        position: "absolute",
                        top: "4px",
                        right: "4px",
                        background: "#00ffcc",
                        color: "#000",
                        fontSize: "10px",
                        fontWeight: "bold",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.5)",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <div
                        style={{
                          width: "6px",
                          height: "6px",
                          background: "#000",
                          borderRadius: "50%",
                          animation: "pulse-animation 1s infinite",
                        }}
                      ></div>
                      موقعك
                    </div>
                  )}

                  <div
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: isActive
                        ? "linear-gradient(transparent, rgba(0, 255, 204, 0.3), rgba(0,0,0,0.9))"
                        : "linear-gradient(transparent, rgba(0,0,0,0.9))",
                      color: isActive ? "#00ffcc" : "white",
                      fontSize: "11px",
                      textAlign: "center",
                      padding: "15px 2px 4px 2px",
                      fontWeight: "bold",
                    }}
                  >
                    {editingSceneId === s.sceneId ? (
                      <input
                        autoFocus
                        type="text"
                        value={tempSceneName}
                        onChange={(e) => setTempSceneName(e.target.value)}
                        onBlur={() => handleSaveSceneName(s.sceneId)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveSceneName(s.sceneId);
                        }}
                        style={{
                          width: "90%",
                          background: "rgba(0,0,0,0.7)",
                          color: "#00ffcc",
                          border: "1px solid #00ffcc",
                          borderRadius: "4px",
                          textAlign: "center",
                          outline: "none",
                          fontSize: "11px",
                          padding: "2px",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                        }}
                      >
                        {isEditMode && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteScene(s.sceneId);
                            }}
                            style={{
                              cursor: "pointer",
                              opacity: 0.7,
                              padding: "2px 4px",
                              fontSize: "14px",
                            }}
                            title="حذف المشهد بالكامل"
                          >
                            🗑️
                          </span>
                        )}
                        <span style={{ flex: 1, textAlign: "center" }}>
                          {s.name || s.sceneId.split("_").pop()}
                        </span>
                        {isEditMode && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              setTempSceneName(
                                s.name || s.sceneId.split("_").pop(),
                              );
                              setEditingSceneId(s.sceneId);
                            }}
                            style={{
                              cursor: "pointer",
                              opacity: 0.7,
                              padding: "2px",
                            }}
                            title="إعادة تسمية المشهد"
                          >
                            ✏️
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* --- واجهة تحكم متقدمة لتخصيص النقطة التفاعلية تظهر فقط عند النقر الأيمن --- */}
      {isEditMode && editingHotspot && projectData && (
        <HotspotControls
          editingHotspot={editingHotspot}
          setEditingHotspot={setEditingHotspot}
          projectData={projectData}
          menuPos={menuPos}
          setMenuPos={setMenuPos}
          availableIcons={availableIcons}
          handleSaveEdit={handleSaveEdit}
          handleDeleteHotspot={handleDeleteHotspot}
        />
      )}

      {/* --- شاشة الرادار لتحديد الموقع (تظهر فقط قبل الهبوط المظلي) --- */}
      {projectData && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 99999,
            pointerEvents: "none",
            backgroundColor: "#001111",
            backgroundImage: `
              linear-gradient(rgba(0, 255, 204, 0.15) 1px, transparent 1px),
              linear-gradient(90deg, rgba(0, 255, 204, 0.15) 1px, transparent 1px)
            `,
            backgroundSize: "40px 40px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            transition:
              "transform 1.2s cubic-bezier(0.5, 0, 0.1, 1), opacity 1s ease-in",
            transform: isLanding ? "scale(1)" : "scale(5)",
            opacity: isLanding ? 1 : 0,
          }}
        >
          <div
            style={{
              width: "120px",
              height: "120px",
              border: "2px dashed #00ffcc",
              borderRadius: "50%",
              animation: "pulse-animation 1s infinite",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: "8px",
                height: "8px",
                background: "#ff0044",
                borderRadius: "50%",
              }}
            ></div>
          </div>
          <div
            style={{
              marginTop: "20px",
              color: "#00ffcc",
              fontFamily: "monospace",
              fontSize: "18px",
              letterSpacing: "2px",
              fontWeight: "bold",
              textShadow: "0 0 10px #00ffcc",
            }}
          >
            TARGET LOCKED: {projectData.scenes[0]?.name || "STARTING POINT"}
          </div>
          <div
            style={{
              marginTop: "8px",
              color: "white",
              fontSize: "12px",
              opacity: 0.7,
              fontFamily: "monospace",
            }}
          >
            Initiating Parachute Drop...
          </div>
        </div>
      )}

      <div ref={viewerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
