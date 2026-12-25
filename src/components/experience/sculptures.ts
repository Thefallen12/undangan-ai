// Procedural 3D golden-sand point-cloud generators for the interactive particle carousel.
// All sculptures share a consistent world bounding volume (~5 units wide x 4.4 units tall)
// centered around (0, 0.25, 0) above the antique bronze platform at y = -2.15.

const rand = () => Math.random();

function jitter(v: number, amt: number) {
  return v + (rand() - 0.5) * 2 * amt;
}

/**
 * Slide 0: Ornate Wedding Dome Pavilion / Classical Arch (Akad & Resepsi)
 * Features stepped circular base, four slender fluted columns, scalloped pointed archway,
 * ribbed dome crown, spire finial, and soft draping floral swags.
 */
export function buildPavilionPoints(count: number): {
  pos: Float32Array;
  tone: Float32Array;
} {
  const pos = new Float32Array(count * 3);
  const tone = new Float32Array(count); // 0 = antique bronze, 1 = bright champagne ivory-gold

  const put = (i: number, x: number, y: number, z: number, t: number) => {
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    tone[i] = t;
  };

  for (let i = 0; i < count; i++) {
    const u = rand();
    if (u < 0.16) {
      // Stepped circular base dais
      const step = rand() < 0.55 ? 0 : 1;
      const r = (step === 0 ? 2.15 : 1.78) * (0.86 + 0.14 * Math.sqrt(rand()));
      const a = rand() * Math.PI * 2;
      const y = -2.0 + step * 0.22 + (rand() - 0.5) * 0.08;
      put(i, Math.cos(a) * r, y, Math.sin(a) * r, step === 1 ? 0.58 : 0.35);
    } else if (u < 0.40) {
      // 4 pairs of columns supporting the pavilion arch (octagonal symmetry)
      const colIdx = Math.floor(rand() * 6);
      const a = (colIdx / 6) * Math.PI * 2 + Math.PI / 6;
      const rad = 1.48;
      const h = rand();
      const colR = h < 0.08 || h > 0.92 ? 0.16 : 0.09 + 0.012 * Math.sin(h * Math.PI * 8);
      const th = rand() * Math.PI * 2;
      put(
        i,
        Math.cos(a) * rad + Math.cos(th) * colR,
        -1.6 + h * 2.18,
        Math.sin(a) * rad + Math.sin(th) * colR,
        0.55 + h * 0.25,
      );
    } else if (u < 0.58) {
      // Pointed scalloped arches spanning between adjacent columns
      const span = Math.floor(rand() * 6);
      const a0 = (span / 6) * Math.PI * 2 + Math.PI / 6;
      const a1 = ((span + 1) / 6) * Math.PI * 2 + Math.PI / 6;
      const t = rand();
      const a = a0 + (a1 - a0) * t;
      const arch = Math.sin(t * Math.PI);
      const scallop = Math.abs(Math.sin(t * Math.PI * 3)) * 0.07;
      const rad = 1.48 + jitter(0, 0.04);
      const y = 0.02 + Math.pow(arch, 0.72) * 0.65 + scallop + jitter(0, 0.035);
      put(i, Math.cos(a) * rad, y, Math.sin(a) * rad, 0.8 + arch * 0.18);
    } else if (u < 0.82) {
      // Ribbed dome canopy above cornice
      const rib = rand() < 0.52;
      const phi = rand() * Math.PI * 0.5; // 0 base -> pi/2 apex
      const r = Math.cos(phi) * 1.56 * (0.94 + 0.06 * Math.pow(Math.sin(phi), 2));
      const y = 0.66 + Math.sin(phi) * 1.52;
      let a: number;
      if (rib) {
        const ribIdx = Math.floor(rand() * 12);
        a = (ribIdx / 12) * Math.PI * 2 + jitter(0, 0.03);
      } else {
        a = rand() * Math.PI * 2;
      }
      put(
        i,
        jitter(Math.cos(a) * r, 0.025),
        jitter(y, 0.025),
        jitter(Math.sin(a) * r, 0.025),
        rib ? 0.92 : 0.45 + phi * 0.3,
      );
    } else if (u < 0.89) {
      // Top cornice ring + floral garland swags
      const a = rand() * Math.PI * 2;
      const swag = -Math.abs(Math.sin(a * 3)) * 0.28;
      const r = 1.58 + jitter(0, 0.05);
      put(i, Math.cos(a) * r, 0.62 + swag + jitter(0, 0.05), Math.sin(a) * r, 0.88);
    } else if (u < 0.95) {
      // Spire finial & crescent ornament at apex
      const t = rand();
      if (t < 0.65) {
        const h = rand();
        const r = (1 - h) * 0.16;
        const a = rand() * Math.PI * 2;
        put(i, Math.cos(a) * r, 2.18 + h * 0.62, Math.sin(a) * r, 0.96);
      } else {
        const a = rand() * Math.PI * 1.45 - Math.PI * 0.22;
        const r = 0.19;
        put(i, Math.cos(a) * r, 2.9 + Math.sin(a) * r, jitter(0, 0.03), 1.0);
      }
    } else {
      // Porous floating golden veil dust around pavilion
      const a = rand() * Math.PI * 2;
      const r = 1.65 + rand() * 0.52;
      put(i, Math.cos(a) * r, -1.6 + rand() * 3.8, Math.sin(a) * r, 0.72);
    }
  }
  return { pos, tone };
}

