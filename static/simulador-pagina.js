/* Tela do simulador: foto da cliente, opções, régua de antes e depois e WhatsApp com a escolha escrita. */
const { desenhar, lerRosto, OPCOES } = await import(new URL("./simulador.js" + new URL(import.meta.url).search, import.meta.url).href);

const NUMERO = "5521967748281";
const LADO_MAX = 1600;
const $ = (s) => document.querySelector(s);
const arquivo = $("[data-sim-arquivo]"), fotoBox = $("[data-sim-foto]"), enviar = $(".sim-enviar");
const depois = $("[data-sim-depois]"), antes = $("[data-sim-antes]"), regua = $("[data-sim-regua]");
const aviso = $("[data-sim-aviso]"), resumo = $("[data-sim-resumo]"), zap = $("[data-sim-whatsapp]"), trocar = $("[data-sim-trocar]");

const escolha = {};
let img = null, rosto = null;

const NOMES = {
  tecnica: (o) => o.rotulo.toLowerCase(),
  desenho: (o) => `desenho ${o.rotulo.toLowerCase()}`,
  curvatura: (o) => `curvatura ${o.rotulo}`,
  cor: (o) => `fio ${o.rotulo.toLowerCase()}`,
  tamanho: (o) => `tamanho ${o.rotulo.toLowerCase()}`,
};

function atualizarTexto() {
  const partes = Object.keys(NOMES).map((g) => NOMES[g](escolha[g]));
  resumo.textContent = partes.join(", ");
  const texto = `Oi, Laryssa! Testei o simulador de cílios do site e gostei de: ${partes.join(", ")}. Quero agendar!`;
  zap.href = `https://wa.me/${NUMERO}?text=${encodeURIComponent(texto)}`;
}

function redesenhar() {
  atualizarTexto();
  if (!img) return;
  desenhar(depois.getContext("2d"), img, rosto, escolha, true);
}

document.querySelectorAll("[data-sim-grupo]").forEach((caixa) => {
  const grupo = caixa.dataset.simGrupo;
  const lista = OPCOES[grupo];
  escolha[grupo] = lista.find((o) => o.id === caixa.dataset.simInicial) || lista[0];
  for (const o of lista) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "provador-opcao"; b.textContent = o.rotulo;
    b.setAttribute("aria-pressed", String(o === escolha[grupo]));
    b.addEventListener("click", () => {
      escolha[grupo] = o;
      caixa.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      redesenhar();
    });
    caixa.append(b);
  }
});
atualizarTexto();

function ajustarRegua() {
  const v = Number(regua.value);
  antes.style.clipPath = `inset(0 ${100 - v}% 0 0)`;
  fotoBox.style.setProperty("--corte", `${v}%`);
}
regua.addEventListener("input", ajustarRegua);

async function carregar(file) {
  aviso.textContent = "Lendo o seu rosto…";
  const url = URL.createObjectURL(file);
  const nova = new Image();
  nova.src = url;
  try { await nova.decode(); } catch { aviso.textContent = "Não consegui abrir essa foto. Tenta outra?"; return; }
  // reduz no aparelho: mais rápido e a foto original nem é tocada
  const k = Math.min(1, LADO_MAX / Math.max(nova.naturalWidth, nova.naturalHeight));
  let base = document.createElement("canvas");
  base.width = Math.round(nova.naturalWidth * k); base.height = Math.round(nova.naturalHeight * k);
  base.getContext("2d").drawImage(nova, 0, 0, base.width, base.height);
  URL.revokeObjectURL(url);
  let achado = null;
  try { achado = await lerRosto(base); } catch { aviso.textContent = "Não consegui carregar o simulador agora. Confere a internet e tenta de novo."; return; }
  if (!achado) { aviso.textContent = "Não achei o rosto. Tenta uma selfie de frente, com o rosto inteiro e boa luz."; return; }
  // recorta da testa até o nariz: os olhos ficam grandes na tela, que é onde está a diferença
  const px = (i) => [achado[i].x * base.width, achado[i].y * base.height];
  const esq = px(234)[0], dir = px(454)[0], topo = px(10)[1], nariz = px(1)[1], largRosto = dir - esq;
  const x0 = Math.max(0, esq - largRosto * 0.12), x1 = Math.min(base.width, dir + largRosto * 0.12);
  const y0 = Math.max(0, topo - largRosto * 0.05), y1 = Math.min(base.height, nariz + largRosto * 0.12);
  const corte = document.createElement("canvas");
  corte.width = Math.round(x1 - x0); corte.height = Math.round(y1 - y0);
  corte.getContext("2d").drawImage(base, x0, y0, corte.width, corte.height, 0, 0, corte.width, corte.height);
  let noCorte = null;
  try { noCorte = await lerRosto(corte); } catch { noCorte = null; }
  if (noCorte) { achado = noCorte; base = corte; }
  img = base; rosto = achado;
  for (const c of [depois, antes]) { c.width = base.width; c.height = base.height; }
  desenhar(antes.getContext("2d"), img, null, escolha, false);
  redesenhar();
  enviar.hidden = true; fotoBox.hidden = false; trocar.hidden = false;
  regua.value = 50; ajustarRegua();
  aviso.textContent = "Pronto! Arraste a bolinha para ver o antes e toque nas opções.";
}

arquivo.addEventListener("change", () => { if (arquivo.files[0]) carregar(arquivo.files[0]); });
trocar.addEventListener("click", () => { arquivo.value = ""; arquivo.click(); });

// teste local: /simulador/?teste=/fotos/x.jpg
const teste = new URLSearchParams(location.search).get("teste");
if (teste && /^\/(fotos|_teste)\//.test(teste)) {
  fetch(teste).then((r) => r.blob()).then(carregar).then(() => { document.title = "pronto"; });
}
