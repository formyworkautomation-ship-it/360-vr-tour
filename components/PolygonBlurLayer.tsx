"use client";

import { useEffect, useRef, useState } from "react";

interface Point {
  yaw: number;
  pitch: number;
}

interface PolygonLayerProps {
  viewerRef: React.MutableRefObject<any>;
  isDrawingMode: boolean;
  onDrawingComplete: (polygon: Point[]) => void;
  savedPolygons: Point[][];
}

export default function PolygonBlurLayer({
  viewerRef,
  isDrawingMode,
  onDrawingComplete,
  savedPolygons,
}: PolygonLayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // نستخدم State فقط للنقاط الثابتة التي ننقر عليها لتحديث زر الحفظ
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);

  // مراجع للـ DOM للتعامل المباشر لتلافي بطء React
  const savedBlurRefs = useRef<(HTMLDivElement | null)[]>([]);
  const drawingBlurRef = useRef<HTMLDivElement>(null);
  const svgGuideRef = useRef<SVGPathElement>(null);
  const svgPointsRef = useRef<SVGGElement>(null);

  const mousePosRef = useRef<{ x: number; y: number } | null>(null);

  // دالة المعالجة المباشرة للـ DOM (تعمل بسرعة الإطار Frame Rate)
  const updateDOMCoordinates = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const view = viewer.view();
    if (!view) return;

    // 1. تحديث المضلعات المحفوظة فورياً
    savedPolygons.forEach((polygon, index) => {
      const el = savedBlurRefs.current[index];
      if (!el) return;
      const screenPoints = polygon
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

    // 2. تحديث المضلع الجاري رسمه والخطوط الإرشادية فورياً
    if (isDrawingMode) {
      const screenPoints = currentPoints
        .map((p) => view.coordinatesToScreen(p))
        .filter(Boolean) as { x: number; y: number }[];

      const allPoints = mousePosRef.current
        ? [...screenPoints, mousePosRef.current]
        : screenPoints;

      // تحديث مساحة التشويش المؤقتة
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

      // تحديث خطوط الـ SVG
      const pathEl = svgGuideRef.current;
      if (pathEl) {
        if (allPoints.length > 0) {
          const d = allPoints
            .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
            .join(" ");
          pathEl.setAttribute("d", d);
        } else {
          pathEl.setAttribute("d", "");
        }
      }

      // تحديث نقاط الـ SVG الحمراء
      const pointsEl = svgPointsRef.current;
      if (pointsEl) {
        pointsEl.innerHTML = screenPoints
          .map(
            (p) =>
              `<circle cx="${p.x}" cy="${p.y}" r="5" fill="#ff0044" stroke="white" stroke-width="2" />`,
          )
          .join("");
      }
    }
  };

  // ربط الدالة بحركة المحرك مباشرة
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    // إجراء تحديث مبدئي
    updateDOMCoordinates();

    viewer.addEventListener("viewChange", updateDOMCoordinates);
    return () => {
      viewer.removeEventListener("viewChange", updateDOMCoordinates);
    };
  });

  // تصفير الأداة عند الإلغاء
  useEffect(() => {
    if (!isDrawingMode) {
      setCurrentPoints([]);
      mousePosRef.current = null;
      if (drawingBlurRef.current) drawingBlurRef.current.style.display = "none";
      if (svgGuideRef.current) svgGuideRef.current.setAttribute("d", "");
      if (svgPointsRef.current) svgPointsRef.current.innerHTML = "";
    }
  }, [isDrawingMode]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawingMode || currentPoints.length === 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    mousePosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    updateDOMCoordinates(); // تحديث فوري بدون إعادة رندر
  };

  const handleContainerClick = (e: React.MouseEvent) => {
    if (!isDrawingMode) return;
    const viewer = viewerRef.current;
    if (!viewer) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const view = viewer.view();
    const coords = view.screenToCoordinates({ x, y });
    if (coords) {
      setCurrentPoints((prev) => {
        const newPts = [...prev, { yaw: coords.yaw, pitch: coords.pitch }];
        // تحديث الماوس لتجنب القفزات
        mousePosRef.current = { x, y };
        return newPts;
      });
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
        zIndex: isDrawingMode ? 9999 : 100,
        cursor: isDrawingMode ? "crosshair" : "default",
      }}
    >
      {/* 1. طبقات التشويش المحفوظة */}
      {savedPolygons.map((_, index) => (
        <div
          key={`blur-${index}`}
          ref={(el) => {
            savedBlurRefs.current[index] = el;
          }}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            backdropFilter: "blur(25px) brightness(0.8)",
            WebkitBackdropFilter: "blur(25px) brightness(0.8)",
            display: "none", // يدار برمجياً
          }}
        />
      ))}

      {/* 2. طبقة التشويش الجاري رسمها */}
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

      {/* 3. شبكة الرسم (خطوط ونقاط) */}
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
        <g ref={svgPointsRef}></g>
      </svg>

      {/* 4. لوحة التحكم العلوية */}
      {isDrawingMode && (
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
              boxShadow: "0 4px 10px rgba(0,0,0,0.5)",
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
                boxShadow: "0 4px 10px rgba(0,0,0,0.5)",
                transition: "transform 0.1s",
              }}
              onMouseOver={(e) =>
                (e.currentTarget.style.transform = "scale(1.05)")
              }
              onMouseOut={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              ✅ حفظ وتطبيق التشويش
            </button>
          )}
        </div>
      )}
    </div>
  );
}
