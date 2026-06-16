import React from "react";
import type { EditingHotspot, ProjectData, Scene } from "./project";
import { getHotspotStyle } from "./hotspot";

interface HotspotControlsProps {
  editingHotspot: EditingHotspot;
  setEditingHotspot: React.Dispatch<
    React.SetStateAction<EditingHotspot | null>
  >;
  projectData: ProjectData;
  menuPos: { x: number; y: number };
  setMenuPos: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  availableIcons: string[];
  handleSaveEdit: () => void;
  handleDeleteHotspot: () => void;
}

export default function HotspotControls({
  editingHotspot,
  setEditingHotspot,
  projectData,
  menuPos,
  setMenuPos,
  availableIcons,
  handleSaveEdit,
  handleDeleteHotspot,
}: HotspotControlsProps) {
  return (
    <div
      style={{
        position: "fixed",
        top: menuPos.y,
        left: menuPos.x,
        zIndex: 9999,
      }}
    >
      <div
        style={{
          background: "rgba(30,30,30,0.95)",
          padding: "24px",
          borderRadius: "12px",
          width: "360px",
          boxShadow: "0 10px 40px rgba(0,0,0,0.8)",
          color: "white",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          border: "1px solid #444",
          fontFamily: "system-ui, sans-serif",
          backdropFilter: "blur(10px)",
        }}
      >
        <h3
          onMouseDown={(e) => {
            const startX = e.clientX - menuPos.x;
            const startY = e.clientY - menuPos.y;
            const onMouseMove = (moveEvent: MouseEvent) =>
              setMenuPos({
                x: moveEvent.clientX - startX,
                y: moveEvent.clientY - startY,
              });
            const onMouseUp = () => {
              window.removeEventListener("mousemove", onMouseMove);
              window.removeEventListener("mouseup", onMouseUp);
              setMenuPos((prev) => {
                localStorage.setItem("360_last_menu_pos", JSON.stringify(prev));
                return prev;
              });
            };
            window.addEventListener("mousemove", onMouseMove);
            window.addEventListener("mouseup", onMouseUp);
          }}
          style={{
            margin: 0,
            borderBottom: "1px solid #444",
            paddingBottom: "12px",
            fontSize: "18px",
            textAlign: "center",
            cursor: "move",
            userSelect: "none",
            background: "rgba(0,0,0,0.3)",
            borderRadius: "6px",
          }}
          title="اسحب من هنا لتحريك القائمة"
        >
          تخصيص النقطة التفاعلية
        </h3>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            maxHeight: "60vh",
            overflowY: "auto",
            paddingRight: "4px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <label
              style={{
                fontSize: "14px",
                color: "#aaa",
                fontWeight: "bold",
              }}
            >
              الأشكال الأساسية المبنية في الكود:
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px",
              }}
            >
              {[
                { id: "ground-radar", label: "رادار أرضي" },
                { id: "orb", label: "كرة زجاجية" },
                { id: "map-pin", label: "دبوس" },
                { id: "arrow", label: "سهم عائم" },
                { id: "3d-arrow", label: "سهم ثلاثي الأبعاد" },
                { id: "3d-blur", label: "مربع تشويش (Blur)" },
              ].map((shape) => (
                <button
                  key={shape.id}
                  onClick={() => {
                    setEditingHotspot({
                      ...editingHotspot,
                      type: shape.id as any,
                      customImageUrl: "",
                    });
                    const iconContainer =
                      editingHotspot.domElement.querySelector(
                        ".hs-icon-container",
                      );
                    if (iconContainer)
                      iconContainer.innerHTML = getHotspotStyle(
                        shape.id,
                        "",
                        editingHotspot.opacity,
                        editingHotspot.rotation,
                        editingHotspot.width,
                        editingHotspot.height,
                      );
                  }}
                  style={{
                    padding: "8px",
                    background:
                      editingHotspot.type === shape.id &&
                      !editingHotspot.customImageUrl
                        ? "#0078ff"
                        : "#2a2a2a",
                    color: "white",
                    border: "1px solid #444",
                    borderRadius: "6px",
                    cursor: "pointer",
                    fontSize: "13px",
                    transition: "background 0.2s",
                  }}
                >
                  {shape.label}
                </button>
              ))}
            </div>
          </div>

          {editingHotspot.type !== "3d-blur" && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginTop: "8px",
              }}
            >
              <label
                style={{
                  fontSize: "14px",
                  color: "#aaa",
                  fontWeight: "bold",
                }}
              >
                الأيقونات المخصصة (من مجلد public/icons):
              </label>
              {availableIcons.length > 0 ? (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px",
                    background: "#222",
                    padding: "12px",
                    borderRadius: "6px",
                    border: "1px solid #333",
                  }}
                >
                  {availableIcons.map((iconUrl) => (
                    <div
                      key={iconUrl}
                      onClick={() => {
                        setEditingHotspot({
                          ...editingHotspot,
                          type: "custom-image",
                          customImageUrl: iconUrl,
                        });
                        const iconContainer =
                          editingHotspot.domElement.querySelector(
                            ".hs-icon-container",
                          );
                        if (iconContainer)
                          iconContainer.innerHTML = getHotspotStyle(
                            "custom-image",
                            iconUrl,
                            editingHotspot.opacity,
                            editingHotspot.rotation,
                            editingHotspot.width,
                            editingHotspot.height,
                          );
                      }}
                      style={{
                        width: "48px",
                        height: "48px",
                        borderRadius: "6px",
                        border:
                          editingHotspot.customImageUrl === iconUrl
                            ? "2px solid #0078ff"
                            : "2px solid transparent",
                        background: "#333",
                        padding: "4px",
                        cursor: "pointer",
                        transition: "border 0.2s",
                      }}
                      title={iconUrl.replace("/icons/", "")}
                    >
                      <img
                        src={iconUrl}
                        alt="icon"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "contain",
                        }}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    background: "#222",
                    padding: "16px",
                    borderRadius: "6px",
                    border: "1px dashed #555",
                    color: "#888",
                    fontSize: "13px",
                    textAlign: "center",
                    lineHeight: "1.6",
                  }}
                >
                  لم يتم العثور على أيقونات هنا.
                  <br />
                  قم بإنشاء مجلد باسم <b>icons</b> داخل مجلد <b>public</b>
                  <br />
                  وضع صورك بداخله لتظهر هنا تلقائياً للاختيار منها.
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              marginTop: "8px",
            }}
          >
            <label
              style={{
                fontSize: "14px",
                color: "#aaa",
                fontWeight: "bold",
              }}
            >
              الشفافية (Opacity):
            </label>
            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                value={editingHotspot.opacity || 1}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  const newOp = isNaN(val) ? 1 : val;
                  setEditingHotspot({ ...editingHotspot, opacity: newOp });
                  const iconContainer =
                    editingHotspot.domElement.querySelector(
                      ".hs-icon-container",
                    );
                  if (iconContainer)
                    iconContainer.innerHTML = getHotspotStyle(
                      editingHotspot.type,
                      editingHotspot.customImageUrl,
                      newOp,
                      editingHotspot.rotation,
                      editingHotspot.width,
                      editingHotspot.height,
                    );
                }}
                style={{ flex: 1, cursor: "pointer" }}
              />
              <input
                type="number"
                min="0.1"
                max="1"
                step="0.1"
                value={editingHotspot.opacity || 1}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  const newOp = isNaN(val) ? 1 : val;
                  setEditingHotspot({ ...editingHotspot, opacity: newOp });
                  const iconContainer =
                    editingHotspot.domElement.querySelector(
                      ".hs-icon-container",
                    );
                  if (iconContainer)
                    iconContainer.innerHTML = getHotspotStyle(
                      editingHotspot.type,
                      editingHotspot.customImageUrl,
                      newOp,
                      editingHotspot.rotation,
                      editingHotspot.width,
                      editingHotspot.height,
                    );
                }}
                style={{
                  width: "60px",
                  padding: "4px",
                  background: "#333",
                  color: "white",
                  border: "1px solid #555",
                  borderRadius: "4px",
                  textAlign: "center",
                }}
              />
            </div>
          </div>

          {editingHotspot.type !== "3d-blur" && (
            <>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  marginTop: "8px",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "#aaa",
                    fontWeight: "bold",
                  }}
                >
                  اتجاه السهم (Rotation):
                </label>
                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div
                    onMouseDown={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const centerX = rect.left + rect.width / 2;
                      const centerY = rect.top + rect.height / 2;
                      const onMouseMove = (moveEvent: MouseEvent) => {
                        const dx = moveEvent.clientX - centerX;
                        const dy = moveEvent.clientY - centerY;
                        let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
                        if (angle < 0) angle += 360;
                        const newRot = Math.round(angle);
                        setEditingHotspot((prev: any) => ({
                          ...prev,
                          rotation: newRot,
                        }));
                        const iconContainer =
                          editingHotspot.domElement.querySelector(
                            ".hs-icon-container",
                          );
                        if (iconContainer)
                          iconContainer.innerHTML = getHotspotStyle(
                            editingHotspot.type,
                            editingHotspot.customImageUrl,
                            editingHotspot.opacity,
                            newRot,
                            editingHotspot.width,
                            editingHotspot.height,
                          );
                      };
                      const onMouseUp = () => {
                        window.removeEventListener("mousemove", onMouseMove);
                        window.removeEventListener("mouseup", onMouseUp);
                      };
                      window.addEventListener("mousemove", onMouseMove);
                      window.addEventListener("mouseup", onMouseUp);
                    }}
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "50%",
                      background: "#222",
                      border: "2px solid #555",
                      position: "relative",
                      cursor: "grab",
                      boxShadow: "inset 0 0 10px rgba(0,0,0,0.8)",
                      flexShrink: 0,
                    }}
                    title="اسحب الدائرة لتغيير الاتجاه"
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        width: "2px",
                        height: "18px",
                        background: "#00ffcc",
                        transformOrigin: "top center",
                        transform: `rotate(${editingHotspot.rotation || 0}deg) translate(-50%, -100%)`,
                        borderRadius: "2px",
                      }}
                    ></div>
                    <div
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        width: "6px",
                        height: "6px",
                        background: "white",
                        borderRadius: "50%",
                        transform: "translate(-50%, -50%)",
                      }}
                    ></div>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    step="1"
                    value={editingHotspot.rotation || 0}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      const newRot = isNaN(val) ? 0 : val;
                      setEditingHotspot({
                        ...editingHotspot,
                        rotation: newRot,
                      });
                      const iconContainer =
                        editingHotspot.domElement.querySelector(
                          ".hs-icon-container",
                        );
                      if (iconContainer)
                        iconContainer.innerHTML = getHotspotStyle(
                          editingHotspot.type,
                          editingHotspot.customImageUrl,
                          editingHotspot.opacity,
                          newRot,
                          editingHotspot.width,
                          editingHotspot.height,
                        );
                    }}
                    style={{ flex: 1, cursor: "pointer" }}
                  />
                  <input
                    type="number"
                    min="0"
                    max="360"
                    step="1"
                    value={editingHotspot.rotation || 0}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      const newRot = isNaN(val) ? 0 : val;
                      setEditingHotspot({
                        ...editingHotspot,
                        rotation: newRot,
                      });
                      const iconContainer =
                        editingHotspot.domElement.querySelector(
                          ".hs-icon-container",
                        );
                      if (iconContainer)
                        iconContainer.innerHTML = getHotspotStyle(
                          editingHotspot.type,
                          editingHotspot.customImageUrl,
                          editingHotspot.opacity,
                          newRot,
                          editingHotspot.width,
                          editingHotspot.height,
                        );
                    }}
                    style={{
                      width: "55px",
                      padding: "4px",
                      background: "#333",
                      color: "white",
                      border: "1px solid #555",
                      borderRadius: "4px",
                      textAlign: "center",
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  marginTop: "8px",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "#aaa",
                    fontWeight: "bold",
                  }}
                >
                  اسم الغرفة (يظهر عند الوقوف بالماوس):
                </label>
                <input
                  type="text"
                  placeholder="مثال: المطبخ، الصالة..."
                  value={editingHotspot.label || ""}
                  onChange={(e) =>
                    setEditingHotspot({
                      ...editingHotspot,
                      label: e.target.value,
                    })
                  }
                  style={{
                    width: "100%",
                    padding: "10px",
                    background: "#2a2a2a",
                    color: "white",
                    border: "1px solid #444",
                    borderRadius: "6px",
                    outline: "none",
                    fontSize: "14px",
                  }}
                />
              </div>
            </>
          )}

          {editingHotspot.type === "3d-blur" && (
            <>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  marginTop: "8px",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "#aaa",
                    fontWeight: "bold",
                  }}
                >
                  العرض (Width):
                </label>
                <div
                  style={{ display: "flex", gap: "12px", alignItems: "center" }}
                >
                  <input
                    type="range"
                    min="50"
                    max="600"
                    step="10"
                    value={editingHotspot.width || 100}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setEditingHotspot({ ...editingHotspot, width: val });
                      const iconContainer =
                        editingHotspot.domElement.querySelector(
                          ".hs-icon-container",
                        );
                      if (iconContainer)
                        iconContainer.innerHTML = getHotspotStyle(
                          editingHotspot.type,
                          editingHotspot.customImageUrl,
                          editingHotspot.opacity,
                          editingHotspot.rotation,
                          val,
                          editingHotspot.height,
                        );
                    }}
                    style={{ flex: 1, cursor: "pointer" }}
                  />
                  <span
                    style={{
                      width: "40px",
                      textAlign: "center",
                      fontSize: "13px",
                    }}
                  >
                    {editingHotspot.width || 100}px
                  </span>
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  marginTop: "8px",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "#aaa",
                    fontWeight: "bold",
                  }}
                >
                  الطول (Height):
                </label>
                <div
                  style={{ display: "flex", gap: "12px", alignItems: "center" }}
                >
                  <input
                    type="range"
                    min="50"
                    max="600"
                    step="10"
                    value={editingHotspot.height || 100}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setEditingHotspot({ ...editingHotspot, height: val });
                      const iconContainer =
                        editingHotspot.domElement.querySelector(
                          ".hs-icon-container",
                        );
                      if (iconContainer)
                        iconContainer.innerHTML = getHotspotStyle(
                          editingHotspot.type,
                          editingHotspot.customImageUrl,
                          editingHotspot.opacity,
                          editingHotspot.rotation,
                          editingHotspot.width,
                          val,
                        );
                    }}
                    style={{ flex: 1, cursor: "pointer" }}
                  />
                  <span
                    style={{
                      width: "40px",
                      textAlign: "center",
                      fontSize: "13px",
                    }}
                  >
                    {editingHotspot.height || 100}px
                  </span>
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  marginTop: "8px",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "#aaa",
                    fontWeight: "bold",
                  }}
                >
                  الشكل (مربع ⟷ دائري):
                </label>
                <div
                  style={{ display: "flex", gap: "12px", alignItems: "center" }}
                >
                  <input
                    type="range"
                    min="0"
                    max="50"
                    step="1"
                    value={editingHotspot.borderRadius || 8}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setEditingHotspot({
                        ...editingHotspot,
                        borderRadius: val,
                      });
                      const iconContainer =
                        editingHotspot.domElement.querySelector(
                          ".hs-icon-container",
                        );
                      if (iconContainer)
                        iconContainer.innerHTML = getHotspotStyle(
                          editingHotspot.type,
                          editingHotspot.customImageUrl,
                          editingHotspot.opacity,
                          editingHotspot.rotation,
                          editingHotspot.width,
                          editingHotspot.height,
                          val,
                        );
                    }}
                    style={{ flex: 1, cursor: "pointer" }}
                  />
                  <span
                    style={{
                      width: "40px",
                      textAlign: "center",
                      fontSize: "13px",
                    }}
                  >
                    {editingHotspot.borderRadius || 8}%
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
          <button
            onClick={handleSaveEdit}
            style={{
              flex: 1,
              padding: "12px",
              background: "#0078ff",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "15px",
              transition: "background 0.2s",
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = "#0066cc")}
            onMouseOut={(e) => (e.currentTarget.style.background = "#0078ff")}
          >
            حفظ وتطبيق
          </button>
          <button
            onClick={handleDeleteHotspot}
            style={{
              flex: 1,
              padding: "12px",
              background: "#e74c3c",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "15px",
              transition: "background 0.2s",
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = "#c0392b")}
            onMouseOut={(e) => (e.currentTarget.style.background = "#e74c3c")}
          >
            حذف النقطة
          </button>
          <button
            onClick={() => {
              const iconContainer =
                editingHotspot.domElement.querySelector(".hs-icon-container");
              if (iconContainer) {
                iconContainer.innerHTML = getHotspotStyle(
                  editingHotspot.originalHotspotRef.type || "ground-radar",
                  editingHotspot.originalHotspotRef.customImageUrl || "",
                  editingHotspot.originalHotspotRef.opacity ?? 1,
                  editingHotspot.originalHotspotRef.rotation || 0,
                  editingHotspot.originalHotspotRef.width || 100,
                  editingHotspot.originalHotspotRef.height || 100,
                  editingHotspot.originalHotspotRef.borderRadius || 8,
                );
              }
              setEditingHotspot(null);
            }}
            style={{
              flex: 1,
              padding: "12px",
              background: "transparent",
              color: "#ccc",
              border: "1px solid #555",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "15px",
              transition: "background 0.2s",
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = "#333")}
            onMouseOut={(e) =>
              (e.currentTarget.style.background = "transparent")
            }
          >
            إلغاء
          </button>
        </div>
      </div>

      {editingHotspot.type !== "3d-blur" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            marginTop: "8px",
          }}
        >
          <label
            style={{ fontSize: "14px", color: "#aaa", fontWeight: "bold" }}
          >
            وجهة السهم (الانتقال إلى مشهد):
          </label>
          <select
            value={
              editingHotspot.newTargetSceneId || editingHotspot.targetSceneId
            }
            onChange={(e) =>
              setEditingHotspot({
                ...editingHotspot,
                newTargetSceneId: e.target.value,
              })
            }
            style={{
              width: "100%",
              padding: "10px",
              background: "#2a2a2a",
              color: "white",
              border: "1px solid #444",
              borderRadius: "6px",
              outline: "none",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            {projectData.scenes.map((s: Scene) => (
              <option key={s.sceneId} value={s.sceneId}>
                {s.name || `المشهد ${s.sceneId.split("_").pop()}`}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
