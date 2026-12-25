import * as THREE from "three";

/**
 * Generates an irregular, museum-grade multi-faceted 3D glass crystal geometry
 * inspired by the reference amber gem silhouette:
 * - outer jagged beveled shell (non-indexed for razor-sharp flat facet normals)
 * - matching inner polygon mask shape so the portrait + backdrop clip seamlessly inside
 */
export function buildCrystalGeometries(variant: "groom" | "bride"): {
  shell: THREE.BufferGeometry;
  innerMask: THREE.ShapeGeometry;
  edges: THREE.EdgesGeometry;
} {
  // Irregular outer contour (normalized around ~3.0 wide x 4.2 tall)
  const contour: [number, number][] =
    variant === "groom"
      ? [
          [0.34, 2.15],
          [0.88, 1.56],
          [1.36, 0.92],
          [1.52, 0.25],
          [1.34, -0.45],
          [0.98, -1.12],
          [0.42, -1.78],
          [-0.08, -2.18],
          [-0.58, -1.62],
          [-1.08, -0.92],
          [-1.44, -0.18],
          [-1.50, 0.56],
          [-1.16, 1.24],
          [-0.78, 1.82],
          [-0.22, 2.08],
        ]
      : [
          [0.12, 2.10],
          [0.72, 1.82],
          [1.22, 1.18],
          [1.48, 0.44],
          [1.38, -0.36],
          [1.06, -1.04],
          [0.62, -1.64],
          [0.05, -2.06],
          [-0.64, -1.58],
          [-1.16, -0.88],
          [-1.46, -0.12],
          [-1.38, 0.68],
          [-0.98, 1.38],
          [-0.52, 1.86],
        ];

  const n = contour.length;
  const positions: number[] = [];
  const uvs: number[] = [];

  // Deterministic pseudo-random bevel variance for natural mineral facets
  const jitter = (i: number, salt: number) =>
    Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453 % 1;

  const frontRing: THREE.Vector3[] = [];
  const backRing: THREE.Vector3[] = [];
  const outerRim: THREE.Vector3[] = [];

  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    const j1 = Math.abs(jitter(i, variant === "groom" ? 1 : 5));
    const j2 = Math.abs(jitter(i, variant === "groom" ? 3 : 9));

    // Inner beveled window (leaves wide crisp transparent opening for 1:1 portrait!)
    const inset = 0.80 + j1 * 0.06;
    frontRing.push(new THREE.Vector3(x * inset, y * inset, 0.34 + j2 * 0.14));
    backRing.push(new THREE.Vector3(x * inset, y * inset, -0.34 - j1 * 0.14));
    outerRim.push(new THREE.Vector3(x, y, (j2 - 0.5) * 0.28));
  }

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (const p of [a, b, c]) {
      uvs.push(p.x / 3.2 + 0.5, p.y / 4.4 + 0.5);
    }
  };

  // Build thick faceted bevel collar connecting outer jagged edge -> front & back beveled rings
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const o0 = outerRim[i];
    const o1 = outerRim[next];
    const f0 = frontRing[i];
    const f1 = frontRing[next];
    const b0 = backRing[i];
    const b1 = backRing[next];

    // Front bevel facets (catching key light!)
    pushTri(o0, o1, f1);
    pushTri(o0, f1, f0);

    // Back bevel facets (internal refraction depth!)
    pushTri(o1, o0, b0);
    pushTri(o1, b0, b1);

    // Front delicate flat cover glass triangles (ultra-subtle tint over portrait)
    const centerF = new THREE.Vector3(0, 0, 0.44);
    pushTri(f0, f1, centerF);
  }

  const shell = new THREE.BufferGeometry();
  shell.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  shell.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  shell.computeVertexNormals();

  // Sharp metallic/golden hairline edges along major crystal facet seams
  const edges = new THREE.EdgesGeometry(shell, 14);

  // Inner clipped polygon shape for backdrop & portrait (slightly inside outer rim)
  const shape = new THREE.Shape();
  contour.forEach(([x, y], i) => {
    const sx = x * 0.96;
    const sy = y * 0.96;
    if (i === 0) shape.moveTo(sx, sy);
    else shape.lineTo(sx, sy);
  });
  shape.closePath();

  const innerMask = new THREE.ShapeGeometry(shape);
  // Normalize UVs cleanly to 0..1 across the crystal bounding box
  const posAttr = innerMask.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < posAttr.count; i++) {
    minX = Math.min(minX, posAttr.getX(i));
    maxX = Math.max(maxX, posAttr.getX(i));
    minY = Math.min(minY, posAttr.getY(i));
    maxY = Math.max(maxY, posAttr.getY(i));
  }
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = (posAttr.getX(i) - minX) / spanX;
    uvArr[i * 2 + 1] = (posAttr.getY(i) - minY) / spanY;
  }
  innerMask.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));

  return { shell, innerMask, edges };
}
