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
  cloudBaseUrl?: string;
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
  cloudBaseUrl,
}: UseMarzipanoProps) {
  const viewerInstanceRef = useRef<any>(null);
  const scenesRef = useRef<
    Record<string, { scene: Marzipano.Scene; data: Scene }>
  >({});
  const hotspotElementsRef = useRef<
    Record<string, Record<string, HTMLElement>>
  >({});

  // التعديل الهندسي: قفل حماية لمنع تداخل الانتقالات عند النقر السريع
  const isTransitioningRef = useRef(false);

  useEffect(() => {
    const viewerElement = viewerRef.current;
    if (!viewerElement || !projectData) return;

    let isMounted = true;
    const viewer = new Marzipano.Viewer(viewerElement);
    viewerInstanceRef.current = viewer;
    const scenes: Record<string, { scene: Marzipano.Scene; data: Scene }> = {};

    // التعديل الهندسي: تنظيف كارت الشاشة (VRAM) من أي مشاهد تم حذفها سابقاً
    Object.keys(scenesRef.current).forEach((oldId) => {
      const stillExists = projectData.scenes.some((s) => s.sceneId === oldId);
      if (!stillExists && scenesRef.current[oldId]?.scene) {
        try {
          scenesRef.current[oldId].scene.destroy();
        } catch (e) {}
      }
    });

    hotspotElementsRef.current = {};

    async function initViewer() {
      if (!projectData) return;

      const metadataMap: Record<string, { width: number; format: string }> = {};

      await Promise.all(
        projectData.scenes.map(async (sceneData) => {
          try {
            const baseUrl = cloudBaseUrl
              ? `${cloudBaseUrl}/tiles/${sceneData.sceneId}`
              : `/tiles/${sceneData.sceneId}`;
            const metaRes = await fetch(`${baseUrl}/metadata.json`);
            if (metaRes.ok) {
              const metaJson = await metaRes.json();
              if (metaJson) {
                metadataMap[sceneData.sceneId] = {
                  width: metaJson.width || 3840,
                  format: metaJson.format || "jpeg",
                };
                return;
              }
            }
          } catch (e) {}
          metadataMap[sceneData.sceneId] = { width: 3840, format: "jpeg" };
        }),
      );

      if (!isMounted) return;

      for (const sceneData of projectData.scenes) {
        if (!isMounted) return;

        const baseUrl = cloudBaseUrl
          ? `${cloudBaseUrl}/tiles/${sceneData.sceneId}`
          : `/tiles/${sceneData.sceneId}`;

        const meta = metadataMap[sceneData.sceneId] || {
          width: 3840,
          format: "jpeg",
        };
        const ext = meta.format.toLowerCase() === "webp" ? "webp" : "jpg";
        const imageUrl = `${baseUrl}/pano.${ext}`;

        const source = Marzipano.ImageUrlSource.fromString(imageUrl);
        const geometry = new Marzipano.EquirectGeometry([
          { width: meta.width },
        ]);

        const view = new Marzipano.RectilinearView({
          yaw: sceneData.initialYaw ?? 0,
          pitch: sceneData.initialPitch ?? 0,
          fov: Math.PI / 2,
        });

        const scene = viewer.createScene({ source, geometry, view });
        scenes[sceneData.sceneId] = { scene, data: sceneData };
      }

      if (!isMounted) return;
      scenesRef.current = scenes;

      projectData.scenes.forEach((sceneData: Scene) => {
        if (!scenes[sceneData.sceneId]) return;

        const currentSceneObj = scenes[sceneData.sceneId].scene;

        if (!hotspotElementsRef.current[sceneData.sceneId])
          hotspotElementsRef.current[sceneData.sceneId] = {};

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
          let currentYaw = hotspot.yaw;
          let currentPitch = hotspot.pitch;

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

          const hotspotVisual = document.createElement("div");
          hotspotVisual.className = "hotspot-visual";
          hotspotVisual.style.cursor = isEditMode ? "grab" : "pointer";
          hotspotVisual.title = label;

          const initialScale = calculateScale(currentPitch);
          hotspotVisual.style.setProperty(
            "--depth-scale",
            initialScale.toString(),
          );

          const tooltip = document.createElement("div");
          tooltip.className = "hs-tooltip";
          if (type === "3d-blur" || type === "polygon-blur") {
            tooltip.style.display = "none";
          } else {
            tooltip.style.display = label ? "block" : "none";
            tooltip.innerHTML = `<span class="hs-tooltip-text">${label}</span><div class="hs-tooltip-arrow"></div>`;
          }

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
              yaw: currentYaw,
              pitch: currentPitch,
            });

          // دالة تنفيذ الانتقال الآمنة الموحدة
          const triggerSafeTransition = () => {
            if (type === "3d-blur" || type === "polygon-blur") return;

            if (type === "rich-info") {
              window.dispatchEvent(
                new CustomEvent("hotspot:show-info", { detail: hotspot }),
              );
              return;
            }

            // فحص قفل الانتقال لمنع تداخل الحركات
            if (isTransitioningRef.current) return;

            const target = scenes[hotspot.targetSceneId];
            if (target) {
              const currentView = viewer.view();
              if (currentView) {
                isTransitioningRef.current = true;
                let newTargetYaw = currentView.yaw();
                if (
                  sceneData.northOffset !== undefined &&
                  target.data.northOffset !== undefined
                ) {
                  newTargetYaw =
                    currentYaw +
                    sceneData.northOffset -
                    target.data.northOffset;
                }

                viewer.lookTo(
                  {
                    yaw: currentYaw,
                    pitch: currentPitch,
                    fov: currentView.fov() * 0.6,
                  },
                  { duration: 700 },
                );

                setTimeout(() => {
                  target.scene.view().setParameters({
                    yaw: newTargetYaw,
                    pitch: currentView.pitch(),
                    fov: Math.PI / 2,
                  });
                  target.scene.switchTo({ transitionDuration: 1500 });
                  setCurrentSceneId(hotspot.targetSceneId);

                  // تحرير القفل بعد انتهاء الـ cross-fade بالكامل
                  setTimeout(() => {
                    isTransitioningRef.current = false;
                  }, 1500);
                }, 400);
              }
            }
          };

          if (isEditMode) {
            hotspotVisual.addEventListener("contextmenu", (e) => {
              e.preventDefault();
              e.stopPropagation();
              setEditingHotspot({
                sourceSceneId: sceneData.sceneId,
                targetSceneId: hotspot.targetSceneId,
                yaw: currentYaw,
                pitch: currentPitch,
                type: type as HotspotType,
                customImageUrl: hotspot.customImageUrl || "",
                opacity,
                rotation,
                width,
                height,
                borderRadius,
                label,
                infoTitle: hotspot.infoTitle,
                infoDescription: hotspot.infoDescription,
                infoImage: hotspot.infoImage,
                infoLink: hotspot.infoLink,
                domElement: hotspotVisual,
                originalHotspotRef: hotspot,
              });
            });

            let isDragging = false;
            let startX = 0;
            let startY = 0;

            hotspotVisual.addEventListener("mousedown", (e) => {
              if (e.button !== 0) return;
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
                if (Math.abs(dx) > 3 || Math.abs(dy) > 3) isDragging = true;

                if (isDragging) {
                  const view = viewer.view();
                  if (!view) return;
                  const rect = viewerElement.getBoundingClientRect();
                  const coords = view.screenToCoordinates({
                    x: moveEvent.clientX - rect.left,
                    y: moveEvent.clientY - rect.top,
                  });
                  if (coords) hs.setPosition(coords);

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
                    const finalScale = calculateScale(coords.pitch);
                    hotspotVisual.style.setProperty(
                      "--depth-scale",
                      finalScale.toString(),
                    );
                    hotspotVisual.style.cursor = "grab";

                    fetch("/api/update-hotspot", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        sourceSceneId: sceneData.sceneId,
                        targetSceneId: hotspot.targetSceneId,
                        yaw: currentYaw,
                        pitch: currentPitch,
                        newYaw: coords.yaw,
                        newPitch: coords.pitch,
                      }),
                    })
                      .then((res) => (res.ok ? res.json() : { success: false }))
                      .then((data) => {
                        if (data.success) {
                          currentYaw = coords.yaw;
                          currentPitch = coords.pitch;
                        }
                      });
                  }
                } else {
                  hotspotVisual.style.cursor = "grab";
                  triggerSafeTransition();
                }
              };

              window.addEventListener("mousemove", onMouseMove);
              window.addEventListener("mouseup", onMouseUp);
            });
          } else {
            hotspotVisual.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerSafeTransition();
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
          hasLandedRef.current = true;
          const targetScene = scenes[sceneToLoad].scene;

          if (isEditMode) {
            targetScene.switchTo();
            setCurrentSceneId(sceneToLoad);
            setIsLanding(false);
          } else {
            const view = targetScene.view();
            view.setParameters({ pitch: -Math.PI / 2, fov: Math.PI * 0.75 });
            targetScene.switchTo();
            setCurrentSceneId(sceneToLoad);

            // التعديل الهندسي: مراقبة تدخل العميل لفسخ التوجيه القسري فوراً
            let userIntervened = false;
            const cancelOverride = () => {
              userIntervened = true;
            };
            viewerElement.addEventListener("mousedown", cancelOverride, {
              once: true,
            });
            viewerElement.addEventListener("touchstart", cancelOverride, {
              once: true,
            });
            viewerElement.addEventListener("wheel", cancelOverride, {
              once: true,
            });

            setTimeout(() => {
              setIsLanding(false);
              setTimeout(() => {
                if (!userIntervened && isMounted) {
                  viewer.lookTo(
                    {
                      pitch: scenes[sceneToLoad].data.initialPitch ?? 0,
                      yaw: scenes[sceneToLoad].data.initialYaw ?? 0,
                      fov: Math.PI / 2,
                    },
                    { duration: 2500 },
                  );
                }
              }, 200);
            }, 1500);
          }
        } else {
          scenes[sceneToLoad].scene.switchTo();
          setCurrentSceneId(sceneToLoad);
        }
      }
    }

    initViewer();

    return () => {
      isMounted = false;
      viewer.destroy();
    };
  }, [projectData, isEditMode, cloudBaseUrl]);

  return { viewerInstanceRef, scenesRef, hotspotElementsRef };
}
