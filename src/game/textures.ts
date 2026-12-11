import * as THREE from 'three';

export interface ProceduralTextures {
  trackMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  hitecSignMap: THREE.CanvasTexture;
  assignmentPaperMap: THREE.CanvasTexture;
  samosaMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // 1. Campus running track texture (warm terracotta/asphalt + lane lines + curb edges)
  const trackCanvas = document.createElement('canvas');
  trackCanvas.width = 512;
  trackCanvas.height = 512;
  const tCtx = trackCanvas.getContext('2d')!;
  tCtx.fillStyle = '#3e4756';
  tCtx.fillRect(0, 0, 512, 512);

  // Asphalt speckle grain
  for (let i = 0; i < 3600; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const shade = 52 + Math.floor(Math.random() * 28);
    tCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
    tCtx.fillRect(px, py, 2, 2);
  }

  // Left & Right warm campus brick shoulders
  tCtx.fillStyle = '#c85a3b';
  tCtx.fillRect(0, 0, 34, 512);
  tCtx.fillRect(478, 0, 34, 512);

  tCtx.strokeStyle = '#f8fafc';
  tCtx.lineWidth = 5;
  tCtx.beginPath();
  tCtx.moveTo(38, 0);
  tCtx.lineTo(38, 512);
  tCtx.moveTo(474, 0);
  tCtx.lineTo(474, 512);
  tCtx.stroke();

  // Dashed lane dividers for 3 lanes
  tCtx.strokeStyle = 'rgba(255, 248, 220, 0.72)';
  tCtx.lineWidth = 6;
  tCtx.setLineDash([36, 28]);
  tCtx.beginPath();
  tCtx.moveTo(182, 0);
  tCtx.lineTo(182, 512);
  tCtx.moveTo(330, 0);
  tCtx.lineTo(330, 512);
  tCtx.stroke();
  tCtx.setLineDash([]);

  const trackMap = finalizeTexture(trackCanvas, maxAniso, 1, 46);

  // 2. Sunny cartoon grass texture
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#5bb344';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    gCtx.fillStyle = Math.random() > 0.5 ? '#6bc453' : '#4a9e36';
    gCtx.fillRect(px, py, 5, 5);
  }
  const grassMap = finalizeTexture(grassCanvas, maxAniso, 28, 28);

  // 3. HITEC University red-brick & cream stone texture
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 256;
  brickCanvas.height = 256;
  const bCtx = brickCanvas.getContext('2d')!;
  bCtx.fillStyle = '#a83c32';
  bCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#c44b3f';
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      bCtx.fillRect(col * 32 + offset + 1, y + 1, 29, 13);
    }
  }
  const brickMap = finalizeTexture(brickCanvas, maxAniso, 4, 2);

  // 4. HITEC UNIVERSITY Main Signboard Texture
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 256;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#0f294a';
  sCtx.fillRect(0, 0, 1024, 256);
  sCtx.strokeStyle = '#f59e0b';
  sCtx.lineWidth = 14;
  sCtx.strokeRect(14, 14, 996, 228);

  sCtx.fillStyle = '#fbbf24';
  sCtx.font = '800 84px "Bricolage Grotesque", sans-serif';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText('HITEC UNIVERSITY', 512, 112);

  sCtx.fillStyle = '#e0f2fe';
  sCtx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  sCtx.fillText('TAXILA CAMPUS · CIRCLE TRACK', 512, 184);
  const hitecSignMap = finalizeTexture(signCanvas, maxAniso);

  // 5. Assignment Paper Texture
  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = 256;
  paperCanvas.height = 320;
  const pCtx = paperCanvas.getContext('2d')!;
  pCtx.fillStyle = '#fffdf7';
  pCtx.fillRect(0, 0, 256, 320);
  pCtx.fillStyle = '#1e3a8a';
  pCtx.fillRect(22, 26, 150, 18);
  pCtx.fillStyle = '#94a3b8';
  for (let line = 0; line < 7; line++) {
    pCtx.fillRect(22, 74 + line * 28, 210 - (line % 3) * 32, 8);
  }
  pCtx.strokeStyle = '#ef4444';
  pCtx.lineWidth = 6;
  pCtx.beginPath();
  pCtx.arc(196, 56, 32, 0, Math.PI * 2);
  pCtx.stroke();
  pCtx.fillStyle = '#ef4444';
  pCtx.font = '800 34px sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('A+', 196, 58);
  const assignmentPaperMap = finalizeTexture(paperCanvas, maxAniso);

  // 6. Crispy Samosa Texture
  const samCanvas = document.createElement('canvas');
  samCanvas.width = 256;
  samCanvas.height = 256;
  const smCtx = samCanvas.getContext('2d')!;
  smCtx.fillStyle = '#d9822b';
  smCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 380; i++) {
    smCtx.fillStyle = Math.random() > 0.45 ? '#e69b3a' : '#b8611a';
    smCtx.beginPath();
    smCtx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 0, Math.PI * 2);
    smCtx.fill();
  }
  const samosaMap = finalizeTexture(samCanvas, maxAniso);

  // 7. Radial Contact Shadow Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.needsUpdate = true;

  return {
    trackMap,
    grassMap,
    brickMap,
    hitecSignMap,
    assignmentPaperMap,
    samosaMap,
    contactShadowMap,
    dispose: () => {
      trackMap.dispose();
      grassMap.dispose();
      brickMap.dispose();
      hitecSignMap.dispose();
      assignmentPaperMap.dispose();
      samosaMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
