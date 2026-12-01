"""Página /simulador/: a cliente testa os cílios na própria foto (pedido do Fabrício em 01/12/2026).
O rosto é lido no aparelho dela e a foto nunca sai do celular."""
from components import esc, link_whatsapp
from data import NEGOCIO
from head import render_head

TITULO = "Simulador de cílios no seu rosto | Rainha do Olhar"
DESCRICAO = ("Tire uma selfie e teste no seu rosto o volume brasileiro, o egípcio, o mega volume e o efeito molhado, "
             "com desenho, curvatura, cor e tamanho. A foto fica só no seu celular.")
GRUPOS = [
    ("tecnica", "Técnica", "egipcio"),
    ("desenho", "Desenho", "natural"),
    ("curvatura", "Curvatura", "D"),
    ("cor", "Cor", "preto"),
    ("tamanho", "Tamanho", "medio"),
]
MENSAGEM_PADRAO = "Oi, Laryssa! Testei o simulador de cílios do site e quero agendar."


def render_simulador(css_versao, gtm_id=None):
    n = NEGOCIO
    grupos = "".join(
        f'<div class="provador-grupo" role="group" aria-label="{esc(rotulo)}">'
        f'<p class="provador-rotulo">{esc(rotulo)}</p>'
        f'<div class="provador-opcoes" data-sim-grupo="{esc(grupo)}" data-sim-inicial="{esc(inicial)}"></div></div>'
        for grupo, rotulo, inicial in GRUPOS)
    zap = link_whatsapp(n["telefone_e164"], MENSAGEM_PADRAO)
    head = render_head(TITULO, DESCRICAO, "/simulador/", [], css_versao, gtm_id)
    corpo = f'''<main class="simulador">
<section class="sim-topo">
  <a href="/"><img class="sim-logo" src="/static/logo-lockup.png" alt="{esc(n['nome'])} Studio e Academy" width="398" height="178"></a>
  <p class="eyebrow">Simulador de cílios</p>
  <h1>Teste os cílios <em>no seu rosto.</em></h1>
  <p class="lead">Tire uma selfie de frente, com boa luz e olhando para a câmera. Depois é só tocar nas opções e ver como fica.</p>
  <p class="sim-privado">🔒 A foto fica só no seu celular. Nada é enviado para ninguém.</p>
</section>
<section class="sim-area">
  <div class="sim-palco" data-sim-palco>
    <label class="sim-enviar">
      <input type="file" accept="image/*" capture="user" data-sim-arquivo>
      <span class="btn btn-primario">Tirar selfie ou escolher foto</span>
      <small>Funciona melhor sem óculos e com o rosto inteiro na foto</small>
    </label>
    <div class="sim-foto" hidden data-sim-foto>
      <canvas data-sim-depois aria-label="Sua foto com os cílios escolhidos"></canvas>
      <canvas class="sim-antes" data-sim-antes aria-hidden="true"></canvas>
      <span class="sim-marca sim-marca-antes">Antes</span><span class="sim-marca sim-marca-depois">Depois</span>
      <input class="sim-regua" type="range" min="0" max="100" value="50" aria-label="Arraste para comparar antes e depois" data-sim-regua>
    </div>
    <p class="sim-aviso" role="status" aria-live="polite" data-sim-aviso></p>
  </div>
  <div class="provador-controles sim-controles">
    {grupos}
    <p class="sim-resumo">Seu olhar: <b data-sim-resumo aria-live="polite"></b></p>
    <a class="btn btn-whatsapp" href="{esc(zap)}" target="_blank" rel="noopener" data-cta="simulador-whatsapp" data-sim-whatsapp>Quero esse olhar · WhatsApp</a>
    <p class="sim-trocar"><button type="button" class="btn-texto sim-trocar-btn" data-sim-trocar hidden>Trocar a foto</button></p>
    <p class="sim-nota">É uma simulação para você ter uma ideia. No atendimento a Laryssa define com você o desenho certo pelo formato do seu olho e pelos seus fios naturais.</p>
  </div>
</section>
</main>
<footer class="rodape">
  <img src="/static/logo-monograma.png" alt="" width="46" height="50">
  <p>{esc(n['nome'])} · {esc(n['assinatura'])}</p>
  <p><a href="/">Studio</a> · <a href="{esc(n['instagram_url'])}" target="_blank" rel="noopener">@{esc(n['instagram_usuario'])}</a> · <a href="/academy/">Academy</a></p>
</footer>
<script type="module" src="/static/simulador-pagina.js?v={css_versao}"></script>
'''
    return head + corpo + "</body>\n</html>\n"
