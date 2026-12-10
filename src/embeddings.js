// Row-wise int8 quantization of potion-base-2M. Its static token vectors already
// include the distillation and frequency weighting learned upstream.
export function createEncoder(vocab, weights, scales) {
  const tokens = new Map(vocab.map((word, i) => [word, i]));
  const dimensions = 64;
  if (
    weights.length !== tokens.size * dimensions ||
    scales.length !== tokens.size
  )
    throw Error("Incomplete semantic model assets");
  function pieces(word) {
    if (tokens.has(word)) return [tokens.get(word)];
    if (word.length > 100) return [];
    const parts = [];
    for (let start = 0; start < word.length; ) {
      let end = word.length;
      while (
        end > start &&
        !tokens.has((start ? "##" : "") + word.slice(start, end))
      )
        end--;
      if (start === end) return [];
      parts.push(tokens.get((start ? "##" : "") + word.slice(start, end)));
      start = end;
    }
    return parts;
  }
  return function embed(text) {
    const words =
      text
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [];
    const out = new Float32Array(dimensions);
    for (const word of words)
      for (const id of pieces(word)) {
        for (let i = 0; i < dimensions; i++)
          out[i] += weights[id * dimensions + i] * scales[id];
      }
    const norm = Math.hypot(...out) || 1;
    return out.map((n) => n / norm);
  };
}
export function similarity(a, b) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}
