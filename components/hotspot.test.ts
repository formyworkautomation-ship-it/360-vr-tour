import { describe, it, expect } from "vitest";
import { getHotspotStyle, calculateScale } from "./hotspot";

describe("getHotspotStyle", () => {
  it("returns custom-image HTML when type is custom-image and URL is provided", () => {
    const result = getHotspotStyle("custom-image", "https://example.com/img.png");
    expect(result).toContain("<img");
    expect(result).toContain('src="https://example.com/img.png"');
    expect(result).toContain("border-radius: 50%");
  });

  it("returns default arrow style when type is custom-image but no URL", () => {
    const result = getHotspotStyle("custom-image");
    expect(result).toContain("svg");
    expect(result).toContain("polyline");
  });

  it("returns ground-radar HTML for ground-radar type", () => {
    const result = getHotspotStyle("ground-radar");
    expect(result).toContain("hs-ground-radar");
    expect(result).toContain("ring");
    expect(result).toContain("core");
  });

  it("returns orb HTML for orb type", () => {
    const result = getHotspotStyle("orb");
    expect(result).toContain("hs-orb");
    expect(result).toContain("orb-ring");
    expect(result).toContain("orb-core");
  });

  it("returns map-pin HTML for map-pin type", () => {
    const result = getHotspotStyle("map-pin");
    expect(result).toContain("hs-map-pin");
    expect(result).toContain("pin");
    expect(result).toContain("pulse");
  });

  it("returns 3d-arrow HTML for 3d-arrow type", () => {
    const result = getHotspotStyle("3d-arrow");
    expect(result).toContain("hs-3d-arrow");
    expect(result).toContain("arrow-body");
  });

  it("returns 3d-blur HTML for 3d-blur type", () => {
    const result = getHotspotStyle("3d-blur");
    expect(result).toContain("backdrop-filter: blur(15px)");
    expect(result).toContain("border: 2px dashed");
  });

  it("returns default arrow for unknown type", () => {
    const result = getHotspotStyle("unknown-type");
    expect(result).toContain("svg");
    expect(result).toContain("polyline");
    expect(result).toContain("pulse-animation");
  });

  it("applies opacity parameter", () => {
    const result = getHotspotStyle("ground-radar", undefined, 0.5);
    expect(result).toContain("opacity: 0.5");
  });

  it("applies rotation parameter for 3d-arrow", () => {
    const result = getHotspotStyle("3d-arrow", undefined, 1, 45);
    expect(result).toContain("rotate(45deg)");
  });

  it("applies custom width and height for 3d-blur", () => {
    const result = getHotspotStyle("3d-blur", undefined, 1, 0, 200, 150, 50);
    expect(result).toContain("width: 200px");
    expect(result).toContain("height: 150px");
    expect(result).toContain("border-radius: 50%");
  });

  it("applies borderRadius parameter for 3d-blur", () => {
    const result = getHotspotStyle("3d-blur", undefined, 1, 0, 100, 100, 25);
    expect(result).toContain("border-radius: 25%");
  });

  it("applies opacity to custom-image style", () => {
    const result = getHotspotStyle("custom-image", "https://example.com/a.png", 0.7);
    expect(result).toContain("opacity: 0.7");
  });

  it("applies rotation to custom-image style", () => {
    const result = getHotspotStyle("custom-image", "https://example.com/a.png", 1, 90);
    expect(result).toContain("rotate(90deg)");
  });
});

describe("calculateScale", () => {
  it("returns minScale (0.65) at the horizon (pitch = 0)", () => {
    const scale = calculateScale(0);
    expect(scale).toBeCloseTo(0.65, 5);
  });

  it("returns maxScale (2.5) at straight down (pitch = -PI/2)", () => {
    const scale = calculateScale(-Math.PI / 2);
    expect(scale).toBeCloseTo(2.5, 5);
  });

  it("returns maxScale (2.5) at straight up (pitch = PI/2)", () => {
    const scale = calculateScale(Math.PI / 2);
    expect(scale).toBeCloseTo(2.5, 5);
  });

  it("returns intermediate value at 45 degrees", () => {
    const scale = calculateScale(Math.PI / 4);
    expect(scale).toBeGreaterThan(0.65);
    expect(scale).toBeLessThan(2.5);
  });

  it("is symmetric for positive and negative pitch", () => {
    const scalePos = calculateScale(Math.PI / 4);
    const scaleNeg = calculateScale(-Math.PI / 4);
    expect(scalePos).toBeCloseTo(scaleNeg, 10);
  });

  it("clamps ratio at 1 for values beyond PI/2", () => {
    const scaleAtLimit = calculateScale(Math.PI / 2);
    const scaleBeyond = calculateScale(Math.PI);
    expect(scaleBeyond).toBeCloseTo(scaleAtLimit, 5);
  });

  it("increases monotonically from horizon to nadir", () => {
    const s0 = calculateScale(0);
    const s1 = calculateScale(-Math.PI / 6);
    const s2 = calculateScale(-Math.PI / 3);
    const s3 = calculateScale(-Math.PI / 2);
    expect(s1).toBeGreaterThan(s0);
    expect(s2).toBeGreaterThan(s1);
    expect(s3).toBeGreaterThan(s2);
  });
});
