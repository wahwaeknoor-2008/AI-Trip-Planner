import { createAgent } from "./local-agent.js";
import { createEncoder } from "./embeddings.js";
import vocabularyUrl from "../server/model/vocab.json?url";
import weightsUrl from "../server/model/weights.i8?url";
import scalesUrl from "../server/model/scales.f32?url";

let pending;
async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error("Unable to load language model");
  return response;
}
export function getEncoder() {
  // Share the model between searches and release a failed download for a retry.
  pending ??= Promise.all([
    read(vocabularyUrl).then((r) => r.json()),
    read(weightsUrl).then((r) => r.arrayBuffer()),
    read(scalesUrl).then((r) => r.arrayBuffer()),
  ])
    .then(([vocab, w, s]) =>
      createEncoder(vocab, new Int8Array(w), new Float32Array(s)),
    )
    .catch((error) => {
      pending = undefined;
      throw error;
    });
  return pending;
}

let agent;
export async function getAgent() {
  const encode = await getEncoder();
  return (agent ??= createAgent(encode));
}
