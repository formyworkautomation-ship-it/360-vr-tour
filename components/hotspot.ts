export const getHotspotStyle = (
  type: string,
  customImageUrl?: string,
  opacity: number = 1,
  rotation: number = 0,
  width: number = 100,
  height: number = 100,
  borderRadius: number = 8,
) => {
  if (type === "custom-image" && customImageUrl) {
    return `
      <div style="position: relative; width: 55px; height: 55px; border-radius: 50%; overflow: hidden; box-shadow: 0 4px 15px rgba(255,255,255,0.15); border: 2px solid white; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; opacity: ${opacity}; transform: rotate(${rotation}deg); transition: transform 0.2s;">
        <img src="${customImageUrl}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.style.display='none'" />
      </div>
    `;
  }
  switch (type) {
    case "rich-info":
      return `
        <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; opacity: ${opacity}; transform: rotate(${rotation}deg); transition: transform 0.2s;">
          <div style="position: absolute; width: 100%; height: 100%; background: rgba(0, 255, 204, 0.3); border-radius: 50%; animation: pulse-animation 2s infinite;"></div>
          <div style="position: relative; background: rgba(0,0,0,0.8); width: 34px; height: 34px; border-radius: 50%; border: 2px solid #00ffcc; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 15px rgba(0,255,204,0.4);">
            <span style="color: #00ffcc; font-family: serif; font-weight: bold; font-size: 20px; font-style: italic; line-height: 1;">i</span>
          </div>
        </div>
      `;
    case "ground-radar":
      return `
        <div class="hs-ground-radar" style="opacity: ${opacity};">
          <div class="ring"></div>
          <div class="ring"></div>
          <div class="core"></div>
        </div>
      `;
    case "orb":
      return `
        <div class="hs-orb" style="opacity: ${opacity};">
           <div class="orb-ring"></div>
           <div class="orb-core"></div>
        </div>
      `;
    case "map-pin":
      return `
        <div class="hs-map-pin" style="opacity: ${opacity};">
          <div class="pin"></div>
          <div class="pulse"></div>
        </div>
      `;
    case "3d-arrow":
      return `
        <div class="hs-3d-arrow" style="opacity: ${opacity}; transform: rotate(${rotation}deg); transition: transform 0.2s;">
          <div class="arrow-body"></div>
        </div>
      `;
    case "3d-blur":
      return `
        <div style="width: ${width}px; height: ${height}px; backdrop-filter: blur(15px); background: rgba(255, 255, 255, 0.05); border-radius: ${borderRadius}%; border: 2px dashed rgba(255, 255, 255, 0.5); transform: rotate(${rotation}deg); opacity: ${opacity}; box-shadow: inset 0 0 20px rgba(0,0,0,0.1);"></div>
      `;
    case "arrow":
    default:
      return `
        <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; opacity: ${opacity}; transform: rotate(${rotation}deg); transition: transform 0.2s;">
          <div style="position: absolute; width: 100%; height: 100%; background: rgba(255, 255, 255, 0.5); border-radius: 50%; animation: pulse-animation 2s infinite;"></div>
          <div style="position: relative; background: rgba(0,0,0,0.6); width: 36px; height: 36px; border-radius: 50%; border: 2px solid white; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px); box-shadow: 0 4px 10px rgba(0,0,0,0.5);">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="white" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </div>
        </div>
      `;
  }
};

export const calculateScale = (pitch: number) => {
  const absPitch = Math.abs(pitch);
  const ratio = Math.min(1, absPitch / (Math.PI / 2));
  const minScale = 0.65;
  const maxScale = 2.5;
  return minScale + (maxScale - minScale) * Math.pow(ratio, 1.8);
};
