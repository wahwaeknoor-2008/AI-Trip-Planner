import { createEncoder } from "../src/embeddings.js";
export { similarity } from "../src/embeddings.js";
import { readFileSync } from "node:fs";
const asset = (name) =>
  readFileSync(new URL("./model/" + name, import.meta.url));
const weights = new Int8Array(asset("weights.i8"));
const buf = asset("scales.f32");
const scales = new Float32Array(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
);
export const embed = createEncoder(
  JSON.parse(asset("vocab.json")),
  weights,
  scales,
);
