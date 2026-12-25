import * as THREE from "three";

/**
 * Generates an engraved antique bronze ring texture featuring
 * Acehnese (Pintu Aceh) arch motifs and Javanese (Kawung) geometric ornaments.
 */
export function createEngravedRingTexture(variant: "gold" | "bronze" = "bronze"): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const W = 1024;
  const H = 256;

  // Color / albedo + carved relief
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  // Emissive groove texture
  const e = document.createElement("canvas");
  e.width = W;
  e.height = H;
  const etx = e.getContext("2d")!;

  // Base weathered dark stone / bronze gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (variant === "gold") {
    bg.addColorStop(0, "#3b2813");
    bg.addColorStop(0.18, "#8c6b36");
    bg.addColorStop(0.5, "#604420");
    bg.addColorStop(0.82, "#a57f3e");
    bg.addColorStop(1, "#2a1b0c");
  } else {
    bg.addColorStop(0, "#1c130c");
    bg.addColorStop(0.15, "#46311d");
    bg.addColorStop(0.5, "#2f2013");
    bg.addColorStop(0.85, "#593f24");
    bg.addColorStop(1, "#160e08");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  etx.fillStyle = "#000000";
  etx.fillRect(0, 0, W, H);

  // Subtle brushed patina noise
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const w = 8 + Math.random() * 44;
    const dark = Math.random() > 0.5;
    ctx.fillStyle = dark ? "rgba(10,5,2,0.12)" : "rgba(235,198,125,0.08)";
    ctx.fillRect(x, y, w, 1 + Math.random() * 1.5);
  }

  // Border moldings
  const drawMold = (y: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, W, h);
  };
  drawMold(8, 6, "#c9a259");
  drawMold(16, 3, "#24160a");
  drawMold(H - 14, 6, "#c9a259");
  drawMold(H - 22, 3, "#24160a");

  // Subtle glowing inner edge rim
  const egTop = etx.createLinearGradient(0, 0, 0, 34);
  egTop.addColorStop(0, "#ffcf76");
  egTop.addColorStop(1, "rgba(0,0,0,0)");
  etx.fillStyle = egTop;
  etx.fillRect(0, 0, W, 34);

  const egBot = etx.createLinearGradient(0, H - 34, 0, H);
  egBot.addColorStop(0, "rgba(0,0,0,0)");
  egBot.addColorStop(1, "#ffcf76");
  etx.fillStyle = egBot;
  etx.fillRect(0, H - 34, W, 34);

  // Alternating Acehnese Pintu Aceh pointed arch & Javanese Kawung medallion repeat
  const segCount = 16;
  const segW = W / segCount;

  for (let i = 0; i < segCount; i++) {
    const cx = i * segW + segW / 2;
    const cy = H / 2;

    if (i % 2 === 0) {
      // Pintu Aceh arch motif
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "#d9b46c";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-20, 56);
      ctx.lineTo(-20, -4);
      ctx.quadraticCurveTo(-20, -42, 0, -64);
      ctx.quadraticCurveTo(20, -42, 20, -4);
      ctx.lineTo(20, 56);
      ctx.closePath();
      ctx.stroke();

      // Inner arch lattice
      ctx.strokeStyle = "rgba(232,197,124,0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, 48);
      ctx.lineTo(-12, -2);
      ctx.quadraticCurveTo(-12, -30, 0, -46);
      ctx.quadraticCurveTo(12, -30, 12, -2);
      ctx.lineTo(12, 48);
      ctx.stroke();

      // Central diamond spire
      ctx.fillStyle = "#e8c882";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(7, 8);
      ctx.lineTo(0, 34);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Subtle glow on Pintu Aceh outline
      etx.save();
      etx.translate(cx, cy);
      etx.strokeStyle = "rgba(255,204,112,0.55)";
      etx.lineWidth = 2.2;
      etx.beginPath();
      etx.moveTo(-20, 56);
      etx.lineTo(-20, -4);
      etx.quadraticCurveTo(-20, -42, 0, -64);
      etx.quadraticCurveTo(20, -42, 20, -4);
      etx.lineTo(20, 56);
      etx.closePath();
      etx.stroke();
      etx.restore();
    } else {
      // Javanese Kawung 4-petal geometric rosette
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "#d9b46c";
      ctx.lineWidth = 2;
      for (let p = 0; p < 4; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI) / 2 + Math.PI / 4);
        ctx.beginPath();
        ctx.ellipse(0, -24, 11, 24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(218,176,98,0.18)";
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#f0d394";
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      etx.save();
      etx.translate(cx, cy);
      etx.fillStyle = "rgba(255,212,126,0.7)";
      etx.beginPath();
      etx.arc(0, 0, 4.5, 0, Math.PI * 2);
      etx.fill();
      etx.restore();
    }

    // Vertical divider ticks between segments
    ctx.strokeStyle = "rgba(215,176,102,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(i * segW, 28);
    ctx.lineTo(i * segW, H - 28);
    ctx.stroke();
  }

  // Horizontal bead dots along top and bottom channels
  for (let x = 12; x < W; x += 24) {
    ctx.fillStyle = "#e6c37d";
    ctx.beginPath();
    ctx.arc(x, 28, 2.2, 0, Math.PI * 2);
    ctx.arc(x, H - 28, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Generates an ornate circular antique bronze dais/platform texture for the 3D Particle Carousel.
 */
export function createPlatformTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  const cx = S / 2;
  const cy = S / 2;

  ctx.clearRect(0, 0, S, S);

  // Soft radial antique bronze base
  const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, S * 0.48);
  rg.addColorStop(0, "rgba(180,136,70,0.42)");
  rg.addColorStop(0.45, "rgba(92,62,28,0.52)");
  rg.addColorStop(0.78, "rgba(38,24,12,0.75)");
  rg.addColorStop(0.95, "rgba(18,10,5,0.45)");
  rg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Concentric engraved rings
  const radii = [0.46, 0.435, 0.39, 0.365, 0.28, 0.19];
  radii.forEach((r, idx) => {
    ctx.strokeStyle =
      idx === 0 || idx === 2
        ? "rgba(232,194,120,0.55)"
        : "rgba(205,162,88,0.28)";
    ctx.lineWidth = idx === 1 ? 2.5 : 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, S * r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Compass degree ticks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = S * (major ? 0.395 : 0.415);
    const r1 = S * 0.435;
    ctx.strokeStyle = major ? "rgba(240,206,136,0.55)" : "rgba(210,170,96,0.22)";
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Kawung inner petal ring
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * S * 0.322, cy + Math.sin(a) * S * 0.322);
    ctx.rotate(a + Math.PI / 2);
    ctx.strokeStyle = "rgba(226,186,108,0.34)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