/**
 * Slide 1: Traditional Javanese Gunungan / Joglo Pavilion Arch (Ngunduh Mantu)
 * Recognizable flame-shaped tapered Gunungan silhouette with layered symmetry ribs,
 * central life-axis pillar, curved Joglo eaves, and intricate diamond filigree.
 */
export function buildGununganPoints(count: number): {
  pos: Float32Array;
  tone: Float32Array;
} {
  const pos = new Float32Array(count * 3);
  const tone = new Float32Array(count);

  const put = (i: number, x: number, y: number, z: number, t: number) => {
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    tone[i] = t;
  };

  // Gunungan contour width as a function of normalized height h (0 bottom -> 1 peak)
  const gununganHalfW = (h: number) => {
    if (h < 0.22) return 0.75 + (h / 0.22) * 1.05; // flares out smoothly from foot
    const t = (h - 0.22) / 0.78;
    // iconic lotus/leaf ogee taper curving cleanly to a pointed spire
    return 1.8 * Math.pow(1 - t, 0.88) * (1 + 0.18 * Math.sin(t * Math.PI * 2.2));
  };

  for (let i = 0; i < count; i++) {
    const u = rand();
    if (u < 0.16) {
      // Stepped carved Joglo terrace base
      const tier = rand() < 0.5 ? 0 : 1;
      const hw = tier === 0 ? 2.0 : 1.55;
      const hd = tier === 0 ? 0.65 : 0.45;
      const x = (rand() - 0.5) * 2 * hw;
      const z = (rand() - 0.5) * 2 * hd;
      const y = -2.0 + tier * 0.22 + jitter(0, 0.04);
      put(i, x, y, z, tier === 1 ? 0.62 : 0.35);
    } else if (u < 0.44) {
      // Outer symmetrical Gunungan double contour shell
      const h = rand();
      const side = rand() < 0.5 ? -1 : 1;
      const hw = gununganHalfW(h);
      const y = -1.6 + h * 4.45;
      const zThick = 0.22 * (1 - h * 0.65);
      const inner = rand() < 0.35 ? 0.84 : 1.0;
      const scalloped = 1 + 0.035 * Math.sin(h * Math.PI * 14);
      const x = side * hw * inner * scalloped + jitter(0, 0.04);
      const z = jitter(0, zThick);
      put(i, x, y, z, inner === 1.0 ? 0.92 : 0.68);
    } else if (u < 0.64) {
      // Curved filigree ribs / branches radiating inside the Gunungan
      const branch = Math.floor(rand() * 7);
      const side = rand() < 0.5 ? -1 : 1;
      const baseH = 0.24 + branch * 0.095;
      const t = rand();
      const h = Math.min(0.95, baseH + t * 0.16);
      const maxX = gununganHalfW(h) * 0.82;
      const x = side * t * maxX;
      const y = -1.6 + h * 4.45 - Math.sin(t * Math.PI) * 0.14;
      const z = Math.sin(t * Math.PI) * 0.18 * (rand() < 0.5 ? 1 : -1) + jitter(0, 0.03);
      put(i, x, y, z, 0.58 + t * 0.32);
    } else if (u < 0.78) {
      // Inner miniature Joglo gateway portal at base center
      const part = rand();
      if (part < 0.45) {
        // Vertical portal jambs
        const side = rand() < 0.5 ? -1 : 1;
        put(i, side * 0.66 + jitter(0, 0.05), -1.6 + rand() * 1.4, jitter(0, 0.18), 0.84);
      } else if (part < 0.82) {
        // Tiered swept Joglo roof eaves
        const layer = rand() < 0.5 ? 0 : 1;
        const hw = layer === 0 ? 1.25 : 0.88;
        const t = rand() * 2 - 1;
        const y = (-0.2 + layer * 0.45) + (1 - Math.abs(t)) * 0.32 + Math.pow(Math.abs(t), 3) * 0.08;
        put(i, t * hw, y, jitter(0, 0.24), 0.9);
      } else {
        // Central trunk / axis of life
        put(i, jitter(0, 0.055), -1.55 + rand() * 4.0, jitter(0, 0.06), 0.95);
      }
    } else if (u < 0.92) {
      // Back depth silhouette particles (gives convincing 3D thickness when rotated!)
      const h = rand() * 0.92;
      const hw = gununganHalfW(h) * Math.sqrt(rand()) * 0.9;
      const x = (rand() * 2 - 1) * hw;
      const y = -1.6 + h * 4.45;
      const z = (rand() < 0.5 ? 1 : -1) * (0.14 + (1 - Math.abs(x) / 1.9) * 0.28);
      put(i, x, y, z, 0.38 + h * 0.22);
    } else {
      // Soft radial (cylindrical/spherical) dust aura around the Gunungan — no rectangular box edge!
      const a = rand() * Math.PI * 2;
      const r = 1.05 + Math.pow(rand(), 0.6) * 0.95;
      const hFrac = rand();
      const y = -1.35 + hFrac * 3.7;
      const taper = 1.0 - hFrac * 0.55;
      put(i, Math.cos(a) * r * taper, y, Math.sin(a) * r * taper * 0.8, 0.72);
    }
  }
  return { pos, tone };
}

