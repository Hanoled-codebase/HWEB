"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { canvasToSignatureFile, midpoint, type Point } from "@/lib/signature-canvas";

const INK = "#0B1220";
const LINE_WIDTH = 2.6;

interface SignaturePadProps {
  open: boolean;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  /** Receives a cropped, transparent PNG. Resolve true when it was saved so the pad can close. */
  onSave: (file: File) => Promise<boolean>;
}

function paintStroke(context: CanvasRenderingContext2D, stroke: Point[]) {
  if (stroke.length === 0) return;
  context.beginPath();
  if (stroke.length === 1) {
    // A tap leaves a dot rather than nothing.
    context.arc(stroke[0].x, stroke[0].y, LINE_WIDTH / 2, 0, Math.PI * 2);
    context.fill();
    return;
  }
  context.moveTo(stroke[0].x, stroke[0].y);
  for (let index = 1; index < stroke.length - 1; index += 1) {
    const mid = midpoint(stroke[index], stroke[index + 1]);
    context.quadraticCurveTo(stroke[index].x, stroke[index].y, mid.x, mid.y);
  }
  const last = stroke[stroke.length - 1];
  context.lineTo(last.x, last.y);
  context.stroke();
}

export default function SignaturePad({ open, saving, onOpenChange, onSave }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const activeStroke = useRef<Point[] | null>(null);
  const activePointer = useRef<number | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    const ratio = canvas.width / Math.max(1, canvas.clientWidth);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = LINE_WIDTH;
    context.strokeStyle = INK;
    context.fillStyle = INK;
    const all = activeStroke.current ? [...strokes.current, activeStroke.current] : strokes.current;
    for (const stroke of all) paintStroke(context, stroke);
  }, []);

  // Size the bitmap to the displayed size (and pixel density) so lines stay crisp.
  const fitCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.clientWidth === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    redraw();
  }, [redraw]);

  const [canvasNode, setCanvasNode] = useState<HTMLCanvasElement | null>(null);
  const attachCanvas = useCallback((node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    setCanvasNode(node);
  }, []);

  useEffect(() => {
    if (!canvasNode) return;
    fitCanvas();
    const observer = new ResizeObserver(fitCanvas);
    observer.observe(canvasNode);
    return () => observer.disconnect();
  }, [canvasNode, fitCanvas]);

  // Closing always discards the drawing, so the next opening starts blank.
  const setOpen = (next: boolean) => {
    if (!next) {
      strokes.current = [];
      activeStroke.current = null;
      activePointer.current = null;
      setStrokeCount(0);
      setError(null);
    }
    onOpenChange(next);
  };

  const pointFrom = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const finishStroke = () => {
    if (activeStroke.current) {
      strokes.current.push(activeStroke.current);
      setStrokeCount(strokes.current.length);
    }
    activeStroke.current = null;
    activePointer.current = null;
    redraw();
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (saving || activePointer.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    activePointer.current = event.pointerId;
    activeStroke.current = [pointFrom(event)];
    setError(null);
    redraw();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== event.pointerId || !activeStroke.current) return;
    const batch = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const rect = event.currentTarget.getBoundingClientRect();
    const events = batch.length > 0 ? batch : [event.nativeEvent];
    for (const item of events) activeStroke.current.push({ x: item.clientX - rect.left, y: item.clientY - rect.top });
    redraw();
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== event.pointerId) return;
    finishStroke();
  };

  const undo = () => {
    strokes.current.pop();
    setStrokeCount(strokes.current.length);
    redraw();
  };

  const clear = () => {
    strokes.current = [];
    setStrokeCount(0);
    redraw();
  };

  const save = async () => {
    const canvas = canvasRef.current;
    if (!canvas || strokes.current.length === 0) return;
    setError(null);
    const file = await canvasToSignatureFile(canvas);
    if (!file) {
      setError("Draw your signature first.");
      return;
    }
    const saved = await onSave(file);
    if (saved) setOpen(false);
    else setError("The signature could not be saved. Try again.");
  };

  const empty = strokeCount === 0;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) setOpen(next); }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Draw CEO signature</DialogTitle>
          <DialogDescription>
            Sign inside the box with a mouse, finger or pen. It is saved as a transparent image and printed in the
            footer of every report card. For the cleanest result, upload a scan of the real signature instead.
          </DialogDescription>
        </DialogHeader>
        <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white">
          <canvas
            ref={attachCanvas}
            role="img"
            aria-label="Signature drawing area. Draw with a mouse, finger or pen."
            data-testid="signature-canvas"
            className="block h-48 w-full cursor-crosshair touch-none select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-6 bottom-10 border-t border-dashed border-slate-300" />
          {empty && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-slate-500">
              Sign above the line
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-slate-600">Made a mistake? Undo the last stroke, or clear and start again.</p>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" onClick={undo} disabled={empty || saving} className="min-h-11">
              <Undo2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Undo
            </Button>
            <Button type="button" variant="outline" onClick={clear} disabled={empty || saving} className="min-h-11">
              <Eraser className="mr-2 h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving} className="min-h-11">
            Cancel
          </Button>
          <Button type="button" onClick={() => void save()} disabled={empty || saving} className="min-h-11">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            Save signature
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
