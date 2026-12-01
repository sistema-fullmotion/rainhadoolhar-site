/* Simulador de cílios: a cliente usa a própria foto, o rosto é lido no aparelho (a foto não sai do celular)
   e os cílios são desenhados sobre a pálpebra conforme técnica, desenho, curvatura, cor e tamanho. */
const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODELO = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// pálpebra superior, do canto interno para o externo
const OLHOS = [
  { lid: [133, 173, 157, 158, 159, 160, 161, 246, 33], sob: 105 },
  { lid: [362, 398, 384, 385, 386, 387, 388, 466, 263], sob: 334 },
];

export const OPCOES = {
  tecnica: [
    { id: "brasileiro", rotulo: "Volume brasileiro", fio: 2, abre: 7, grossura: 1.0, densidade: 52 },
    { id: "egipcio", rotulo: "Volume egípcio", fio: 3, abre: 9, grossura: 0.85, densidade: 54 },
    { id: "mega", rotulo: "Mega volume", fio: 6, abre: 12, grossura: 0.72, densidade: 60 },
    { id: "molhado", rotulo: "Efeito molhado", fio: 2, abre: 4, grossura: 1.05, densidade: 50, espinhos: true },
  ],
  desenho: [
    { id: "natural", rotulo: "Natural" },
    { id: "boneca", rotulo: "Boneca" },
    { id: "fox", rotulo: "Fox" },
    { id: "sirena", rotulo: "Sirena" },
  ],
  curvatura: [
    { id: "C", rotulo: "C", angulo: 16, reto: 0.0 },
    { id: "D", rotulo: "D", angulo: 30, reto: 0.0 },
    { id: "L", rotulo: "L", angulo: 38, reto: 0.45 },
  ],
  cor: [
    { id: "preto", rotulo: "Preto", rgb: [16, 12, 10] },
    { id: "marrom", rotulo: "Marrom", rgb: [72, 44, 28] },
  ],
  tamanho: [
    { id: "curto", rotulo: "Curto", fator: 0.36 },
    { id: "medio", rotulo: "Médio", fator: 0.44 },
    { id: "longo", rotulo: "Longo", fator: 0.53 },
  ],
};

const sino = (t, c, l) => Math.exp(-((t - c) * (t - c)) / (2 * l * l));
// comprimento relativo ao longo do olho (t = 0 canto interno, 1 canto externo)
const DESENHO = {
  natural: (t) => 0.55 + 0.45 * sino(t, 0.62, 0.32),
  boneca: (t) => 0.5 + 0.5 * sino(t, 0.48, 0.24),
  fox: (t) => 0.42 + 0.58 * Math.pow(t, 1.35),
  sirena: (t) => 0.45 + 0.55 * sino(t, 0.74, 0.2),
};
// quanto o fio abre para fora do rosto, em graus, ao longo do olho
const ABERTURA = {
  natural: (t) => -22 + 66 * t,
  boneca: (t) => -24 + 60 * t,
  fox: (t) => -18 + 76 * t,
  sirena: (t) => -20 + 70 * t,
};

function aleatorio(semente) {
  let s = semente >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const soma = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mult = (a, k) => [a[0] * k, a[1] * k];
const comp = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = comp(a) || 1; return [a[0] / l, a[1] / l]; };
const girar = (v, g) => { const r = (g * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };

// curva suave (Catmull-Rom) pelos pontos da pálpebra, amostrada por comprimento
function amostrar(pts, n) {
  const denso = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12, t2 = t * t, t3 = t2 * t;
      denso.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  denso.push(pts[pts.length - 1]);
  const acum = [0];
  for (let i = 1; i < denso.length; i++) acum.push(acum[i - 1] + comp(sub(denso[i], denso[i - 1])));
  const total = acum[acum.length - 1];
  const saida = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const alvo = (k / (n - 1)) * total;
    while (j < acum.length - 2 && acum[j + 1] < alvo) j++;
    const f = (alvo - acum[j]) / ((acum[j + 1] - acum[j]) || 1);
    const p = soma(denso[j], mult(sub(denso[j + 1], denso[j]), f));
    const tg = unit(sub(denso[Math.min(j + 1, denso.length - 1)], denso[Math.max(j - 1, 0)]));
    saida.push({ p, tg, t: k / (n - 1) });
  }
  return { pontos: saida, curva: denso };
}

// um fio: base, direção, comprimento, curvatura, grossura na raiz
function fio(ctx, base, dir, cima, L, curv, larg, cor, alfa) {
  const passos = 10, pts = [];
  for (let i = 0; i <= passos; i++) {
    const s = i / passos;
    const dobra = s <= curv.reto ? 0 : (s - curv.reto) / (1 - curv.reto);
    const d = unit(soma(mult(dir, 1 - dobra * dobra * Math.sin((curv.angulo * Math.PI) / 180)), mult(cima, dobra * dobra * Math.sin((curv.angulo * Math.PI) / 180))));
    pts.push(i === 0 ? base : soma(pts[i - 1], mult(d, L / passos)));
  }
  // traço por segmento: abaixo de ~0,7 px o fio some pela transparência, não vira pontilhado
  ctx.lineCap = "round";
  for (let i = 0; i < passos; i++) {
    const w = larg * Math.pow(1 - (i + 0.5) / passos, 1.1);
    ctx.lineWidth = Math.max(w, 0.6);
    ctx.strokeStyle = `rgba(${cor[0]},${cor[1]},${cor[2]},${alfa * Math.pow(Math.min(1, w / 0.6), 0.5)})`;
    ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
  }
  return pts[passos];
}

