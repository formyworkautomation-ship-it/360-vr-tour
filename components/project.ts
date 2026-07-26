export type HotspotType =
  | "ground-radar"
  | "orb"
  | "map-pin"
  | "arrow"
  | "3d-arrow"
  | "3d-blur"
  | "polygon-blur"
  | "custom-image"
  | "rich-info"; // إضافة النوع الجديد هندسياً

export interface Hotspot {
  targetSceneId: string;
  yaw: number;
  pitch: number;
  type: HotspotType;
  label?: string;
  opacity?: number;
  rotation?: number;
  width?: number;
  height?: number;
  borderRadius?: number;
  customImageUrl?: string;
  distance?: number;
  polygonPoints?: { yaw: number; pitch: number }[];
  // حقول بطاقة المعلومات الزجاجية
  infoTitle?: string;
  infoDescription?: string;
  infoImage?: string;
  infoLink?: string;
}

export interface Scene {
  sceneId: string;
  name: string;
  initialYaw?: number;
  initialPitch?: number;
  northOffset?: number;
  hotspots: Hotspot[];
}

export interface ProjectData {
  scenes: Scene[];
}

export interface EditingHotspot extends Hotspot {
  sourceSceneId: string;
  domElement: HTMLElement;
  originalHotspotRef: Hotspot;
  newTargetSceneId?: string;
}
