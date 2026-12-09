export type InkBounds = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };

/** Smallest rectangle holding every non-transparent pixel, or null when the canvas is blank. */
export function inkBounds(data: Uint8ClampedArray, width: number, height: number): InkBounds | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** Grows bounds by `padding` on every side without leaving the width x height canvas. */
export function padBounds(bounds: InkBounds, padding: number, width: number, height: number): InkBounds {
  const x = Math.max(0, bounds.x - padding);
  const y = Math.max(0, bounds.y - padding);
  const right = Math.min(width, bounds.x + bounds.width + padding);
  const bottom = Math.min(height, bounds.y + bounds.height + padding);
  return { x, y, width: right - x, height: bottom - y };
}

/** Size that keeps the aspect ratio and never exceeds `maxWidth` wide (no upscaling). */
export function fitWidth(width: number, height: number, maxWidth: number): { width: number; height: number } {
  if (width <= maxWidth) return { width, height };
  const scale = maxWidth / width;
  return { width: maxWidth, height: Math.max(1, Math.round(height * scale)) };
}

/** Midpoint used to turn a polyline into smooth quadratic curves. */
export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Crops the drawing to its ink on a transparent background and returns a PNG file,
 * or null when nothing was drawn.
 */
export async function canvasToSignatureFile(
  source: HTMLCanvasElement,
  { padding = 12, maxWidth = 720, name = "ceo-signature.png" } = {},
): Promise<File | null> {
  const context = source.getContext("2d");
  if (!context) return null;
  const { width, height } = source;
  const bounds = inkBounds(context.getImageData(0, 0, width, height).data, width, height);
  if (!bounds) return null;
  const area = padBounds(bounds, padding, width, height);
  const size = fitWidth(area.width, area.height, maxWidth);
  const output = document.createElement("canvas");
  output.width = size.width;
  output.height = size.height;
  const outputContext = output.getContext("2d");
  if (!outputContext) return null;
  outputContext.imageSmoothingQuality = "high";
  outputContext.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, "image/png"));
  return blob ? new File([blob], name, { type: "image/png" }) : null;
}