function olho(ctx, lm, w, h, olhoDef, esc, semente) {
  const P = (i) => [lm[i].x * w, lm[i].y * h];
  const lid = olhoDef.lid.map(P);
  const interno = lid[0], externo = lid[lid.length - 1];
  const W = comp(sub(externo, interno));
  const fora = unit(sub(externo, interno));
  let cima = [-fora[1], fora[0]];
  if ((P(olhoDef.sob)[0] - interno[0]) * cima[0] + (P(olhoDef.sob)[1] - interno[1]) * cima[1] < 0) cima = mult(cima, -1);
  const tec = esc.tecnica, cor = esc.cor.rgb, curv = esc.curvatura;
  const { pontos, curva } = amostrar(lid, tec.densidade);
  const rnd = aleatorio(semente);
  // linha da raiz: as extensões escurecem a linha dos cílios
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = `rgba(${cor[0]},${cor[1]},${cor[2]},0.5)`;
  ctx.lineWidth = W * 0.022;
  ctx.filter = `blur(${Math.max(0.5, W * 0.006)}px)`;
  ctx.beginPath();
  curva.forEach((q, i) => { const r = soma(q, mult(cima, -W * 0.006)); i ? ctx.lineTo(r[0], r[1]) : ctx.moveTo(r[0], r[1]); });
  ctx.stroke();
  ctx.restore();
  const larg = Math.max(W * 0.016, 1.4) * tec.grossura;
  ctx.save();
  ctx.filter = `blur(${Math.max(0, W * 0.0035 - 0.2).toFixed(2)}px)`;
  const espinhos = [];
  for (const { p, tg, t } of pontos) {
    if (t < 0.07) continue;
    let n = [-tg[1], tg[0]];
    if (n[0] * cima[0] + n[1] * cima[1] < 0) n = mult(n, -1);
    const ang = ABERTURA[esc.desenho.id](t) + (rnd() - 0.5) * 6;
    const lado = fora[0] * n[1] - fora[1] * n[0] > 0 ? -1 : 1; // gira na direção do canto externo
    const dir = unit(girar(n, ang * lado));
    const entrada = Math.min(1, (t - 0.07) / 0.18);
    const L = W * esc.tamanho.fator * DESENHO[esc.desenho.id](t) * (0.74 + 0.26 * Math.min(1, Math.abs(t - 0.42) / 0.5)) * (0.94 + rnd() * 0.12) * (0.55 + 0.45 * entrada);
    for (let k = 0; k < tec.fio; k++) {
      const abre = tec.fio === 1 ? 0 : (k / (tec.fio - 1) - 0.5) * tec.abre;
      const fino = tec.fio > 1 ? 0.75 : 1;
      const ponta = fio(ctx, soma(p, mult(cima, -W * 0.004)), unit(girar(dir, abre * lado)), cima, L * (0.92 + rnd() * 0.1), curv,
        larg * fino, cor, tec.fio >= 5 ? 0.7 : 0.9);
      if (tec.espinhos) espinhos.push({ t, ponta, base: p, L });
    }
  }
  // efeito molhado: fios agrupados em pontas
  if (tec.espinhos) {
    const grupos = 9;
    for (let g = 0; g < grupos; g++) {
      const t = 0.12 + (g / (grupos - 1)) * 0.86;
      const perto = espinhos.filter((e) => Math.abs(e.t - t) < 0.05);
      if (!perto.length) continue;
      const alvo = perto.reduce((a, e) => soma(a, e.ponta), [0, 0]);
      const centro = mult(alvo, 1 / perto.length);
      const base = perto[Math.floor(perto.length / 2)].base;
      const ext = soma(centro, mult(unit(sub(centro, base)), perto[0].L * 0.18));
      fio(ctx, base, unit(sub(ext, base)), cima, comp(sub(ext, base)), { angulo: 4, reto: 0 }, larg * 2.4, cor, 0.85);
    }
  }
  ctx.restore();
}

export function desenhar(ctx, img, lm, esc, mostrarDepois = true) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.drawImage(img, 0, 0, w, h);
  if (!mostrarDepois || !lm) return;
  OLHOS.forEach((o, i) => olho(ctx, lm, w, h, o, esc, 7 + i * 101));
}

let detector = null;
export async function lerRosto(img) {
  if (!detector) {
    const { FaceLandmarker, FilesetResolver } = await import(`${MP}/vision_bundle.mjs`);
    const arquivos = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
    detector = await FaceLandmarker.createFromOptions(arquivos, {
      baseOptions: { modelAssetPath: MODELO, delegate: "CPU" }, runningMode: "IMAGE", numFaces: 1,
    });
  }
  const r = detector.detect(img);
  return r.faceLandmarks && r.faceLandmarks[0] ? r.faceLandmarks[0] : null;
}
