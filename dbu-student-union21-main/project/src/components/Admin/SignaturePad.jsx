import React, { useEffect, useRef, useState } from "react";
import { Eraser, PenLine } from "lucide-react";
import { canvasToPngBlob } from "./signatureCanvas";

const CANVAS_WIDTH = 560;
const CANVAS_HEIGHT = 160;

export default function SignaturePad({
  disabled = false,
  onClear,
  onUseDrawing,
  resetKey,
}) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    context?.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawingRef.current = false;
    setHasDrawing(false);
    setError("");
  }, [resetKey]);

  const pointFor = (event, canvas) => {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) / bounds.width) * canvas.width,
      y: ((event.clientY - bounds.top) / bounds.height) * canvas.height,
    };
  };

  const handlePointerDown = (event) => {
    if (disabled) return;
    event.preventDefault();
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const point = pointFor(event, canvas);
    drawingRef.current = true;
    canvas.setPointerCapture(event.pointerId);
    context.beginPath();
    context.arc(point.x, point.y, 1.2, 0, Math.PI * 2);
    context.fillStyle = "#111827";
    context.fill();
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#111827";
    setHasDrawing(true);
    setError("");
  };

  const handlePointerMove = (event) => {
    if (!drawingRef.current) return;
    event.preventDefault();
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const point = pointFor(event, canvas);
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  const handlePointerEnd = (event) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (canvasRef.current?.hasPointerCapture(event.pointerId)) {
      canvasRef.current.releasePointerCapture(event.pointerId);
    }
  };

  const clearDrawing = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    context?.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawingRef.current = false;
    setHasDrawing(false);
    setError("");
    onClear?.();
  };

  const useDrawing = async () => {
    if (!hasDrawing || exporting) return;
    setExporting(true);
    setError("");
    try {
      const blob = await canvasToPngBlob(canvasRef.current);
      onUseDrawing(blob);
    } catch (exportError) {
      setError(exportError.message || "Could not use this signature drawing.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-700">Draw authorized signature</p>
      <p className="text-xs text-gray-500">
        Sign with a mouse, touchscreen, or stylus. Only record a signature you are authorized to use.
      </p>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        aria-label="Signature drawing area"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="h-32 w-full touch-none rounded-lg border border-dashed border-gray-300 bg-white"
      />
      {error && <p className="text-xs text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={clearDrawing}
          disabled={disabled || exporting}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <Eraser className="h-4 w-4" />
          Clear drawing
        </button>
        <button
          type="button"
          onClick={useDrawing}
          disabled={disabled || !hasDrawing || exporting}
          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <PenLine className="h-4 w-4" />
          {exporting ? "Preparing..." : "Use this drawing"}
        </button>
      </div>
    </div>
  );
}
