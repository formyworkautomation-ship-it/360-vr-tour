"use client";
import React, { useState } from "react";
import type { EditingHotspot, ProjectData, HotspotType } from "./project";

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
  const [isDraggingMenu, setIsDraggingMenu] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isUploading, setIsUploading] = useState(false);

  const onMouseDownMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsDraggingMenu(true);
    setDragOffset({ x: e.clientX - menuPos.x, y: e.clientY - menuPos.y });
  };

  const onMouseMoveMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDraggingMenu) {
      setMenuPos({ x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y });
    }
  };

  const onMouseUpMenu = () => setIsDraggingMenu(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("image", file);

    try {
      const response = await fetch("/api/upload-hotspot-image", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        setEditingHotspot({ ...editingHotspot, infoImage: data.url });
      } else {
        alert(`❌ فشل الرفع: ${data.error}`);
      }
    } catch (error) {
      alert("❌ حدث خطأ في الاتصال بالخادم أثناء رفع الصورة.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        left: menuPos.x,
        top: menuPos.y,
        width: "320px",
        backgroundColor: "rgba(10, 10, 10, 0.95)",
        border: "1px solid #333",
        borderRadius: "12px",
        boxShadow: "0 10px 40px rgba(0,0,0,0.8)",
        zIndex: 100000,
        color: "white",
        fontFamily: "sans-serif",
        backdropFilter: "blur(10px)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
      onMouseMove={onMouseMoveMenu}
      onMouseUp={onMouseUpMenu}
      onMouseLeave={onMouseUpMenu}
    >
      <div
        onMouseDown={onMouseDownMenu}
        style={{
          padding: "12px 16px",
          backgroundColor: "#111",
          borderBottom: "1px solid #222",
          cursor: "grab",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span
          style={{ fontWeight: "bold", fontSize: "14px", color: "#00ffcc" }}
        >
          ⚙️ إعدادات النقطة التفاعلية
        </span>
        <button
          onClick={() => setEditingHotspot(null)}
          style={{
            background: "none",
            border: "none",
            color: "#aaa",
            cursor: "pointer",
            fontSize: "16px",
          }}
        >
          ✕
        </button>
      </div>

      <div
        style={{ padding: "16px", overflowY: "auto", maxHeight: "450px" }}
        className="custom-scrollbar"
      >
        <div style={{ marginBottom: "12px" }}>
          <label
            style={{
              display: "block",
              fontSize: "11px",
              color: "#aaa",
              marginBottom: "4px",
            }}
          >
            نوع النقطة:
          </label>
          <select
            value={editingHotspot.type || "ground-radar"}
            onChange={(e) =>
              setEditingHotspot({
                ...editingHotspot,
                type: e.target.value as HotspotType,
              })
            }
            style={{
              width: "100%",
              padding: "8px",
              backgroundColor: "#000",
              border: "1px solid #333",
              color: "white",
              borderRadius: "6px",
              outline: "none",
            }}
          >
            <option value="ground-radar">رادار أرضي (Ground Radar)</option>
            <option value="orb">نقطة مضيئة (Energy Orb)</option>
            <option value="map-pin">دبوس خريطة (Map Pin)</option>
            <option value="arrow">سهم مسطح (Flat Arrow)</option>
            <option value="3d-arrow">سهم ثلاثي الأبعاد (3D Arrow)</option>
            <option value="custom-image">أيقونة مخصصة (Custom Icon)</option>
            <option value="rich-info">
              نقطة معلومات تفصيلية (Rich Info Modal)
            </option>
          </select>
        </div>

        {/* التعديل الهندسي: إضافة قائمة اختيار ومعاينة الأيقونات المخصصة */}
        {editingHotspot.type === "custom-image" && (
          <div
            style={{
              marginBottom: "12px",
              padding: "12px",
              backgroundColor: "#0a0a0a",
              border: "1px solid rgba(0,255,204,0.3)",
              borderRadius: "8px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h4
              style={{
                color: "#00ffcc",
                fontSize: "12px",
                fontWeight: "bold",
                margin: 0,
                borderBottom: "1px solid #222",
                paddingBottom: "6px",
              }}
            >
              🎨 اختيار الأيقونة المخصصة:
            </h4>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "10px",
                  color: "#888",
                  marginBottom: "4px",
                }}
              >
                اختر شكل من المجلد العام (public/icons):
              </label>
              <select
                value={editingHotspot.customImageUrl || ""}
                onChange={(e) =>
                  setEditingHotspot({
                    ...editingHotspot,
                    customImageUrl: e.target.value,
                  })
                }
                style={{
                  width: "100%",
                  padding: "8px",
                  backgroundColor: "#000",
                  border: "1px solid #333",
                  color: "white",
                  borderRadius: "6px",
                  outline: "none",
                  fontSize: "12px",
                }}
              >
                <option value="">-- اختر أيقونة متاحة --</option>
                {availableIcons.map((iconPath, index) => (
                  <option key={index} value={iconPath}>
                    {iconPath.replace("/icons/", "")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "10px",
                  color: "#888",
                  marginBottom: "4px",
                }}
              >
                أو اكتب مسار / رابط صورة خارجي مباشرة:
              </label>
              <input
                type="text"
                value={editingHotspot.customImageUrl || ""}
                onChange={(e) =>
                  setEditingHotspot({
                    ...editingHotspot,
                    customImageUrl: e.target.value,
                  })
                }
                style={{
                  width: "100%",
                  padding: "6px",
                  backgroundColor: "#000",
                  border: "1px solid #333",
                  color: "white",
                  borderRadius: "4px",
                  fontSize: "12px",
                  outline: "none",
                }}
                placeholder="مثال: /icons/door.png"
              />
            </div>
            {editingHotspot.customImageUrl && (
              <div
                style={{
                  textAlign: "center",
                  marginTop: "4px",
                  padding: "8px",
                  background: "#000",
                  borderRadius: "4px",
                  border: "1px dashed #333",
                }}
              >
                <span
                  style={{
                    fontSize: "10px",
                    color: "#aaa",
                    display: "block",
                    marginBottom: "4px",
                  }}
                >
                  معاينة الشكل:
                </span>
                <img
                  src={editingHotspot.customImageUrl}
                  alt="Icon Preview"
                  style={{
                    maxWidth: "40px",
                    maxHeight: "40px",
                    margin: "0 auto",
                    display: "inline-block",
                  }}
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = "none";
                  }}
                />
              </div>
            )}
          </div>
        )}

        {editingHotspot.type !== "rich-info" &&
          editingHotspot.type !== "polygon-blur" &&
          editingHotspot.type !== "3d-blur" && (
            <div style={{ marginBottom: "12px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "11px",
                  color: "#aaa",
                  marginBottom: "4px",
                }}
              >
                ارتباط بالمشهد:
              </label>
              <select
                value={
                  editingHotspot.newTargetSceneId ||
                  editingHotspot.targetSceneId
                }
                onChange={(e) =>
                  setEditingHotspot({
                    ...editingHotspot,
                    newTargetSceneId: e.target.value,
                  })
                }
                style={{
                  width: "100%",
                  padding: "8px",
                  backgroundColor: "#000",
                  border: "1px solid #333",
                  color: "white",
                  borderRadius: "6px",
                  outline: "none",
                }}
              >
                {projectData.scenes.map((scene) => (
                  <option key={scene.sceneId} value={scene.sceneId}>
                    {scene.name || scene.sceneId}
                  </option>
                ))}
              </select>
            </div>
          )}

        <div style={{ marginBottom: "12px" }}>
          <label
            style={{
              display: "block",
              fontSize: "11px",
              color: "#aaa",
              marginBottom: "4px",
            }}
          >
            عنوان التلميح السريع (Hover Label):
          </label>
          <input
            type="text"
            value={editingHotspot.label || ""}
            onChange={(e) =>
              setEditingHotspot({ ...editingHotspot, label: e.target.value })
            }
            style={{
              width: "100%",
              padding: "8px",
              backgroundColor: "#000",
              border: "1px solid #333",
              color: "white",
              borderRadius: "6px",
              outline: "none",
            }}
            placeholder="مثال: مدخل الصالة، أو تفاصيل الرخام..."
          />
        </div>

        {editingHotspot.type === "rich-info" && (
          <div
            style={{
              marginTop: "16px",
              padding: "12px",
              backgroundColor: "#0a0a0a",
              border: "1px solid rgba(0,255,204,0.3)",
              borderRadius: "8px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <h4
              style={{
                color: "#00ffcc",
                fontSize: "12px",
                fontWeight: "bold",
                margin: 0,
                borderBottom: "1px solid #222",
                paddingBottom: "6px",
              }}
            >
              محتوى النافذة الزجاجية التفصيلية:
            </h4>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "10px",
                  color: "#888",
                  marginBottom: "4px",
                }}
              >
                العنوان الرئيسي (Modal Title)
              </label>
              <input
                type="text"
                value={editingHotspot.infoTitle || ""}
                onChange={(e) =>
                  setEditingHotspot({
                    ...editingHotspot,
                    infoTitle: e.target.value,
                  })
                }
                style={{
                  width: "100%",
                  padding: "6px",
                  backgroundColor: "#000",
                  border: "1px solid #333",
                  color: "white",
                  borderRadius: "4px",
                  fontSize: "12px",
                  outline: "none",
                }}
                placeholder="مثال: مواصفات الرخام"
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "10px",
                  color: "#888",
                  marginBottom: "4px",
                }}
              >
                الوصف التفصيلي (Description)
              </label>
              <textarea
                value={editingHotspot.infoDescription || ""}
                onChange={(e) =>
                  setEditingHotspot({
                    ...editingHotspot,
                    infoDescription: e.target.value,
                  })
                }
                style={{
                  width: "100%",
                  padding: "6px",
                  backgroundColor: "#000",
                  border: "1px solid #333",
                  color: "white",
                  borderRadius: "4px",
                  fontSize: "12px",
                  minHeight: "60px",
                  resize: "vertical",
                  outline: "none",
                }}
                placeholder="التفاصيل الهندسية هنا..."
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "10px",
                  color: "#888",
                  marginBottom: "4px",
                }}
              >
                صورة توضيحية (رفع محلي أو مسار)
              </label>
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text"
                  value={editingHotspot.infoImage || ""}
                  onChange={(e) =>
                    setEditingHotspot({
                      ...editingHotspot,
                      infoImage: e.target.value,
                    })
                  }
                  style={{
                    flex: 1,
                    padding: "6px",
                    backgroundColor: "#000",
                    border: "1px solid #333",
                    color: "white",
                    borderRadius: "4px",
                    fontSize: "12px",
                    outline: "none",
                  }}
                  placeholder="/uploads/hotspots/..."
                />
                <label
                  style={{
                    cursor: "pointer",
                    backgroundColor: "#222",
                    color: "#00ffcc",
                    border: "1px solid #333",
                    padding: "0 10px",
                    borderRadius: "4px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: "12px",
                    fontWeight: "bold",
                    opacity: isUploading ? 0.5 : 1,
                  }}
                  title="رفع صورة من الجهاز"
                >
                  {isUploading ? "⏳..." : "رفع 📂"}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={handleImageUpload}
                    disabled={isUploading}
                  />
                </label>
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "10px",
                  color: "#888",
                  marginBottom: "4px",
                }}
              >
                رابط خارجي للمزيد (External Link)
              </label>
              <input
                type="text"
                value={editingHotspot.infoLink || ""}
                onChange={(e) =>
                  setEditingHotspot({
                    ...editingHotspot,
                    infoLink: e.target.value,
                  })
                }
                style={{
                  width: "100%",
                  padding: "6px",
                  backgroundColor: "#000",
                  border: "1px solid #333",
                  color: "white",
                  borderRadius: "4px",
                  fontSize: "12px",
                  outline: "none",
                }}
                placeholder="https://"
              />
            </div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            gap: "10px",
            marginBottom: "12px",
            marginTop: "12px",
          }}
        >
          <div style={{ flex: 1 }}>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                color: "#aaa",
                marginBottom: "4px",
              }}
            >
              حجم النقطة:
            </label>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={editingHotspot.opacity || 1}
              onChange={(e) =>
                setEditingHotspot({
                  ...editingHotspot,
                  opacity: parseFloat(e.target.value),
                })
              }
              style={{ width: "100%" }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                color: "#aaa",
                marginBottom: "4px",
              }}
            >
              الدوران:
            </label>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={editingHotspot.rotation || 0}
              onChange={(e) =>
                setEditingHotspot({
                  ...editingHotspot,
                  rotation: parseInt(e.target.value),
                })
              }
              style={{ width: "100%" }}
            />
          </div>
        </div>
      </div>

      <div
        style={{
          padding: "12px 16px",
          backgroundColor: "#111",
          borderTop: "1px solid #222",
          display: "flex",
          gap: "10px",
        }}
      >
        <button
          onClick={handleSaveEdit}
          style={{
            flex: 1,
            backgroundColor: "#00ffcc",
            color: "#000",
            border: "none",
            padding: "8px",
            borderRadius: "6px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          حفظ التعديلات
        </button>
        <button
          onClick={handleDeleteHotspot}
          style={{
            backgroundColor: "#ff0044",
            color: "#fff",
            border: "none",
            padding: "8px 12px",
            borderRadius: "6px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
          title="حذف هذه النقطة"
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
