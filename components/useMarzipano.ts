import { useEffect, useRef } from "react";
import Marzipano from "marzipano";
import type {
  ProjectData,
  Scene,
  Hotspot,
  EditingHotspot,
  HotspotType,
} from "./project";
import { getHotspotStyle, calculateScale } from "./hotspot";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

export interface UseMarzipanoProps {
  viewerRef: React.RefObject<HTMLDivElement | null>;
  projectData: ProjectData | null;
  isEditMode: boolean;
  currentSceneId: string;
  setCurrentSceneId: React.Dispatch<React.SetStateAction<string>>;
  setEditingHotspot: React.Dispatch<
    React.SetStateAction<EditingHotspot | null>
  >;
  setIsLanding: React.Dispatch<React.SetStateAction<boolean>>;
  hasLandedRef: React.MutableRefObject<boolean>;
}

export function useMarzipano({
  viewerRef,
  projectData,
  isEditMode,
  currentSceneId,
  setCurrentSceneId,
  setEditingHotspot,
  setIsLanding,
  hasLandedRef,
}: UseMarzipanoProps) {
  const viewerInstanceRef = useRef<Marzipano.Viewer | null>(null);
  const scenesRef = useRef<
    Record<string, { scene: Marzipano.Scene; data: Scene }>
  >({});
  const hotspotElementsRef = useRef<
    Record<string, Record<string, HTMLElement>>
  >({});

  useEffect(() => {
    const viewerElement = viewerRef.current;
    if (!viewerElement || !projectData) return;

    const viewer = new Marzipano.Viewer(viewerElement);
    viewerInstanceRef.current = viewer; // حفظ النسخة لاستخدامها عند الإفلات
    const scenes: Record<string, { scene: Marzipano.Scene; data: Scene }> = {};
    hotspotElementsRef.current = {};

    projectData.scenes.forEach((sceneData: Scene) => {
      // --- بناء رابط الصورة ديناميكياً (محلي أو من السحابة) ---
      const imageUrl = `/images/${sceneData.sceneId}.jpg`;
      console.log("رابط الصورة الذي يحاول الموقع تحميله:", imageUrl);
      const source = Marzipano.ImageUrlSource.fromString(imageUrl);
      const geometry = new Marzipano.EquirectGeometry([{ width: 8192 }]);

      const view = new Marzipano.RectilinearView({
        yaw: sceneData.initialYaw ?? 0,
        pitch: sceneData.initialPitch ?? 0,
        fov: Math.PI / 2, // زاوية 90 درجة بدلاً من 45 المسببة للزوم الشديد
      });

      const scene = viewer.createScene({
        source: source,
        geometry: geometry,
        view: view,
      });

      scenes[sceneData.sceneId] = { scene, data: sceneData };
    });

    scenesRef.current = scenes; // تعريض المشاهد للخارج ليتمكن شريط الصور من استخدامها

    projectData.scenes.forEach((sceneData: Scene) => {
      const currentSceneObj = scenes[sceneData.sceneId].scene;
      if (!hotspotElementsRef.current[sceneData.sceneId])
        hotspotElementsRef.current[sceneData.sceneId] = {};

      // --- إضافة شعار الأرضية لإخفاء حامل الكاميرا (Nadir Logo) ---
      const nadirElement = document.createElement("div");
      nadirElement.className = "nadir-logo";
      nadirElement.innerHTML = `<img src="/logo.png" alt="Company Logo" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; box-shadow: 0 0 30px rgba(0,0,0,0.8);" onerror="this.style.display='none'" />`;

      currentSceneObj
        .hotspotContainer()
        .createHotspot(
          nadirElement,
          { yaw: 0, pitch: Math.PI / 2 },
          { perspective: { radius: 1000 } },
        );

      sceneData.hotspots.forEach((hotspot: Hotspot) => {
        // الحاوية الأساسية (لإحداثيات Marzipano)
        const hotspotWrapper = document.createElement("div");

        const distance = hotspot.distance || 3.0;
        const type = hotspot.type || "ground-radar";
        const opacity = hotspot.opacity !== undefined ? hotspot.opacity : 1;
        const rotation = hotspot.rotation || 0;
        const width = hotspot.width || 100;
        const height = hotspot.height || 100;
        const borderRadius =
          hotspot.borderRadius !== undefined ? hotspot.borderRadius : 8;
        const label = hotspot.label || "";

        hotspotWrapper.style.zIndex = Math.round(1000 - distance).toString();
        // العنصر المرئي (للتصميم والحركة)
        const hotspotVisual = document.createElement("div");
        hotspotVisual.className = "hotspot-visual";
        hotspotVisual.style.cursor = isEditMode ? "grab" : "pointer";
        hotspotVisual.title = label; // ضمان ظهور اسم الغرفة (Native Tooltip) كحل احتياطي قوي

        // --- تطبيق الحجم المبدئي بناءً على زاوية الميل الأولية ---
        const initialScale = calculateScale(hotspot.pitch);
        hotspotVisual.style.setProperty(
          "--depth-scale",
          initialScale.toString(),
        );

        // 1. حاوية النص التوضيحي
        const tooltip = document.createElement("div");
        tooltip.className = "hs-tooltip";
        if (type === "3d-blur") {
          tooltip.style.display = "none";
        } else {
          tooltip.style.display = label ? "block" : "none";
          tooltip.innerHTML = `
            <span class="hs-tooltip-text">${escapeHtml(label)}</span>
            <div class="hs-tooltip-arrow"></div>
          `;
        }

        // 2. حاوية الأيقونة أو الشكل المختار
        const iconContainer = document.createElement("div");
        iconContainer.className = "hs-icon-container";
        iconContainer.innerHTML = getHotspotStyle(
          type,
          hotspot.customImageUrl,
          opacity,
          rotation,
          width,
          height,
          borderRadius,
        );

        hotspotVisual.appendChild(tooltip);
        hotspotVisual.appendChild(iconContainer);
        hotspotWrapper.appendChild(hotspotVisual);
        hotspotElementsRef.current[sceneData.sceneId][hotspot.targetSceneId] =
          hotspotVisual;

        const hs = currentSceneObj
          .hotspotContainer()
          .createHotspot(hotspotWrapper, {
            yaw: hotspot.yaw,
            pitch: hotspot.pitch,
          });

        if (isEditMode) {
          // --- فتح نافذة التعديل عند الضغط بزر الماوس الأيمن (كليك يمين) ---
          hotspotVisual.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            e.stopPropagation();
            setEditingHotspot({
              sourceSceneId: sceneData.sceneId,
              targetSceneId: hotspot.targetSceneId,
              yaw: hotspot.yaw,
              pitch: hotspot.pitch,
              type: type as HotspotType,
              customImageUrl: hotspot.customImageUrl || "",
              opacity: opacity,
              rotation: rotation,
              width: width,
              height: height,
              borderRadius: borderRadius,
              label: label,
              domElement: hotspotVisual,
              originalHotspotRef: hotspot,
            });
          });

          // --- منطق السحب والإفلات (للمطور فقط) ---
          let isDragging = false;
          let startX = 0;
          let startY = 0;

          hotspotVisual.addEventListener("mousedown", (e) => {
            if (e.button !== 0) return; // السماح للكليك يمين بالمرور لفتح القائمة
            e.preventDefault();
            e.stopPropagation();
            viewer.controls().disable();
            isDragging = false;
            startX = e.clientX;
            startY = e.clientY;
            hotspotVisual.style.cursor = "grabbing";

            const onMouseMove = (moveEvent: MouseEvent) => {
              const dx = moveEvent.clientX - startX;
              const dy = moveEvent.clientY - startY;
              if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                isDragging = true;
              }
              if (isDragging) {
                const view = viewer.view();
                if (!view) return;
                const rect = viewerElement.getBoundingClientRect();
                const coords = view.screenToCoordinates({
                  x: moveEvent.clientX - rect.left,
                  y: moveEvent.clientY - rect.top,
                });
                if (coords) hs.setPosition(coords);

                // --- تطبيق التحجيم الديناميكي لحظة بلحظة أثناء السحب ---
                const newScale = calculateScale(coords.pitch);
                hotspotVisual.style.setProperty(
                  "--depth-scale",
                  newScale.toString(),
                );
              }
            };

            const onMouseUp = (upEvent: MouseEvent) => {
              viewer.controls().enable();
              window.removeEventListener("mousemove", onMouseMove);
              window.removeEventListener("mouseup", onMouseUp);

              if (isDragging) {
                const view = viewer.view();
                if (!view) return;
                const rect = viewerElement.getBoundingClientRect();
                const coords = view.screenToCoordinates({
                  x: upEvent.clientX - rect.left,
                  y: upEvent.clientY - rect.top,
                });
                if (coords) {
                  // --- إعادة تطبيق الحجم النهائي وتغيير شكل المؤشر ---
                  const finalScale = calculateScale(coords.pitch);
                  hotspotVisual.style.setProperty(
                    "--depth-scale",
                    finalScale.toString(),
                  );
                  hotspotVisual.style.cursor = "grab";

                  console.log(
                    `📌 سهم الانتقال للمشهد [${hotspot.targetSceneId}] تم نقله!`,
                  );

                  fetch("/api/update-hotspot", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      sourceSceneId: sceneData.sceneId,
                      targetSceneId: hotspot.targetSceneId,
                      yaw: hotspot.yaw,
                      pitch: hotspot.pitch,
                      newYaw: coords.yaw,
                      newPitch: coords.pitch,
                    }),
                  })
                    .then((res) => {
                      if (!res.ok) {
                        console.warn(
                          "مسار الحفظ قيد التجهيز من قبل Turbopack...",
                        );
                        return { success: false };
                      }
                      return res.json();
                    })
                    .then((data) => {
                      if (data.success) {
                        console.log(
                          "✅ تم حفظ الإحداثيات تلقائياً في ملف JSON!",
                        );
                        hotspot.yaw = coords.yaw;
                        hotspot.pitch = coords.pitch;
                      } else
                        console.error("❌ حدث خطأ أثناء الحفظ:", data.error);
                    })
                    .catch((err) =>
                      console.error("❌ فشل الاتصال بالخادم للحفظ:", err),
                    );
                }
              } else {
                hotspotVisual.style.cursor = "grab"; // إعادة المؤشر في حالة النقر العادي
                if (type === "3d-blur") return; // التشويش لا يُنتقل منه
                const target = scenes[hotspot.targetSceneId];
                if (target) {
                  const currentView = viewer.view();
                  if (currentView) {
                    let newTargetYaw = currentView.yaw();
                    if (
                      sceneData.northOffset !== undefined &&
                      target.data.northOffset !== undefined
                    ) {
                      newTargetYaw =
                        hotspot.yaw +
                        sceneData.northOffset -
                        target.data.northOffset;
                    }

                    // حركة سينمائية: الالتفات والاندفاع نحو الباب (زوم إن)
                    viewer.lookTo(
                      {
                        yaw: hotspot.yaw,
                        pitch: hotspot.pitch,
                        fov: currentView.fov() * 0.6,
                      },
                      { duration: 700 },
                    );

                    // العبور الشبحي (Cross-fade) في منتصف الاندفاع
                    setTimeout(() => {
                      target.scene.view().setParameters({
                        yaw: newTargetYaw,
                        pitch: currentView.pitch(),
                        fov: Math.PI / 2,
                      });
                      target.scene.switchTo({ transitionDuration: 1500 });
                      setCurrentSceneId(hotspot.targetSceneId);
                    }, 400);
                  }
                }
              }
            };

            window.addEventListener("mousemove", onMouseMove);
            window.addEventListener("mouseup", onMouseUp);
          });
        } else {
          // --- منطق الضغط العادي (للعميل / الزائر) ---
          hotspotVisual.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (type === "3d-blur") return; // طبقة التشويش مجرد غطاء بصري ولا تقوم بالانتقال
            const target = scenes[hotspot.targetSceneId];
            if (target) {
              console.log(`جاري الانتقال إلى المشهد: ${hotspot.targetSceneId}`);

              const currentView = viewer.view();
              if (currentView) {
                let newTargetYaw = currentView.yaw();
                if (
                  sceneData.northOffset !== undefined &&
                  target.data.northOffset !== undefined
                ) {
                  newTargetYaw =
                    hotspot.yaw +
                    sceneData.northOffset -
                    target.data.northOffset;
                }

                // حركة سينمائية: الالتفات والاندفاع نحو الباب (زوم إن)
                viewer.lookTo(
                  {
                    yaw: hotspot.yaw,
                    pitch: hotspot.pitch,
                    fov: currentView.fov() * 0.6,
                  },
                  { duration: 700 },
                );

                // العبور الشبحي (Cross-fade) في منتصف الاندفاع
                setTimeout(() => {
                  target.scene.view().setParameters({
                    yaw: newTargetYaw,
                    pitch: currentView.pitch(),
                    fov: Math.PI / 2,
                  });
                  target.scene.switchTo({ transitionDuration: 1500 });
                  setCurrentSceneId(hotspot.targetSceneId);
                }, 400);
              }
            } else {
              console.error(
                `المشهد المطلوب غير موجود في بيانات JSON: ${hotspot.targetSceneId}`,
              );
            }
          });
        }
      });
    });

    if (projectData.scenes.length > 0) {
      const sceneToLoad =
        currentSceneId && scenes[currentSceneId]
          ? currentSceneId
          : projectData.scenes[0].sceneId;

      if (!hasLandedRef.current) {
        // --- حركة الهبوط المظلي (Parachute Drop) عند التحميل لأول مرة ---
        hasLandedRef.current = true;
        const targetScene = scenes[sceneToLoad].scene;
        const view = targetScene.view();

        // 1. الكاميرا تنظر للأسفل تماماً مع زاوية واسعة كأننا نسقط من السماء
        view.setParameters({ pitch: -Math.PI / 2, fov: Math.PI * 0.75 });
        targetScene.switchTo();
        setCurrentSceneId(sceneToLoad);

        // 2. بعد ثانية (لإعطاء فرصة لقراءة شاشة التحديد)، نبدأ الاندفاع للأرض
        setTimeout(() => {
          setIsLanding(false); // إخفاء شاشة الخريطة/الرادار للعميل
          setTimeout(() => {
            // 3. رفع الرأس بمرونة للمستوى الأفقي (كأننا هبطنا على الأرض)
            viewer.lookTo(
              {
                pitch: projectData.scenes[0].initialPitch ?? 0,
                yaw: projectData.scenes[0].initialYaw ?? 0,
                fov: Math.PI / 2,
              },
              { duration: 2500 },
            );
          }, 200);
        }, 1500);
      } else {
        // التنقل العادي أو إعادة التحميل في وضع التعديل
        scenes[sceneToLoad].scene.switchTo();
        setCurrentSceneId(sceneToLoad);
      }
    }

    return () => {
      viewer.destroy();
    };
  }, [projectData, isEditMode]);

  return { viewerInstanceRef, scenesRef, hotspotElementsRef };
}
