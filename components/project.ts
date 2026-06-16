export type HotspotType =
  | "ground-radar"
  | "orb"
  | "map-pin"
  | "arrow"
  | "3d-arrow"
  | "3d-blur"
  | "custom-image";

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

// Type for the state when editing a hotspot
export interface EditingHotspot extends Hotspot {
  sourceSceneId: string;
  domElement: HTMLElement;
  originalHotspotRef: Hotspot;
  newTargetSceneId?: string;
}
