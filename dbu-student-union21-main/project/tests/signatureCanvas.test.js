import test from "node:test";
import assert from "node:assert/strict";
import { canvasToPngBlob, MAX_SIGNATURE_BYTES } from "../src/components/Admin/signatureCanvas.js";

test("exports a PNG blob from the signature canvas", async () => {
  const expected = new Blob(["signature"], { type: "image/png" });
  const canvas = {
    toBlob(callback, type) {
      assert.equal(type, "image/png");
      callback(expected);
    },
  };

  assert.equal(await canvasToPngBlob(canvas), expected);
});

test("rejects unavailable, non-PNG, and oversized signature output", async () => {
  await assert.rejects(canvasToPngBlob(null), /not available/i);

  await assert.rejects(
    canvasToPngBlob({ toBlob: (callback) => callback(null) }),
    /could not create/i
  );

  await assert.rejects(
    canvasToPngBlob({
      toBlob: (callback) => callback(new Blob(["jpeg"], { type: "image/jpeg" })),
    }),
    /could not create/i
  );

  await assert.rejects(
    canvasToPngBlob({
      toBlob: (callback) =>
        callback({
          type: "image/png",
          size: MAX_SIGNATURE_BYTES + 1,
        }),
    }),
    /too large/i
  );
});
