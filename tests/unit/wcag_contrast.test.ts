import { describe, it, expect } from "vitest";
import {
  relativeLuminance,
  contrastRatio,
  hexToRgb,
  srgbChannelToLinear,
} from "../../scripts/measure-token-contrast.mjs";

describe("WCAG 2.2 Relative Luminance & Contrast Formula Verification (SC 1.4.3 & 1.4.11)", () => {
  it("verifies known mathematical reference values: White on Black is exactly 21:1", () => {
    const lWhite = relativeLuminance("#FFFFFF");
    const lBlack = relativeLuminance("#000000");

    expect(lWhite).toBe(1.0);
    expect(lBlack).toBe(0.0);

    const ratio = contrastRatio("#FFFFFF", "#000000");
    expect(ratio).toBeCloseTo(21.0, 2);
    expect(ratio.toFixed(2)).toBe("21.00");
  });

  it("verifies White on #5B5DE8 is exactly 5.03:1 (disproving unlinearized 4.97:1)", () => {
    const rgb = hexToRgb("#5B5DE8");
    expect(rgb).toEqual({ r: 91, g: 93, b: 232 });

    const rLin = srgbChannelToLinear(rgb.r);
    const gLin = srgbChannelToLinear(rgb.g);
    const bLin = srgbChannelToLinear(rgb.b);

    // Assert sRGB linearization values
    expect(rLin).toBeCloseTo(0.1046, 3);
    expect(gLin).toBeCloseTo(0.1095, 3);
    expect(bLin).toBeCloseTo(0.8070, 3);

    const lPrimary = relativeLuminance("#5B5DE8");
    expect(lPrimary).toBeCloseTo(0.15879, 4);

    const ratio = contrastRatio("#FFFFFF", "#5B5DE8");
    expect(ratio).toBeCloseTo(5.029, 2);
    expect(ratio.toFixed(2)).toBe("5.03");
  });

  it("verifies Dark Hover token #6264EF passes WCAG AA on white text (>= 4.5:1)", () => {
    const ratio = contrastRatio("#FFFFFF", "#6264EF");
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(ratio.toFixed(2)).toBe("4.58");
  });

  it("verifies Dark Hover token #6264EF on Dark Surface #141418 passes UI Component requirement (>= 3.0:1)", () => {
    const ratio = contrastRatio("#6264EF", "#141418");
    expect(ratio).toBeGreaterThanOrEqual(3.0);
    expect(ratio.toFixed(2)).toBe("4.01");
  });
});
