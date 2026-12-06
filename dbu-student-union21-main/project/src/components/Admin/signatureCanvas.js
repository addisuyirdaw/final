export const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024;

export function canvasToPngBlob(canvas) {
  if (!canvas || typeof canvas.toBlob !== "function") {
    return Promise.reject(new Error("Signature drawing is not available."));
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || blob.type !== "image/png") {
        reject(new Error("Could not create a PNG from the signature drawing."));
        return;
      }
      if (blob.size > MAX_SIGNATURE_BYTES) {
        reject(new Error("The signature drawing is too large."));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}
