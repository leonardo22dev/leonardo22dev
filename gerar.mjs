// Gera o README.md do perfil e as imagens de assets/ a partir de perfil.json.
// Uso: node gerar.mjs      (edite só o perfil.json; os gerados são sobrescritos)
//
// O visual é de desenho técnico: papel milimetrado, linhas de cota, vista de
// peça com linhas de centro e carimbo no canto. Tudo desenhado em SVG por este
// arquivo — nenhuma imagem externa, nenhum serviço de badge.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const aqui = (arq) => new URL(arq, import.meta.url);
const p = JSON.parse(readFileSync(aqui("./perfil.json"), "utf8"));
const C = p.cores;

const MONO = "'Consolas','DejaVu Sans Mono','Courier New',monospace";
const TIT = "'Arial Narrow','Liberation Sans Narrow','Franklin Gothic Medium',Impact,sans-serif";
const TXT = "'Segoe UI',Helvetica,Arial,sans-serif";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v) => Math.round(v * 10) / 10;
const alto = (s) => String(s).toUpperCase();

// Largura aproximada de um texto. Não existe medição de fonte aqui dentro, então
// é estimativa por família — suficiente pra centralizar e pra dimensionar caixa.
const FATOR = { mono: 0.602, tit: 0.522, txt: 0.527 };
const largura = (texto, tamanho, familia) => String(texto).length * tamanho * FATOR[familia];

function quebrar(texto, max) {
  const linhas = [""];
  for (const palavra of String(texto).split(/\s+/)) {
    const atual = linhas[linhas.length - 1];
    if (atual && (atual + " " + palavra).length > max) linhas.push(palavra);
    else linhas[linhas.length - 1] = atual ? atual + " " + palavra : palavra;
  }
  return linhas;
}

// ------------------------------------------------------------- primitivas --

// Papel milimetrado: duas escalas, a fina de 12 e a grossa de 60.
function grade(prefixo) {
  return `<pattern id="${prefixo}-fina" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="${C.grade}" stroke-width="1"/></pattern>
  <pattern id="${prefixo}-grossa" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="${C.grade}" stroke-width="1.7"/></pattern>`;
}

// Marcas de corte nos quatro cantos, como folha de plotter.
function cantos(W, H, margem = 14, braco = 16, cor = C.linha) {
  const m = margem, b = braco;
  return [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]
    .map(([x, y, dx, dy]) => `<path d="M${x} ${y + dy * b}V${y}H${x + dx * b}" fill="none" stroke="${cor}" stroke-width="1.3" opacity=".75"/>`)
    .join("");
}

