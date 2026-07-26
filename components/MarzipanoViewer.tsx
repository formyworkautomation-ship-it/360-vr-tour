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
import { getHotspotStyle } from "./hotspot";
import HotspotControls from "./HotspotControls";
import PolygonBlurLayer from "./PolygonBlurLayer";
import { useProjectStore } from "./projectStore";
import { useMarzipano } from "./useMarzipano";

// التعديل الهندسي الصارم: مكون ذكي لإدارة تحميل صور المصغرات وقراءة الامتداد الفعلي من metadata.json
function SceneThumbnailImage({
  sceneId,
  cloudBaseUrl,
  isActive,
  isMultiSelectMode,
}: {
  sceneId: string;
  cloudBaseUrl?: string;
  isActive: boolean;
  isMultiSelectMode: boolean;
}) {
  const baseUrl = cloudBaseUrl
    ? `${cloudBaseUrl}/tiles/${sceneId}`
    : `/tiles/${sceneId}`;
  const [imgSrc, setImgSrc] = useState<string>(`${baseUrl}/thumb.webp`);
  const [attempt, setAttempt] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    fetch(`${baseUrl}/metadata.json`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((meta) => {
        if (!isMounted) return;
        if (meta && meta.format) {
          const ext = meta.format.toLowerCase() === "webp" ? "webp" : "jpg";
          setImgSrc(`${baseUrl}/thumb.${ext}`);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [baseUrl]);

  const handleError = () => {
    if (attempt === 0) {
      setImgSrc(`${baseUrl}/thumb.jpg`);
      setAttempt(1);
    } else if (attempt === 1) {
      setImgSrc(`${baseUrl}/thumb.jpeg`);
      setAttempt(2);
    } else if (attempt === 2) {
      setImgSrc("/logo.png");
      setAttempt(3);
    }
  };

  return (
    <img
      src={imgSrc}
      alt="Preview"
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        filter:
          isActive && !isMultiSelectMode
            ? "brightness(1.1)"
            : "brightness(0.8)",
      }}
      onError={handleError}
    />
  );
}

export default function MarzipanoViewer({
  cloudBaseUrl,
}: { cloudBaseUrl?: string } = {}) {
  const viewerRef = useRef<HTMLDivElement>(null);

  const [editingHotspot, setEditingHotspot] = useState<EditingHotspot | null>(
    null,
  );
  const [activeInfoHotspot, setActiveInfoHotspot] = useState<Hotspot | null>(
    null,
  );

  const [sceneContextMenu, setSceneContextMenu] = useState<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  } | null>(null);

  const [availableIcons, setAvailableIcons] = useState<string[]>([]);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [tempSceneName, setTempSceneName] = useState<string>("");
  const [isGalleryOpen, setIsGalleryOpen] = useState(true);
  const [isLanding, setIsLanding] = useState(true);
  const [menuPos, setMenuPos] = useState({ x: 50, y: 50 });

  const [isDrawingBlur, setIsDrawingBlur] = useState(false);
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [selectedSceneIds, setSelectedSceneIds] = useState<string[]>([]);
  const lastSelectedIdxRef = useRef<number | null>(null);

  const {
    projectData,
    currentSceneId,
    setProjectData,
    setCurrentSceneId,
    updateSceneName,
    addHotspot,
    deleteHotspot,
    deleteScene,
    deleteMultipleScenes,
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

  const isEditMode = process.env.NODE_ENV === "development";

  const { viewerInstanceRef, scenesRef } = useMarzipano({
    viewerRef,
    projectData,
    isEditMode,
    currentSceneId,
    setCurrentSceneId,
    setEditingHotspot,
    setIsLanding,
    hasLandedRef,
    cloudBaseUrl,
  });

  useEffect(() => {
    const handleClickOutside = () => setSceneContextMenu(null);
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    const viewerEl = viewerRef.current;
    if (!viewerEl) return;

    const handleNativeContextMenu = (e: MouseEvent) => {
      if (!isEditMode) return;

      const target = e.target as Element;

      if (target?.closest) {
        if (
          target.closest(".hotspot-visual") ||
          target.closest(".custom-scrollbar") ||
          target.closest(".hs-tooltip") ||
          target.closest(".nadir-logo") ||
          target.closest(".glass-modal") ||
          target.closest(".scene-context-menu") ||
          target.closest("button") ||
          target.closest("input")
        ) {
          return;
        }
      }

      e.preventDefault();
      e.stopPropagation();

      const viewer = viewerInstanceRef.current;
      if (!viewer || !currentSceneId) return;

      const rect = viewerEl.getBoundingClientRect();
      const coords = viewer.view().screenToCoordinates({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });

      if (coords) {
        setSceneContextMenu({
          x: e.clientX,
          y: e.clientY,
          yaw: coords.yaw,
          pitch: coords.pitch,
        });
      }
    };

    viewerEl.addEventListener("contextmenu", handleNativeContextMenu, true);

    return () => {
      viewerEl.removeEventListener(
        "contextmenu",
        handleNativeContextMenu,
        true,
      );
    };
  }, [isEditMode, currentSceneId]);

  useEffect(() => {
    const handleToggleBlur = () => setIsDrawingBlur((prev) => !prev);
    const handleToggleGallery = () => setIsGalleryOpen((prev) => !prev);

    const handleShowInfo = (e: Event) => {
      const customEvent = e as CustomEvent;
      setActiveInfoHotspot(customEvent.detail);
    };

    const handleSaveInitialView = async () => {
      if (!viewerInstanceRef.current || !currentSceneId) {
        alert("⚠️ تنبيه: محرك العرض غير جاهز أو لم يتم تحديد مشهد.");
        return;
      }
      const currentView = viewerInstanceRef.current.view();
      if (!currentView) return;

      const yaw = currentView.yaw();
      const pitch = currentView.pitch();

      try {
        const res = await fetch("/api/update-initial-view", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sceneId: currentSceneId,
            initialYaw: yaw,
            initialPitch: pitch,
          }),
        });
        const data = await res.json();

        if (res.ok && data.success) {
          if (projectData) {
            setProjectData({
              ...projectData,
              scenes: projectData.scenes.map((s) =>
                s.sceneId === currentSceneId
                  ? { ...s, initialYaw: yaw, initialPitch: pitch }
                  : s,
              ),
            });
          }
          alert(
            "🎯 تم تثبيت زاوية الكاميرا الحالية كزاوية بداية للمشهد بنجاح.",
          );
        } else {
          alert(`❌ فشل الحفظ: ${data.error || "خطأ غير معروف"}`);
        }
      } catch (err) {
        alert("❌ حدث خطأ في الاتصال بالخادم أثناء حفظ الزاوية.");
      }
    };

    window.addEventListener("menu:toggle-blur", handleToggleBlur);
    window.addEventListener("menu:toggle-gallery", handleToggleGallery);
    window.addEventListener("menu:save-initial-view", handleSaveInitialView);
    window.addEventListener("hotspot:show-info", handleShowInfo);

    return () => {
      window.removeEventListener("menu:toggle-blur", handleToggleBlur);
      window.removeEventListener("menu:toggle-gallery", handleToggleGallery);
      window.removeEventListener(
        "menu:save-initial-view",
        handleSaveInitialView,
      );
      window.removeEventListener("hotspot:show-info", handleShowInfo);
    };
  }, [viewerInstanceRef, currentSceneId, projectData, setProjectData]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("state:blur-changed", { detail: isDrawingBlur }),
    );
  }, [isDrawingBlur]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("state:gallery-changed", { detail: isGalleryOpen }),
    );
  }, [isGalleryOpen]);

  useEffect(() => {
    if (isEditMode) {
      fetch("/api/list-icons")
        .then((res) => {
          if (!res.ok) return { icons: [] };
          return res.json();
        })
        .then((data) => {
          if (data.icons) setAvailableIcons(data.icons);
        })
        .catch((err) => console.error("Error fetching icons:", err));
    }
  }, [isEditMode]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedConfig = localStorage.getItem("360_last_hotspot_config");
      if (savedConfig) {
        try {
          lastUsedConfigRef.current = JSON.parse(savedConfig);
        } catch (e) {}
      }
      const savedMenuPos = localStorage.getItem("360_last_menu_pos");
      if (savedMenuPos) {
        try {
          setMenuPos(JSON.parse(savedMenuPos));
        } catch (e) {}
      }
    }
  }, []);

  const currentSceneData = projectData?.scenes.find(
    (s) => s.sceneId === currentSceneId,
  );
  const savedBlurPolygons =
    currentSceneData?.hotspots
      .filter((h) => h.type === "polygon-blur" && h.polygonPoints)
      .map((h) => ({
        targetSceneId: h.targetSceneId,
        yaw: h.yaw,
        pitch: h.pitch,
        points: h.polygonPoints!,
      })) || [];

  const handleSavePolygon = async (
    newPolygon: { yaw: number; pitch: number }[],
  ) => {
    setIsDrawingBlur(false);
    window.dispatchEvent(new Event("state:blur-changed"));
    const yaw =
      newPolygon.reduce((sum, p) => sum + p.yaw, 0) / newPolygon.length;
    const pitch =
      newPolygon.reduce((sum, p) => sum + p.pitch, 0) / newPolygon.length;
    const targetSceneId = `blur_${Date.now()}`;
    try {
      const res = await fetch("/api/add-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: currentSceneId,
          targetSceneId,
          yaw,
          pitch,
          type: "polygon-blur",
          polygonPoints: newPolygon,
        }),
      });
      if (res.ok) {
        addHotspot(currentSceneId!, {
          targetSceneId,
          yaw,
          pitch,
          type: "polygon-blur",
          polygonPoints: newPolygon,
        });
      }
    } catch (err) {}
  };

  const handleUpdatePolygon = async (
    targetSceneId: string,
    oldYaw: number,
    oldPitch: number,
    newPoints: { yaw: number; pitch: number }[],
  ) => {
    if (!currentSceneId) return;
    const newYaw =
      newPoints.reduce((sum, p) => sum + p.yaw, 0) / newPoints.length;
    const newPitch =
      newPoints.reduce((sum, p) => sum + p.pitch, 0) / newPoints.length;
    try {
      const res = await fetch("/api/update-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: currentSceneId,
          targetSceneId,
          yaw: oldYaw,
          pitch: oldPitch,
          newYaw,
          newPitch,
          polygonPoints: newPoints,
        }),
      });
      if (res.ok) {
        updateHotspot(currentSceneId, targetSceneId, oldYaw, oldPitch, {
          yaw: newYaw,
          pitch: newPitch,
          polygonPoints: newPoints,
        });
      }
    } catch (err) {}
  };

  const handleDeletePolygon = async (
    targetSceneId: string,
    yaw: number,
    pitch: number,
  ) => {
    if (!currentSceneId) return;
    try {
      const res = await fetch("/api/delete-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: currentSceneId,
          targetSceneId,
          yaw,
          pitch,
        }),
      });
      if (res.ok) {
        deleteHotspot(currentSceneId, targetSceneId, Math.PI, Math.PI);
        deleteHotspot(currentSceneId, targetSceneId, yaw, pitch);
      }
    } catch (err) {}
  };

  const handleDeleteScene = async (sceneId: string) => {
    if (
      !window.confirm(
        `هل أنت متأكد من رغبتك في حذف المشهد [${sceneId}] نهائياً؟`,
      )
    )
      return;
    try {
      const res = await fetch("/api/delete-scene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sceneId }),
      });
      const result = await res.json();
      if (result.success) {
        deleteScene(sceneId);
        if (
          currentSceneId === sceneId &&
          projectData &&
          projectData.scenes.length > 1
        ) {
          const fallbackId = projectData.scenes.find(
            (s) => s.sceneId !== sceneId,
          )?.sceneId;
          if (fallbackId) {
            scenesRef.current[fallbackId].scene.switchTo({
              transitionDuration: 0,
            });
            setCurrentSceneId(fallbackId);
          }
        }
      } else alert(`فشل حذف المشهد: ${result.error}`);
    } catch (err) {}
  };

  const handleBulkDelete = async () => {
    if (selectedSceneIds.length === 0) return;
    if (
      !window.confirm(
        `تحذير هندسي: أنت على وشك حذف (${selectedSceneIds.length}) مشاهد دفعة واحدة. هل أنت متأكد؟`,
      )
    )
      return;

    try {
      const res = await fetch("/api/delete-multiple-scenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sceneIds: selectedSceneIds }),
      });
      const result = await res.json();

      if (result.success) {
        deleteMultipleScenes(selectedSceneIds);

        if (currentSceneId && selectedSceneIds.includes(currentSceneId)) {
          const remainingScenes = projectData?.scenes.filter(
            (s) => !selectedSceneIds.includes(s.sceneId),
          );
          if (remainingScenes && remainingScenes.length > 0) {
            const fallbackId = remainingScenes[0].sceneId;
            scenesRef.current[fallbackId].scene.switchTo({
              transitionDuration: 0,
            });
            setCurrentSceneId(fallbackId);
          }
        }

        setIsMultiSelectMode(false);
        setSelectedSceneIds([]);
        lastSelectedIdxRef.current = null;
      } else {
        alert(`فشل الحذف المتعدد: ${result.error}`);
      }
    } catch (err) {}
  };

  const handleDeleteHotspot = async () => {
    if (!editingHotspot) return;
    const wrapper = editingHotspot.domElement.parentElement;
    if (wrapper) wrapper.style.display = "none";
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
      if (res.ok)
        deleteHotspot(
          editingHotspot.sourceSceneId,
          editingHotspot.targetSceneId,
          editingHotspot.yaw,
          editingHotspot.pitch,
        );
      else if (wrapper) wrapper.style.display = "block";
    } catch (e) {
      if (wrapper) wrapper.style.display = "block";
    }
    setEditingHotspot(null);
  };

  const handleSaveEdit = async () => {
    if (!editingHotspot) return;
    editingHotspot.domElement.title = editingHotspot.label || "";
    const tooltip = editingHotspot.domElement.querySelector(".hs-tooltip");
    if (tooltip) {
      if (editingHotspot.label) {
        tooltip.style.display = "block";
        const textSpan = tooltip.querySelector(".hs-tooltip-text");
        if (textSpan) textSpan.textContent = editingHotspot.label;
        else
          tooltip.innerHTML = `<span class="hs-tooltip-text">${editingHotspot.label}</span><div class="hs-tooltip-arrow"></div>`;
      } else tooltip.style.display = "none";
    }
    const iconContainer =
      editingHotspot.domElement.querySelector(".hs-icon-container");
    if (iconContainer)
      iconContainer.innerHTML = getHotspotStyle(
        editingHotspot.type,
        editingHotspot.customImageUrl,
        editingHotspot.opacity,
        editingHotspot.rotation,
        editingHotspot.width,
        editingHotspot.height,
      );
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
          infoTitle: editingHotspot.infoTitle,
          infoDescription: editingHotspot.infoDescription,
          infoImage: editingHotspot.infoImage,
          infoLink: editingHotspot.infoLink,
        }),
      });
      if (res.ok)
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
            infoTitle: editingHotspot.infoTitle,
            infoDescription: editingHotspot.infoDescription,
            infoImage: editingHotspot.infoImage,
            infoLink: editingHotspot.infoLink,
          },
        );
    } catch (e) {}
    setEditingHotspot(null);
  };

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
      if (res.ok) updateSceneName(sceneId, tempSceneName);
    } catch (e) {}
    setEditingSceneId(null);
  };

  const handleDropOnViewer = async (e: React.DragEvent) => {
    e.preventDefault();

    const targetId =
      e.dataTransfer.getData("text/plain") ||
      e.dataTransfer.getData("targetSceneId");
    if (!targetId) return;
    if (targetId === currentSceneId) return;

    const viewer = viewerInstanceRef.current;
    if (!viewer || !viewerRef.current) return;

    const rect = viewerRef.current.getBoundingClientRect();
    const coords = viewer.view().screenToCoordinates({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });

    if (coords) {
      const targetScene = projectData?.scenes.find(
        (s) => s.sceneId === targetId,
      );
      const targetName = targetScene?.name || "المشهد";
      const generatedLabel = `إلى ${targetName}`;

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
            label: generatedLabel,
          }),
        });

        if (res.ok) {
          addHotspot(currentSceneId!, {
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
            label: generatedLabel,
          });
        }
      } catch (err) {}
    }
  };

  const handleCreateHotspotFromMenu = async (type: string) => {
    if (!sceneContextMenu || !currentSceneId) return;

    const targetId =
      type === "rich-info" ? `info_${Date.now()}` : `hotspot_${Date.now()}`;
    const defaultLabel =
      type === "rich-info" ? "نقطة معلومات تفصيلية" : "نقطة انتقال جديدة";

    try {
      const res = await fetch("/api/add-hotspot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSceneId: currentSceneId,
          targetSceneId: targetId,
          yaw: sceneContextMenu.yaw,
          pitch: sceneContextMenu.pitch,
          type,
          opacity: 1,
          rotation: 0,
          label: defaultLabel,
          infoTitle: type === "rich-info" ? "العنوان التوضيحي" : "",
          infoDescription:
            type === "rich-info" ? "اكتب التفاصيل الفنية هنا..." : "",
        }),
      });

      if (res.ok) {
        addHotspot(currentSceneId, {
          targetSceneId: targetId,
          yaw: sceneContextMenu.yaw,
          pitch: sceneContextMenu.pitch,
          type: type as HotspotType,
          opacity: 1,
          rotation: 0,
          label: defaultLabel,
          infoTitle: type === "rich-info" ? "العنوان التوضيحي" : "",
          infoDescription:
            type === "rich-info" ? "اكتب التفاصيل الفنية هنا..." : "",
        });
      }
    } catch (err) {
      console.error("فشل إنشاء النقطة الساخنة:", err);
    }

    setSceneContextMenu(null);
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: "#141414",
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={handleDropOnViewer}
    >
      <style>{`
        @keyframes pulse-animation { 0% { transform: scale(0.8); opacity: 0.8; } 100% { transform: scale(1.6); opacity: 0; } }
        .hs-ground-radar { position: relative; width: 80px; height: 80px; transform: rotateX(70deg); }
        .hs-ground-radar .ring { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 3px solid rgba(255, 255, 255, 0.9); border-radius: 50%; animation: radar-pulse 2s infinite ease-out; box-shadow: 0 0 10px rgba(255,255,255,0.7) inset, 0 0 10px rgba(255,255,255,0.7); }
        .hs-ground-radar .ring:nth-child(2) { animation-delay: 1s; }
        .hs-ground-radar .core { position: absolute; top: 50%; left: 50%; width: 18px; height: 18px; background: #ffffff; border-radius: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 25px rgba(255, 255, 255, 1); }
        @keyframes radar-pulse { 0% { transform: scale(0.1); opacity: 1; border-width: 4px; } 100% { transform: scale(1.6); opacity: 0; border-width: 1px; } }
        .hs-orb { position: relative; width: 30px; height: 30px; }
        .hs-orb .orb-ring { position: absolute; top: -8px; left: -8px; right: -8px; bottom: -8px; border: 2px solid rgba(255,255,255,0.8); border-radius: 50%; animation: pulse-animation 1.5s infinite; }
        .hs-orb .orb-core { width: 100%; height: 100%; border-radius: 50%; background: radial-gradient(circle at 30% 30%, #ffffff, #0078ff); box-shadow: 0 4px 10px rgba(0,0,0,0.5); }
        .hs-map-pin { position: relative; width: 30px; height: 45px; display: flex; justify-content: center; }
        .hs-map-pin .pin { width: 30px; height: 30px; background: #e74c3c; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 2px solid white; z-index: 2; box-shadow: inset 0 0 5px rgba(0,0,0,0.3), 2px 2px 4px rgba(0,0,0,0.4); }
        .hs-map-pin .pin::after { content: ''; position: absolute; width: 12px; height: 12px; background: white; border-radius: 50%; top: 50%; left: 50%; transform: translate(-50%, -50%); }
        .hs-map-pin .pulse { position: absolute; bottom: 0; width: 14px; height: 6px; background: rgba(0,0,0,0.5); border-radius: 50%; animation: shadow-pulse 1.5s infinite; z-index: 1; }
        @keyframes shadow-pulse { 0%, 100% { transform: scale(1); opacity: 0.8; } 50% { transform: scale(1.5); opacity: 0.2; } }
        .hs-3d-arrow { width: 60px; height: 60px; position: relative; }
        .hs-3d-arrow .arrow-body { position: absolute; width: 100%; height: 100%; animation: arrow-move 2s infinite ease-in-out; }
        .hs-3d-arrow .arrow-body::before { content: ''; position: absolute; width: 40%; height: 40%; border-style: solid; border-color: #00ffcc; border-width: 6px 0 0 6px; transform: translate(-50%, -50%) rotate(45deg); top: 50%; left: 50%; box-shadow: -2px -2px 12px rgba(0, 255, 204, 0.8); }
        @keyframes arrow-move { 0%, 100% { transform: translateY(10px) scale(0.9); opacity: 0.6; } 50% { transform: translateY(-10px) scale(1.1); opacity: 1; } }
        .hotspot-visual { position: absolute; display: flex; justify-content: center; align-items: center; transform: translate(-50%, -50%) scale(var(--depth-scale, 1)); transition: transform 0.2s ease-in-out; }
        .hotspot-visual:hover { transform: translate(-50%, -50%) scale(calc(var(--depth-scale, 1) * 1.15)); z-index: 9999; }
        .hs-tooltip { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%) translateY(5px); margin-bottom: 15px; background: rgba(0, 0, 0, 0.85); color: white; padding: 6px 12px; border-radius: 6px; font-size: 14px; font-weight: bold; white-space: nowrap; pointer-events: none; opacity: 0; visibility: hidden; transition: all 0.2s ease-in-out; box-shadow: 0 4px 10px rgba(0,0,0,0.4); }
        .hs-tooltip-arrow { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); border-width: 6px; border-style: solid; border-color: rgba(0,0,0,0.85) transparent transparent transparent; }
        .hotspot-visual:hover .hs-tooltip { opacity: 1 !important; visibility: visible !important; transform: translateX(-50%) translateY(0) !important; }
        .nadir-logo { width: 350px; height: 350px; pointer-events: none; opacity: 0.9; transform-style: preserve-3d; }
        .pure-thumb-card { transition: border 0.15s ease, box-shadow 0.15s ease; will-change: transform; }
        .pure-thumb-card:hover { transform: scale(1.03); }
        .glass-modal { animation: fadeIn 0.2s ease-out forwards; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {sceneContextMenu && (
        <div
          className="scene-context-menu"
          style={{
            position: "fixed",
            top: sceneContextMenu.y,
            left: sceneContextMenu.x,
            zIndex: 1000000,
            backgroundColor: "#111",
            border: "1px solid #333",
            borderRadius: "8px",
            boxShadow: "0 4px 15px rgba(0,0,0,0.5)",
            padding: "8px 0",
            minWidth: "180px",
            direction: "rtl",
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <div
            style={{
              padding: "10px 16px",
              cursor: "pointer",
              color: "white",
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = "#00ffcc";
              e.currentTarget.style.color = "#000";
              e.currentTarget.style.fontWeight = "bold";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = "transparent";
              e.currentTarget.style.color = "white";
              e.currentTarget.style.fontWeight = "normal";
            }}
            onClick={() => handleCreateHotspotFromMenu("rich-info")}
          >
            ℹ️ إضافة نقطة معلومات
          </div>
          <div
            style={{ height: "1px", backgroundColor: "#333", margin: "4px 0" }}
          ></div>
          <div
            style={{
              padding: "10px 16px",
              cursor: "pointer",
              color: "white",
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = "#00ffcc";
              e.currentTarget.style.color = "#000";
              e.currentTarget.style.fontWeight = "bold";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = "transparent";
              e.currentTarget.style.color = "white";
              e.currentTarget.style.fontWeight = "normal";
            }}
            onClick={() => handleCreateHotspotFromMenu("ground-radar")}
          >
            📍 إضافة نقطة انتقال
          </div>
        </div>
      )}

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

      {projectData && (
        <div
          className="custom-scrollbar"
          style={{
            position: "absolute",
            top: 0,
            right: isGalleryOpen ? 0 : "-300px",
            bottom: 0,
            width: "280px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            background: "rgba(10,10,10,0.92)",
            padding: "20px 12px",
            overflowY: "auto",
            overflowX: "hidden",
            zIndex: 1000,
            borderLeft: "1px solid #444",
            backdropFilter: "blur(12px)",
            transition: "right 0.4s ease",
          }}
        >
          {isEditMode && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "4px",
                paddingBottom: "10px",
                borderBottom: "1px solid #333",
                flexShrink: 0,
              }}
            >
              <button
                onClick={() => {
                  setIsMultiSelectMode(!isMultiSelectMode);
                  setSelectedSceneIds([]);
                  lastSelectedIdxRef.current = null;
                }}
                style={{
                  background: isMultiSelectMode ? "#444" : "#00ffcc",
                  color: isMultiSelectMode ? "#fff" : "#000",
                  border: "none",
                  padding: "6px 10px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
              >
                {isMultiSelectMode ? "إلغاء التحديد ❌" : "تحديد متعدد 📑"}
              </button>
              {isMultiSelectMode && selectedSceneIds.length > 0 && (
                <button
                  onClick={handleBulkDelete}
                  style={{
                    background: "#ff0044",
                    color: "#fff",
                    border: "none",
                    padding: "6px 10px",
                    borderRadius: "4px",
                    fontSize: "12px",
                    fontWeight: "bold",
                    cursor: "pointer",
                    animation: "pulse-animation 2s infinite",
                  }}
                >
                  حذف ({selectedSceneIds.length}) 🗑️
                </button>
              )}
            </div>
          )}

          {projectData.scenes.map((s: Scene, idx: number) => {
            const isActive = s.sceneId === currentSceneId;
            const isSelected = selectedSceneIds.includes(s.sceneId);

            return (
              <div
                key={s.sceneId}
                className="pure-thumb-card"
                draggable={isEditMode && !isActive && !isMultiSelectMode}
                onDragStart={(e) => {
                  if (!isEditMode || isMultiSelectMode) return;
                  e.dataTransfer.setData("text/plain", s.sceneId);
                  e.dataTransfer.setData("targetSceneId", s.sceneId);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={(e) => {
                  if (isMultiSelectMode) {
                    let newSelection = [...selectedSceneIds];
                    if (e.shiftKey && lastSelectedIdxRef.current !== null) {
                      const start = Math.min(lastSelectedIdxRef.current, idx);
                      const end = Math.max(lastSelectedIdxRef.current, idx);
                      const rangeIds = projectData.scenes
                        .slice(start, end + 1)
                        .map((sc) => sc.sceneId);
                      if (isSelected)
                        newSelection = newSelection.filter(
                          (id) => !rangeIds.includes(id),
                        );
                      else
                        newSelection = Array.from(
                          new Set([...newSelection, ...rangeIds]),
                        );
                    } else {
                      if (isSelected)
                        newSelection = newSelection.filter(
                          (id) => id !== s.sceneId,
                        );
                      else newSelection.push(s.sceneId);
                    }
                    setSelectedSceneIds(newSelection);
                    lastSelectedIdxRef.current = idx;
                  } else {
                    if (!isActive && scenesRef.current[s.sceneId]) {
                      scenesRef.current[s.sceneId].scene.switchTo({
                        transitionDuration: 800,
                      });
                      setCurrentSceneId(s.sceneId);
                    }
                  }
                }}
                style={{
                  width: "100%",
                  height: "110px",
                  borderRadius: "10px",
                  overflow: "hidden",
                  position: "relative",
                  flexShrink: 0,
                  transition: "border 0.2s ease, box-shadow 0.2s ease",
                  cursor: isMultiSelectMode
                    ? "pointer"
                    : isActive
                      ? "default"
                      : isEditMode
                        ? "grab"
                        : "pointer",
                  border:
                    isActive && !isMultiSelectMode
                      ? "2px solid #00ffcc"
                      : isSelected
                        ? "2px solid #ff0044"
                        : "2px solid transparent",
                  boxShadow:
                    isActive && !isMultiSelectMode
                      ? "0 0 12px rgba(0, 255, 204, 0.5)"
                      : isSelected
                        ? "0 0 12px rgba(255, 0, 68, 0.5)"
                        : "none",
                }}
              >
                {/* التعديل الهندسي الصارم: استدعاء مكون الصورة الذكي بدلاً من img التقليدي */}
                <SceneThumbnailImage
                  sceneId={s.sceneId}
                  cloudBaseUrl={cloudBaseUrl}
                  isActive={isActive}
                  isMultiSelectMode={isMultiSelectMode}
                />
                {isMultiSelectMode && (
                  <div
                    style={{
                      position: "absolute",
                      top: "6px",
                      left: "6px",
                      zIndex: 10,
                      background: isSelected ? "#ff0044" : "rgba(0,0,0,0.6)",
                      width: "22px",
                      height: "22px",
                      borderRadius: "4px",
                      border: isSelected
                        ? "2px solid #ff0044"
                        : "2px solid #fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                      fontWeight: "bold",
                      fontSize: "14px",
                      transition: "all 0.2s",
                    }}
                  >
                    {isSelected && "✓"}
                  </div>
                )}
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    background:
                      isActive && !isMultiSelectMode
                        ? "linear-gradient(transparent, rgba(0, 255, 204, 0.3), rgba(0,0,0,0.9))"
                        : "linear-gradient(transparent, rgba(0,0,0,0.9))",
                    color: isActive && !isMultiSelectMode ? "#00ffcc" : "white",
                    fontSize: "11px",
                    textAlign: "center",
                    padding: "12px 4px 6px",
                    fontWeight: "bold",
                  }}
                >
                  {editingSceneId === s.sceneId && !isMultiSelectMode ? (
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
                      {isEditMode && !isMultiSelectMode && (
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
                        >
                          🗑️
                        </span>
                      )}
                      <span style={{ flex: 1, textAlign: "center" }}>
                        {s.name || s.sceneId.split("_").pop()}
                      </span>
                      {isEditMode && !isMultiSelectMode && (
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
      )}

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

      {activeInfoHotspot && (
        <div
          className="glass-modal"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1000000,
            backgroundColor: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            direction: "rtl",
          }}
          onClick={() => setActiveInfoHotspot(null)}
        >
          <div
            style={{
              backgroundColor: "#111",
              border: "1px solid rgba(0, 255, 204, 0.3)",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "450px",
              overflow: "hidden",
              boxShadow:
                "0 10px 40px rgba(0,0,0,0.8), 0 0 20px rgba(0,255,204,0.1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {activeInfoHotspot.infoImage && (
              <div
                style={{
                  width: "100%",
                  height: "200px",
                  borderBottom: "1px solid #333",
                }}
              >
                <img
                  src={activeInfoHotspot.infoImage}
                  alt="Info"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
            )}
            <div style={{ padding: "24px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "16px",
                }}
              >
                <h3
                  style={{
                    color: "#00ffcc",
                    fontSize: "22px",
                    fontWeight: "bold",
                    margin: 0,
                  }}
                >
                  {activeInfoHotspot.infoTitle || "معلومات إضافية"}
                </h3>
                <button
                  onClick={() => setActiveInfoHotspot(null)}
                  style={{
                    background: "#222",
                    color: "#aaa",
                    border: "none",
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                    transition: "0.2s",
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.background = "#ff0044";
                    e.currentTarget.style.color = "#fff";
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.background = "#222";
                    e.currentTarget.style.color = "#aaa";
                  }}
                >
                  ✕
                </button>
              </div>
              <p
                style={{
                  color: "#ddd",
                  fontSize: "14px",
                  lineHeight: "1.7",
                  whiteSpace: "pre-wrap",
                  margin: "0 0 24px 0",
                }}
              >
                {activeInfoHotspot.infoDescription ||
                  "لا توجد تفاصيل إضافية مسجلة لهذه النقطة."}
              </p>

              {activeInfoHotspot.infoLink && (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    let url = activeInfoHotspot.infoLink || "";
                    if (url.trim() !== "") {
                      if (!url.match(/^https?:\/\//i)) {
                        url = "https://" + url;
                      }
                      window.open(url, "_blank", "noopener,noreferrer");
                    }
                  }}
                  style={{
                    width: "100%",
                    display: "block",
                    textAlign: "center",
                    background: "#00ffcc",
                    color: "#000",
                    fontWeight: "bold",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "14px",
                    transition: "0.2s",
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.background = "#fff";
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.background = "#00ffcc";
                  }}
                >
                  فتح الرابط المرفق 🔗
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {viewerInstanceRef && (
        <PolygonBlurLayer
          viewerRef={viewerInstanceRef}
          isDrawingMode={isDrawingBlur}
          onDrawingComplete={handleSavePolygon}
          savedPolygons={savedBlurPolygons}
          isEditMode={isEditMode}
          onDeletePolygon={handleDeletePolygon}
          onUpdatePolygon={handleUpdatePolygon}
        />
      )}

      <div
        ref={viewerRef}
        style={{
          width: "100%",
          height: "100%",
          position: "absolute",
          zIndex: 1,
        }}
      />
    </div>
  );
}
