"use client";

import { useEffect, useRef, useState, useCallback } from "react";

export interface Point {
  yaw: number;
  pitch: number;
}

export interface PolygonData {
  targetSceneId: string;
  yaw: number;
  pitch: number;
  points: Point[];
}

interface PolygonLayerProps {
  viewerRef: React.MutableRefObject<any>;
  isDrawingMode: boolean;
  onDrawingComplete: (polygon: Point[]) => void;
  savedPolygons: PolygonData[];
  isEditMode: boolean;
  onDeletePolygon: (targetSceneId: string, yaw: number, pitch: number) => void;
  onUpdatePolygon: (
    targetSceneId: string,
    yaw: number,
    pitch: number,
    newPoints: Point[],
  ) => void;
}

export default function PolygonBlurLayer({
  viewerRef,
  isDrawingMode,
  onDrawingComplete,
  savedPolygons,
  isEditMode,
  onDeletePolygon,
  onUpdatePolygon,
}: PolygonLayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [editingPolygon, setEditingPolygon] = useState<PolygonData | null>(
    null,
  );

  const savedBlurRefs = useRef<(HTMLDivElement | null)[]>([]);
  const drawingBlurRef = useRef<HTMLDivElement>(null);
  const svgGuideRef = useRef<SVGPathElement>(null);

  const mousePosRef = useRef<{ x: number; y: number } | null>(null);

  // التعديل الهندسي الصارم: تثبيت دالة الحسابات في الذاكرة لمنع إعادة إنشائها مع كل إطار رسم
  const updateDOMCoordinates = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const view = viewer.view();
    if (!view) return;

    // 1. رسم المساحات المحفوظة (وإخفاء المساحة الجاري تعديلها حالياً)
    savedPolygons.forEach((polygon, index) => {
      const el = savedBlurRefs.current[index];
      if (!el) return;

      if (
        editingPolygon &&
        editingPolygon.targetSceneId === polygon.targetSceneId
      ) {
        el.style.display = "none";
        return;
      }

      const screenPoints = polygon.points
        .map((p) => view.coordinatesToScreen(p))
        .filter(Boolean) as { x: number; y: number }[];

      if (screenPoints.length >= 3) {
        const clipPath = `polygon(${screenPoints.map((p) => `${p.x}px ${p.y}px`).join(", ")})`;
        el.style.clipPath = clipPath;
        el.style.WebkitClipPath = clipPath;
        el.style.display = "block";
      } else {
        el.style.display = "none";
      }
    });

    // 2. رسم المساحة النشطة (سواء رسم جديد أو تعديل مساحة سابقة)
    const activePoints = editingPolygon ? editingPolygon.points : currentPoints;

    if (activePoints.length > 0 || isDrawingMode) {
      const screenPoints = activePoints
        .map((p) => view.coordinatesToScreen(p))
        .filter(Boolean) as { x: number; y: number }[];

      const allPoints =
        isDrawingMode && mousePosRef.current && !editingPolygon
          ? [...screenPoints, mousePosRef.current]
          : screenPoints;

      const drawingEl = drawingBlurRef.current;
      if (drawingEl) {
        if (allPoints.length >= 3) {
          const clipPath = `polygon(${allPoints.map((p) => `${p.x}px ${p.y}px`).join(", ")})`;
          drawingEl.style.clipPath = clipPath;
          drawingEl.style.WebkitClipPath = clipPath;
          drawingEl.style.display = "block";
        } else {
          drawingEl.style.display = "none";
        }
      }

      const pathEl = svgGuideRef.current;
      if (pathEl) {
        if (allPoints.length > 0) {
          const d = allPoints
            .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
            .join(" ");
          pathEl.setAttribute("d", d + (editingPolygon ? " Z" : "")); // إغلاق المضلع في حالة التعديل
        } else {
          pathEl.setAttribute("d", "");
        }
      }
    } else {
      if (drawingBlurRef.current) drawingBlurRef.current.style.display = "none";
      if (svgGuideRef.current) svgGuideRef.current.setAttribute("d", "");
    }
  }, [viewerRef, savedPolygons, editingPolygon, currentPoints, isDrawingMode]);

  // التعديل الهندسي الصارم: ربط الحدث مرة واحدة فقط وربطه بالاعتماديات الحقيقية لوقف نزيف الذاكرة
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    updateDOMCoordinates();
    viewer.addEventListener("viewChange", updateDOMCoordinates);

    return () => {
      viewer.removeEventListener("viewChange", updateDOMCoordinates);
    };
  }, [updateDOMCoordinates, viewerRef]);

  useEffect(() => {
    if (!isDrawingMode && !editingPolygon) {
      setCurrentPoints([]);
      mousePosRef.current = null;
      if (drawingBlurRef.current) drawingBlurRef.current.style.display = "none";
      if (svgGuideRef.current) svgGuideRef.current.setAttribute("d", "");
    }
  }, [isDrawingMode, editingPolygon]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawingMode || currentPoints.length === 0 || editingPolygon) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    mousePosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    updateDOMCoordinates();
  };

  const handleContainerClick = (e: React.MouseEvent) => {
    if (!isDrawingMode || editingPolygon) return;
    const viewer = viewerRef.current;
    if (!viewer) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const coords = viewer.view().screenToCoordinates({ x, y });

    if (coords) {
      setCurrentPoints((prev) => [
        ...prev,
        { yaw: coords.yaw, pitch: coords.pitch },
      ]);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleContainerClick}
      onMouseMove={handleMouseMove}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: isDrawingMode ? "auto" : "none",
        zIndex: isDrawingMode || editingPolygon ? 9999 : 100,
        cursor: isDrawingMode ? "crosshair" : "default",
      }}
    >
      {/* 1. مساحات التشويش المحفوظة */}
      {savedPolygons.map((polygon, index) => (
        <div
          key={`blur-${polygon.targetSceneId}`}
          ref={(el) => {
            savedBlurRefs.current[index] = el;
          }}
          onClick={(e) => {
            if (!isEditMode || isDrawingMode) return;
            e.stopPropagation();
            setEditingPolygon(JSON.parse(JSON.stringify(polygon)));
          }}
          onMouseEnter={(e) => {
            if (isEditMode && !editingPolygon && !isDrawingMode) {
              e.currentTarget.style.boxShadow =
                "inset 0 0 0 2px #00ffcc, inset 0 0 20px rgba(0,255,204,0.3)";
              e.currentTarget.style.cursor = "pointer";
            }
          }}
          onMouseLeave={(e) => {
            if (isEditMode) e.currentTarget.style.boxShadow = "none";
          }}
          title={isEditMode ? "اضغط لتعديل أو حذف هذه المساحة" : ""}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: isEditMode && !editingPolygon ? "auto" : "none",
            backdropFilter: "blur(25px) brightness(0.8)",
            WebkitBackdropFilter: "blur(25px) brightness(0.8)",
            display: "none",
            transition: "box-shadow 0.2s",
          }}
        />
      ))}

      {/* 2. المساحة الجاري رسمها أو تعديلها */}
      <div
        ref={drawingBlurRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          backdropFilter: "blur(25px) brightness(0.8)",
          WebkitBackdropFilter: "blur(25px) brightness(0.8)",
          display: "none",
        }}
      />

      {/* 3. شبكة الخطوط والنقاط التفاعلية */}
      <svg
        width="100%"
        height="100%"
        style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
      >
        <path
          ref={svgGuideRef}
          stroke="#00ffcc"
          strokeWidth="2"
          strokeDasharray="4 4"
          fill="transparent"
        />

        {/* رسم النقاط القابلة للسحب أثناء التعديل أو الرسم */}
        {(() => {
          const viewer = viewerRef.current;
          if (!viewer) return null;
          const view = viewer.view();
          const activePoints = editingPolygon
            ? editingPolygon.points
            : currentPoints;

          return activePoints.map((p, idx) => {
            const screenP = view.coordinatesToScreen(p);
            if (!screenP) return null;
            return (
              <circle
                key={idx}
                cx={screenP.x}
                cy={screenP.y}
                r={editingPolygon ? "8" : "5"}
                fill={editingPolygon ? "#00ffcc" : "#ff0044"}
                stroke="black"
                strokeWidth="2"
                style={{
                  pointerEvents: "auto",
                  cursor: editingPolygon ? "move" : "default",
                }}
                onMouseDown={(e) => {
                  if (!editingPolygon) return;
                  e.stopPropagation();
                  e.preventDefault();

                  const onMouseMoveWindow = (moveEvent: MouseEvent) => {
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const x = moveEvent.clientX - rect.left;
                    const y = moveEvent.clientY - rect.top;

                    const coords = viewer.view().screenToCoordinates({ x, y });
                    if (coords) {
                      setEditingPolygon((prev) => {
                        if (!prev) return prev;
                        const newPts = [...prev.points];
                        newPts[idx] = { yaw: coords.yaw, pitch: coords.pitch };
                        return { ...prev, points: newPts };
                      });
                    }
                  };

                  const onMouseUpWindow = () => {
                    window.removeEventListener("mousemove", onMouseMoveWindow);
                    window.removeEventListener("mouseup", onMouseUpWindow);
                  };

                  window.addEventListener("mousemove", onMouseMoveWindow);
                  window.addEventListener("mouseup", onMouseUpWindow);
                }}
              />
            );
          });
        })()}
      </svg>

      {/* 4. شريط تحكم الإضافة */}
      {isDrawingMode && !editingPolygon && (
        <div
          style={{
            position: "absolute",
            top: 80,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            gap: "10px",
            pointerEvents: "auto",
            zIndex: 10000,
          }}
        >
          <div
            style={{
              background: "rgba(0,0,0,0.8)",
              color: "#00ffcc",
              padding: "8px 16px",
              borderRadius: "8px",
              fontWeight: "bold",
              fontSize: "14px",
              pointerEvents: "none",
            }}
          >
            حدد حواف الشكل نقطة بنقطة 🖱️
          </div>
          {currentPoints.length >= 3 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDrawingComplete(currentPoints);
                setCurrentPoints([]);
                mousePosRef.current = null;
              }}
              style={{
                background: "#00ffcc",
                color: "black",
                border: "none",
                padding: "8px 16px",
                borderRadius: "8px",
                fontWeight: "bold",
                cursor: "pointer",
              }}
            >
              ✅ حفظ المضلع
            </button>
          )}
        </div>
      )}

      {/* 5. شريط تحكم التعديل */}
      {editingPolygon && (
        <div
          style={{
            position: "absolute",
            top: 80,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            gap: "10px",
            pointerEvents: "auto",
            zIndex: 10000,
            background: "rgba(30,30,30,0.9)",
            padding: "12px",
            borderRadius: "10px",
            border: "1px solid #444",
            boxShadow: "0 10px 30px rgba(0,0,0,0.8)",
          }}
        >
          <div
            style={{
              color: "white",
              padding: "8px 12px",
              fontSize: "14px",
              fontWeight: "bold",
              borderRight: "1px solid #555",
            }}
          >
            إسحب النقاط لتعديل الشكل 🔄
          </div>
          <button
            onClick={() => {
              onUpdatePolygon(
                editingPolygon.targetSceneId,
                editingPolygon.yaw,
                editingPolygon.pitch,
                editingPolygon.points,
              );
              setEditingPolygon(null);
            }}
            style={{
              background: "#0078ff",
              color: "white",
              border: "none",
              padding: "8px 16px",
              borderRadius: "6px",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            💾 تحديث المساحة
          </button>
          <button
            onClick={() => {
              if (window.confirm("حذف هذه المساحة نهائياً؟")) {
                onDeletePolygon(
                  editingPolygon.targetSceneId,
                  editingPolygon.yaw,
                  editingPolygon.pitch,
                );
                setEditingPolygon(null);
              }
            }}
            style={{
              background: "#e74c3c",
              color: "white",
              border: "none",
              padding: "8px 16px",
              borderRadius: "6px",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            🗑️ حذف
          </button>
          <button
            onClick={() => setEditingPolygon(null)}
            style={{
              background: "transparent",
              color: "#ccc",
              border: "1px solid #555",
              padding: "8px 16px",
              borderRadius: "6px",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            إلغاء
          </button>
        </div>
      )}
    </div>
  );
}