// Linha de cota com seta nas duas pontas e o rótulo no meio, sobre o fundo.
function cota(x1, x2, y, rotulo, cor = C.destaque) {
  const seta = (x, dir) => `<path d="M${x} ${y} l${dir * 10} -3.6 l0 7.2Z" fill="${cor}"/>`;
  const meio = (x1 + x2) / 2;
  const larg = largura(rotulo, 13, "mono") + rotulo.length * 2.6 + 22;
  return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${cor}" stroke-width="1.2"/>
  <line x1="${x1}" y1="${y - 7}" x2="${x1}" y2="${y + 7}" stroke="${cor}" stroke-width="1.2"/>
  <line x1="${x2}" y1="${y - 7}" x2="${x2}" y2="${y + 7}" stroke="${cor}" stroke-width="1.2"/>
  ${seta(x1, 1)}${seta(x2, -1)}
  <rect x="${n(meio - larg / 2)}" y="${y - 10}" width="${n(larg)}" height="20" fill="${C.fundo}"/>
  <text x="${meio}" y="${y + 4.5}" text-anchor="middle" font-family="${MONO}" font-size="13" letter-spacing="2.6" fill="${cor}">${esc(rotulo)}</text>`;
}

// Carimbo: a tabela do canto da prancha. Cada linha é rótulo + valor.
function carimbo(x, y, larg, linhas) {
  const alturaLinha = 26, H = alturaLinha * linhas.length;
  const celulas = linhas.map((linha, i) => {
    const topo = y + i * alturaLinha;
    const divisoria = i ? `<line x1="${x}" y1="${topo}" x2="${x + larg}" y2="${topo}" stroke="${C.borda}" stroke-width="1.2"/>` : "";
    const campos = linha.map((campo, j) => {
      const cx = x + (larg / linha.length) * j;
      const vertical = j ? `<line x1="${cx}" y1="${topo}" x2="${cx}" y2="${topo + alturaLinha}" stroke="${C.borda}" stroke-width="1.2"/>` : "";
      return `${vertical}<text x="${cx + 10}" y="${topo + 11}" font-family="${MONO}" font-size="8" letter-spacing="1.6" fill="${C.suave}">${esc(alto(campo[0]))}</text>
      <text x="${cx + 10}" y="${topo + 22}" font-family="${MONO}" font-size="12.5" letter-spacing="1" fill="${C.texto}">${esc(campo[1])}</text>`;
    }).join("");
    return divisoria + campos;
  }).join("");
  return `<rect x="${x}" y="${y}" width="${larg}" height="${H}" fill="${C.painel}" fill-opacity=".86" stroke="${C.borda}" stroke-width="1.5"/>${celulas}`;
}

// Vista de uma peça furada: linhas de centro, furação e um anel tracejado girando.
function peca(cx, cy, R) {
  const centro = (x1, y1, x2, y2) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${C.linha}" stroke-width="1.2" stroke-dasharray="30 7 5 7"/>`;
  const furos = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    return `<circle cx="${n(cx + Math.cos(a) * R * 0.7)}" cy="${n(cy + Math.sin(a) * R * 0.7)}" r="${n(R * 0.082)}" fill="${C.fundo}" stroke="${C.linha}" stroke-width="1.5"/>`;
  }).join("");
  return `<circle cx="${cx}" cy="${cy}" r="${n(R * 2)}" fill="url(#halo)"/>
  ${centro(cx - R * 1.26, cy, cx + R * 1.26, cy)}${centro(cx, cy - R * 1.26, cx, cy + R * 1.26)}
  <circle cx="${cx}" cy="${cy}" r="${n(R * 1.13)}" fill="none" stroke="${C.destaque}" stroke-width="1.4" stroke-dasharray="3 11" opacity=".75">
    <animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="46s" repeatCount="indefinite"/>
  </circle>
  <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.linha}" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${n(R * 0.7)}" fill="none" stroke="${C.linha}" stroke-width="1.1" stroke-dasharray="26 6 4 6" opacity=".8"/>
  ${furos}
  <circle cx="${cx}" cy="${cy}" r="${n(R * 0.33)}" fill="${C.fundo}" stroke="${C.destaque}" stroke-width="1.8"/>
  <circle cx="${cx}" cy="${cy}" r="3" fill="${C.destaque}"><animate attributeName="opacity" values="1;.25;1" dur="3.4s" repeatCount="indefinite"/></circle>
  <path d="M${n(cx + R * 0.7)} ${n(cy - R * 0.7)} l${n(R * 0.42)} -${n(R * 0.3)} h26" fill="none" stroke="${C.destaque}" stroke-width="1.2"/>
  <text x="${n(cx + R * 1.0)}" y="${n(cy - R * 1.02)}" font-family="${MONO}" font-size="11" letter-spacing="1.3" fill="${C.destaque}">8 x &#216;${Math.round(R * 0.164)}</text>`;
}

// ----------------------------------------------------------------- banner --