/**
 * Slide 2: Two Gracefully Intertwined 3D Wedding Rings (Galeri, RSVP & Doa)
 * True interlocking torus bands tilted in 3D space with beveled edges,
 * delicate halo engravings, and a luminous solitaire diamond crown on the bride's ring.
 */
export function buildRingsPoints(count: number): {
  pos: Float32Array;
  tone: Float32Array;
} {
  const pos = new Float32Array(count * 3);
  const tone = new Float32Array(count);

  const rotateXYZ = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
    // X
    let c = Math.cos(rx), s = Math.sin(rx);
    let y1 = y * c - z * s, z1 = y * s + z * c;
    y = y1; z = z1;
    // Y
    c = Math.cos(ry); s = Math.sin(ry);
    let x1 = x * c + z * s;
    z1 = -x * s + z * c;
    x = x1; z = z1;
    // Z
    c = Math.cos(rz); s = Math.sin(rz);
    x1 = x * c - y * s;
    y1 = x * s + y * c;
    return [x1, y1, z1];
  };

  for (let i = 0; i < count; i++) {
    const u = rand();
    if (u < 0.45) {
      // Groom's broader band (left-center)
      const R = 1.48;
      const a = rand() * Math.PI * 2;
      const b = rand() * Math.PI * 2;
      const wide = rand() < 0.72;
      // Slightly flattened comfort-fit wedding band profile
      const rx = wide ? 0.14 : 0.19;
      const ry = wide ? 0.25 : 0.16;
      const x = (R + Math.cos(b) * rx) * Math.cos(a);
      const y = (R + Math.cos(b) * rx) * Math.sin(a);
      const z = Math.sin(b) * ry;
      const [px, py, pz] = rotateXYZ(x, y, z, 0.22, 0.28, -0.14);
      pos[i * 3] = px - 0.88;
      pos[i * 3 + 1] = py + 0.14;
      pos[i * 3 + 2] = pz - 0.08;
      tone[i] = 0.48 + 0.4 * Math.max(0, Math.cos(b - 0.6));
    } else if (u < 0.87) {
      // Bride's slightly finer band (right-center, open interlocking angle!)
      const R = 1.38;
      const a = rand() * Math.PI * 2;
      const b = rand() * Math.PI * 2;
      const rx = 0.11;
      const ry = 0.17;
      const x = (R + Math.cos(b) * rx) * Math.cos(a);
      const y = (R + Math.cos(b) * rx) * Math.sin(a);
      const z = Math.sin(b) * ry;
      const [px, py, pz] = rotateXYZ(x, y, z, -0.28, -0.32, 0.18);
      pos[i * 3] = px + 0.86;
      pos[i * 3 + 1] = py + 0.22;
      pos[i * 3 + 2] = pz + 0.10;
      tone[i] = 0.68 + 0.32 * Math.max(0, Math.sin(a * 12));
    } else if (u < 0.94) {
      // Solitaire diamond crown atop the bride's ring
      const R = 1.38;
      const aCrown = Math.PI * 0.46;
      const cx0 = R * Math.cos(aCrown);
      const cy0 = R * Math.sin(aCrown);
      const [bx, by, bz] = rotateXYZ(cx0, cy0, 0, -0.28, -0.32, 0.18);
      const rad = rand() * 0.24;
      const th = rand() * Math.PI * 2;
      const ph = (rand() - 0.5) * Math.PI;
      pos[i * 3] = bx + 0.86 + Math.cos(th) * Math.cos(ph) * rad;
      pos[i * 3 + 1] = by + 0.42 + Math.sin(ph) * rad * 1.1;
      pos[i * 3 + 2] = bz + 0.10 + Math.sin(th) * Math.cos(ph) * rad;
      tone[i] = 1.0;
    } else {
      // Soft halo of golden-sand motes drifting around the rings
      const a = rand() * Math.PI * 2;
      const r = 1.7 + rand() * 1.15;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * 3.1 + 0.15;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.75;
      tone[i] = 0.78;
    }
  }
  return { pos, tone };
}
