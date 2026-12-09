import { describe, expect, it } from "vitest";
import { fitWidth, inkBounds, midpoint, padBounds } from "./signature-canvas";

function pixels(width: number, height: number, inked: Array<[number, number]>) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of inked) data[(y * width + x) * 4 + 3] = 255;
  return data;
}

describe("signature canvas helpers", () => {
  it("returns null for a blank canvas", () => {
    expect(inkBounds(pixels(10, 8, []), 10, 8)).toBeNull();
  });

  it("finds the box around the ink", () => {
    expect(inkBounds(pixels(10, 8, [[2, 1], [6, 5], [4, 3]]), 10, 8)).toEqual({ x: 2, y: 1, width: 5, height: 5 });
  });

  it("pads without leaving the canvas", () => {
    expect(padBounds({ x: 2, y: 1, width: 5, height: 5 }, 4, 10, 8)).toEqual({ x: 0, y: 0, width: 10, height: 8 });
    expect(padBounds({ x: 20, y: 20, width: 10, height: 10 }, 5, 100, 100)).toEqual({ x: 15, y: 15, width: 20, height: 20 });
  });

  it("scales wide drawings down but never up", () => {
    expect(fitWidth(1440, 360, 720)).toEqual({ width: 720, height: 180 });
    expect(fitWidth(300, 100, 720)).toEqual({ width: 300, height: 100 });
  });

  it("finds the midpoint of two points", () => {
    expect(midpoint({ x: 0, y: 4 }, { x: 10, y: 8 })).toEqual({ x: 5, y: 6 });
  });
});