function banner() {
  const W = 1200, H = 400;
  const nome = alto(p.nome);
  const ALVO = 652; // largura máxima do nome, e também o vão da linha de cota
  const tamanho = Math.min(96, Math.floor(ALVO / Math.max(nome.length * FATOR.tit, 1)));
  // textLength trava a largura real do desenho. Sem isso, uma máquina sem Arial
  // Narrow renderiza o nome mais largo e ele atropela a vista da peça.
  const larguraNome = Math.min(ALVO, largura(nome, tamanho, "tit"));
  const baseNome = 182;
  const K = p.carimbo ?? {};

  const regua = Array.from({ length: Math.floor(H / 12) }, (_, i) => {
    const y = i * 12, comprido = y % 60 === 0;
    return `<line x1="30" y1="${y}" x2="${comprido ? 46 : 38}" y2="${y}" stroke="${comprido ? C.linha : C.grade}" stroke-width="${comprido ? 1.4 : 1}"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(p.nome)} &#183; ${esc(p.titulo)}">
<defs>
  ${grade("bn")}
  <radialGradient id="halo"><stop offset="0" stop-color="${C.destaque}" stop-opacity=".14"/><stop offset="1" stop-color="${C.destaque}" stop-opacity="0"/></radialGradient>
  <clipPath id="folha"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#folha)">
  <rect width="${W}" height="${H}" fill="${C.fundo}"/>
  <rect width="${W}" height="${H}" fill="url(#bn-fina)"/>
  <rect width="${W}" height="${H}" fill="url(#bn-grossa)"/>
  ${regua}
  ${peca(974, 172, 104)}
  <line x1="72" y1="70" x2="72" y2="86" stroke="${C.destaque}" stroke-width="2"/>
  <text x="86" y="84" font-family="${MONO}" font-size="13" letter-spacing="6" fill="${C.suave}">${esc(alto(p.selo))}</text>
  <text x="72" y="${baseNome}" font-family="${TIT}" font-size="${tamanho}" textLength="${n(larguraNome)}" lengthAdjust="spacing" fill="${C.texto}">${esc(nome)}</text>
  <rect x="72" y="198" width="210" height="4" fill="${C.destaque}"><animate attributeName="width" values="210;300;210" dur="6s" repeatCount="indefinite"/></rect>
  <line x1="72" y1="206" x2="72" y2="236" stroke="${C.linha}" stroke-width="1"/>
  <line x1="${n(72 + larguraNome)}" y1="206" x2="${n(72 + larguraNome)}" y2="236" stroke="${C.linha}" stroke-width="1"/>
  ${cota(72, n(72 + larguraNome), 232, alto(p.titulo))}
  <text x="72" y="272" font-family="${TXT}" font-size="17.5" fill="${C.texto}" opacity=".92">${esc(p.frase)}</text>
  ${p.rodape ? `<line x1="72" y1="332" x2="112" y2="332" stroke="${C.linha}" stroke-width="1.3"/>
  <text x="124" y="337" font-family="${MONO}" font-size="12" letter-spacing="2.2" fill="${C.suave}">${esc(alto(p.rodape))}</text>` : ""}
  ${carimbo(860, 300, 300, [
    [["desenho", K.desenho ?? "PERFIL-001"]],
    [["escala", K.escala ?? "1:1"], ["folha", K.folha ?? "01/01"]],
    [["rev.", K.revisao ?? "2026"], ["autor", p.nome.split(" ").map((x) => x[0]).join("").toUpperCase()]],
  ])}
  ${cantos(W, H)}
  <rect x=".9" y=".9" width="${W - 1.8}" height="${H - 1.8}" rx="16" fill="none" stroke="${C.borda}" stroke-width="1.8"/>
</g>
</svg>`;
}

// -------------------------------------------------------- título de seção --

function tituloSecao(numero, titulo, total = 4) {
  const W = 1200, H = 84;
  const barras = Array.from({ length: total }, (_, i) =>
    `<rect x="${W - 232 + i * 50} " y="38" width="42" height="6" rx="1" fill="${i < numero ? C.destaque : C.borda}" opacity="${i < numero ? 1 : 0.85}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(titulo)}">
<defs>${grade("sc" + numero)}</defs>
<rect x=".9" y=".9" width="${W - 1.8}" height="${H - 1.8}" rx="12" fill="${C.painel}" stroke="${C.borda}" stroke-width="1.8"/>
<rect x=".9" y=".9" width="${W - 1.8}" height="${H - 1.8}" rx="12" fill="url(#sc${numero}-fina)"/>
<rect x="20" y="15" width="54" height="54" rx="4" fill="${C.fundo}" stroke="${C.destaque}" stroke-width="1.6"/>
<text x="47" y="55" text-anchor="middle" font-family="${TIT}" font-size="34" fill="${C.destaque}">${String(numero).padStart(2, "0")}</text>
<line x1="90" y1="16" x2="90" y2="68" stroke="${C.borda}" stroke-width="1.4" stroke-dasharray="4 5"/>
<text x="110" y="54" font-family="${TIT}" font-size="40" letter-spacing="2.5" fill="${C.texto}">${esc(alto(titulo))}</text>
${barras}
<text x="${W - 28}" y="46" text-anchor="end" font-family="${MONO}" font-size="12" letter-spacing="2" fill="${C.suave}">${String(numero).padStart(2, "0")}/${String(total).padStart(2, "0")}</text>
</svg>`;
}

// ------------------------------------------------------------- etiquetas  --

// Etiquetas quadradas com uma barra de destaque à esquerda, tipo lista de peças.
function etiquetas(itens, W, margem, yInicial, tamanhoFonte, cor) {
  const alt = tamanhoFonte + 20;
  let x = margem, y = yInicial, svg = "";
  for (const item of itens) {
    const larg = Math.round(largura(item, tamanhoFonte, "txt") + 30);
    if (x + larg > W - margem) { x = margem; y += alt + 10; }
    svg += `<rect x="${x}" y="${y}" width="${larg}" height="${alt}" rx="3" fill="${C.fundo}" stroke="${C.borda}" stroke-width="1.4"/>
    <rect x="${x}" y="${y}" width="3" height="${alt}" rx="1.5" fill="${C.destaque}"/>
    <text x="${x + larg / 2 + 1.5}" y="${y + alt / 2 + tamanhoFonte * 0.35}" text-anchor="middle" font-family="${TXT}" font-size="${tamanhoFonte}" font-weight="600" fill="${cor}">${esc(item)}</text>`;
    x += larg + 10;
  }
  return { svg, fim: y + alt };
}

function tecnologias() {
  const W = 1200, { svg, fim } = etiquetas(p.tecnologias, W, 26, 24, 20, C.texto), H = fim + 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(p.tecnologias.join(", "))}">
<defs>${grade("tc")}</defs>
<rect x=".9" y=".9" width="${W - 1.8}" height="${H - 1.8}" rx="12" fill="${C.painel}" stroke="${C.borda}" stroke-width="1.8"/>
<rect x=".9" y=".9" width="${W - 1.8}" height="${H - 1.8}" rx="12" fill="url(#tc-fina)"/>
${svg}</svg>`;
}

// --------------------------------------------------------------- cartões  --

function cartao(proj, i) {
  const W = 590, H = 250;
  const linhas = quebrar(proj.descricao, 62).slice(0, 4);
  const { svg: tags } = etiquetas(proj.tags ?? [], W, 24, 178, 13, C.suave);
  const temLink = Boolean(proj.link);
  const rodape = proj.acesso ? `<text x="24" y="236" font-family="${MONO}" font-size="11.5" letter-spacing="1" fill="${C.suave}">${esc(alto(proj.acesso))}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(proj.nome)}: ${esc(proj.descricao)}">
<defs>${grade("cd" + i)}</defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${C.painel}" stroke="${C.borda}" stroke-width="2"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="url(#cd${i}-fina)"/>
<text x="24" y="36" font-family="${MONO}" font-size="12.5" letter-spacing="3.4" fill="${C.destaque}">FOLHA ${String(i + 1).padStart(2, "0")}</text>
<text x="24" y="76" font-family="${TIT}" font-size="34" letter-spacing="1" fill="${C.texto}">${esc(alto(proj.nome))}</text>
<rect x="24" y="88" width="46" height="3" fill="${C.destaque}"/>
${linhas.map((l, j) => `<text x="24" y="${116 + j * 22}" font-family="${TXT}" font-size="16" fill="${C.suave}">${esc(l)}</text>`).join("")}
${tags}
<line x1="1" y1="${H - 44}" x2="${W - 1}" y2="${H - 44}" stroke="${C.borda}" stroke-width="1.5"/>
${rodape}
<text x="${W - 24}" y="236" text-anchor="end" font-family="${MONO}" font-size="13.5" font-weight="700" letter-spacing="2.2" fill="${temLink ? C.destaque : C.suave}" opacity="${temLink ? 1 : 0.7}">${esc(temLink ? alto(p.textoBotaoProjeto) + "  \u2197" : alto(p.textoSemLink))}</text>
${cantos(W, H, 10, 11, C.borda)}
</svg>`;
}

function botao(rotulo) {
  const W = Math.round(largura(alto(rotulo), 17, "mono") + rotulo.length * 2.4 + 72), H = 52;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(rotulo)}">
<rect x="1.2" y="1.2" width="${W - 2.4}" height="${H - 2.4}" rx="5" fill="${C.painel}" stroke="${C.destaque}" stroke-width="1.8"/>
<rect x="1.2" y="1.2" width="4" height="${H - 2.4}" fill="${C.destaque}"/>
<text x="${W / 2 + 2}" y="33" text-anchor="middle" font-family="${MONO}" font-size="17" font-weight="700" letter-spacing="2.4" fill="${C.destaque}">${esc(alto(rotulo))} \u2197</text>
</svg>`;
}

// ---------------------------------------------------------------- escrita --

if (existsSync(aqui("./assets/"))) rmSync(aqui("./assets/"), { recursive: true });
mkdirSync(aqui("./assets/"));
const gravar = (nome, conteudo) => writeFileSync(aqui("./assets/" + nome), conteudo);

const S = p.secoes;
gravar("banner.svg", banner());
gravar("secao-1.svg", tituloSecao(1, S.sobre));
gravar("secao-2.svg", tituloSecao(2, S.tecnologias));
gravar("secao-3.svg", tituloSecao(3, S.projetos));
gravar("secao-4.svg", tituloSecao(4, S.contatos));
gravar("tecnologias.svg", tecnologias());
p.projetos.forEach((proj, i) => gravar(`projeto-${i + 1}.svg`, cartao(proj, i)));
const contatos = p.contatos.filter((c) => c.link);
contatos.forEach((c, i) => gravar(`contato-${i + 1}.svg`, botao(c.rotulo)));

// O "?v=" muda junto com a imagem, senão o GitHub serve a versão antiga do cache.
const versao = (arq) => createHash("sha1").update(readFileSync(aqui("./assets/" + arq))).digest("hex").slice(0, 8);
const img = (arq, alt, larg = "100%") => `<img src="assets/${arq}?v=${versao(arq)}" width="${larg}" alt="${esc(alt)}">`;

const corpo = [
  `<p align="center">${img("banner.svg", `${p.nome} \u00b7 ${p.titulo}`)}</p>`,
  `<p>${img("secao-1.svg", S.sobre)}</p>`,
  ...p.sobre.map((t) => `<p>${esc(t)}</p>`),
  `<p>${img("secao-2.svg", S.tecnologias)}</p>`,
  `<p>${img("tecnologias.svg", p.tecnologias.join(", "))}</p>`,
  `<p>${img("secao-3.svg", S.projetos)}</p>`,
  `<p>\n${p.projetos.map((proj, i) => {
    const cartaoImg = img(`projeto-${i + 1}.svg`, `${proj.nome}: ${proj.descricao}`, "49%");
    return proj.link ? `<a href="${esc(proj.link)}">${cartaoImg}</a>` : cartaoImg;
  }).join("\n")}\n</p>`,
  ...(contatos.length ? [
    `<p>${img("secao-4.svg", S.contatos)}</p>`,
    `<p align="center">\n${contatos.map((c, i) => `<a href="${esc(c.link)}"><img src="assets/contato-${i + 1}.svg?v=${versao(`contato-${i + 1}.svg`)}" height="44" alt="${esc(c.rotulo)}"></a>`).join("\n")}\n</p>`,
  ] : []),
].join("\n\n");

writeFileSync(aqui("./README.md"), `<!-- Gerado por gerar.mjs a partir de perfil.json. Não edite este arquivo. -->\n\n${corpo}\n`);

const embutido = corpo.replace(/src="assets\/([^"?]+)[^"]*"/g,
  (_, arq) => `src="data:image/svg+xml;base64,${readFileSync(aqui("./assets/" + arq)).toString("base64")}"`);
writeFileSync(aqui("./previa.html"), `<!doctype html><meta charset="utf-8"><title>Prévia do perfil</title>
<body style="margin:0;background:#0d1117;color:#e6edf3;font:16px/1.6 'Segoe UI',Helvetica,Arial,sans-serif">
<div style="max-width:900px;margin:24px auto;padding:28px;border:1px solid #30363d;border-radius:8px">
${embutido}
</div></body>
`);

console.log(`Gerado: README.md, previa.html e ${p.projetos.length + contatos.length + 6} imagens em assets/.`);
