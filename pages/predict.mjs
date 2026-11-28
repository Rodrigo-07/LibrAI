// sklearn MLPClassifier uses row-major affine layers, ReLU, then softmax.
export function makeClassifier({layers, labels}, weights) {
  let offset = 0;
  const network = layers.map(([inputs, outputs]) => {
    const matrix = weights.subarray(offset, offset + inputs * outputs);
    offset += inputs * outputs;
    const bias = weights.subarray(offset, offset + outputs);
    offset += outputs;
    return {inputs, outputs, matrix, bias};
  });
  if (offset !== weights.length) throw new Error("Pesos incompletos");
  return features => {
    let values = features;
    for (const [index, layer] of network.entries()) {
      const sums = Float64Array.from(layer.bias);
      for (let i = 0; i < layer.inputs; i++) {
        for (let j = 0; j < layer.outputs; j++) {
          sums[j] += values[i] * layer.matrix[i * layer.outputs + j];
        }
      }
      if (index < network.length - 1) {
        for (let j = 0; j < sums.length; j++) sums[j] = Math.max(0, sums[j]);
      }
      values = sums;
    }
    const max = Math.max(...values);
    const total = values.reduce((sum, logit) => sum + Math.exp(logit - max), 0);
    return {letter: labels[values.indexOf(max)], score: 1 / total};
  };
}

export function normalizeHand(points) {
  const wrist = points[0];
  const centered = points.map(p => [p.x - wrist.x, p.y - wrist.y, p.z - wrist.z]);
  const span = Math.max(...centered.map(([x, y]) => Math.hypot(x, y))) || 1;
  return centered.flat().map(v => v / span);
}
