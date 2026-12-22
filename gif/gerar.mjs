// Gera profile/thera.gif: a cidade da home de therash.com.br se construindo, peça por peça.
// Uso: node gif/gerar.mjs [caminho do Chrome]. Precisa do Chrome, do ffmpeg no PATH e de internet
// (a fonte Geist vem do jsDelivr).
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const executa = promisify(execFile);
const chrome = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const LARGURA = 1200;
const ALTURA = 600;
const QPS = 20;
const QUADROS = 160;
const POR_FOLHA = 20; // o Chrome não fotografa mais de 16384 px de altura

const TINTA = '#1c1c19';
const ROXO = '#820ad1';
const LILAS = '#b57bee';

// Desenho isométrico, na mesma projeção do site: x desce para a direita, y para a esquerda, z sobe.
const em = ([x, y, z = 0]) => [470 + (x - y) * 0.6, 150 + (x + y) * 0.3 - z].map((n) => +n.toFixed(1));
const linha = (...p) => `M${p.map((q) => em(q).join(' ')).join('L')}`;
const face = (...p) => `${linha(...p)}Z`;
const area = (fill, ...p) => `<path fill="${fill}" d="${face(...p)}"/>`;
const chao = (x, y, X, Y, fill = '#fff') => area(fill, [x, y], [X, y], [X, Y], [x, Y]);

function caixa(x, y, w, d, h, { z = 0, topo = '#fff', esq = '#f0f0ea', dir = '#dadad2' } = {}) {
  const [X, Y, Z] = [x + w, y + d, z + h];
  return (
    area(esq, [x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]) +
    area(dir, [X, Y, z], [X, y, z], [X, y, Z], [X, Y, Z]) +
    area(topo, [x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z])
  );
}
function janelas(lado, de, ate, plano, n, z, h, fill = '#fff', vao = 0.35) {
  const passo = (ate - de) / n;
  const p = (a, alt) => (lado === 'esq' ? [a, plano, alt] : [plano, a, alt]);
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = de + passo * (i + vao / 2);
    const b = a + passo * (1 - vao);
    d += face(p(a, z), p(b, z), p(b, z + h), p(a, z + h));
  }
  return `<path fill="${fill}" d="${d}"/>`;
}
function arvore(x, y) {
  const [cx, cy] = em([x, y]);
  return `<path d="M${cx} ${cy}v-16"/><circle cx="${cx}" cy="${cy - 24}" r="11" fill="#fff"/>`;
}

const LOBO = readFileSync(join(import.meta.dirname, 'lobo.svg'), 'utf8').replace(/<\/?svg[^>]*>/g, '');
const LOGO = readFileSync(join(import.meta.dirname, 'logo.svg'), 'utf8').replace(/<\/?svg[^>]*>/g, '');

const [bx, by] = em([285, 60, 118]);
const [cx, cy] = em([655, 500, 62]);
const [dx, dy] = em([272, 470, 66]);
const [lx, ly] = em([800, 480, 138]);

// Cada prédio: o lote, que fica sempre no lugar, e as peças, na ordem em que são montadas. `alto` e
// `lado` afastam a placa do telhado, para uma não cobrir a outra.
const PREDIOS = [
  {
    placa: 'Prefeitura',
    teto: [100, 110, 118],
    alto: 44,
    lado: -24,
    lote: chao(10, 20, 200, 225),
    pecas: [
      caixa(30, 40, 140, 130, 70) + janelas('dir', 48, 162, 170, 5, 14, 40),
      caixa(22, 170, 156, 26, 10),
      [34, 62, 90, 118, 146].map((x) => caixa(x, 174, 10, 12, 52, { z: 10 })).join(''),
      caixa(22, 34, 156, 162, 12, { z: 62, topo: '#155eef', esq: '#06b6d4', dir: '#0e8fb0' }),
      caixa(76, 86, 48, 48, 34, { z: 74, topo: '#155eef' }),
    ],
  },
  {
    placa: 'Atendimento',
    teto: [285, 60, 172],
    alto: 14,
    lado: 12,
    lote: chao(225, 20, 395, 225),
    pecas: [
      caixa(250, 30, 72, 62, 58, { esq: '#2a2a28', dir: '#0a0a0a', topo: ROXO }) +
        janelas('esq', 256, 316, 92, 2, 12, 30),
      arvore(360, 150) + arvore(300, 190),
      `<path d="M${bx} ${by + 58}V${by}" stroke-width="2.4"/><path fill="#fff" stroke-width="1.8" d="M${bx - 42} ${by - 46}h84v42h-34l-12 14v-14h-38Z"/>` +
        [-18, 0, 18].map((d) => `<circle cx="${bx + d}" cy="${by - 25}" r="4.5" fill="${TINTA}" stroke="none"/>`).join(''),
    ],
  },
  {
    placa: 'Obra',
    teto: [550, 130, 98],
    alto: 56,
    lote: chao(505, 10, 890, 235),
    pecas: [
      ...[0, 1, 2].map(
        (a) =>
          [560, 640, 720, 795].map((x) => caixa(x, 188, 9, 9, 34, { z: 8 + a * 44 })).join('') +
          [50, 115].map((y) => caixa(795, y, 9, 9, 34, { z: 8 + a * 44 })).join('') +
          caixa(550, 34, 262, 170, 10, { z: a && a * 44 - 2, topo: a === 2 ? ROXO : '#fff' }) +
          (a === 2 ? `<g stroke="none">${area('url(#hachura)', [690, 34, 96], [812, 34, 96], [812, 204, 96], [690, 204, 96])}</g>` : ''),
      ),
      `<g stroke="${LILAS}"><path d="${linha([850, 60], [850, 60, 226])}${linha([858, 60], [858, 60, 226])}"/>` +
        `<path stroke-width=".8" d="${Array.from({ length: 11 }, (_, i) => linha([850, 60, i * 20], [858, 60, i * 20 + 20])).join('')}"/>` +
        `<path stroke-width="2" d="${linha([890, 60, 214], [610, 60, 214])}"/>` +
        `<path stroke-width=".9" d="${linha([610, 60, 214], [854, 60, 246], [890, 60, 214])}${linha([650, 60, 214], [650, 60, 168])}"/></g>` +
        caixa(630, 50, 40, 20, 10, { z: 158, topo: ROXO, esq: '#a94be0', dir: '#63069f' }),
    ],
  },
  {
    placa: 'Escola',
    teto: [85, 440, 72],
    alto: 48,
    lote:
      chao(10, 365, 190, 600) +
      chao(34, 490, 166, 580, '#e3eadd') +
      `<path d="${linha([100, 490], [100, 580])}${face([34, 518], [54, 518], [54, 552], [34, 552])}${face([146, 518], [166, 518], [166, 552], [146, 552])}"/>`,
    pecas: [0, 1].map(
      (a) =>
        caixa(26, 382, 148, 80, 32, { z: a * 32, topo: a ? '#2e623c' : '#fff' }) +
        janelas('esq', 32, 168, 462, 6, 9 + a * 30, 16, '#cfe0d2') +
        janelas('dir', 390, 454, 174, 3, 9 + a * 30, 16, '#a9c4af'),
    ),
  },
  {
    placa: 'Clínica',
    teto: [300, 450, 116],
    alto: 14,
    lote: chao(215, 365, 395, 600),
    pecas: [
      caixa(238, 400, 128, 110, 56, { topo: '#304563' }) +
        janelas('esq', 246, 330, 510, 3, 16, 26, '#a8dafb') +
        janelas('dir', 410, 500, 366, 3, 16, 26, '#a8dafb') +
        area('#304563', [336, 510], [358, 510], [358, 510, 38], [336, 510, 38]),
      `<g transform="translate(${dx - 32} ${dy - 40}) scale(.62)" stroke-width="2"><path fill="#a8dafb" d="M74 64C76 26 92 0 115 0S158 26 164 64Z"/><path fill="#4a9eff" d="M0 64C10 34 24 20 43 20S78 38 88 64Z"/></g>`,
      arvore(250, 566) + arvore(340, 566),
    ],
  },
  {
    placa: 'Oficina',
    teto: [590, 440, 58],
    alto: 48,
    lado: -34,
    lote: chao(505, 365, 690, 600),
    pecas: [
      caixa(520, 385, 150, 110, 52, { topo: '#0043ff' }) +
        janelas('esq', 526, 664, 495, 3, 0, 34, '#668eff', 0.2) +
        janelas('dir', 395, 485, 670, 2, 20, 18, '#e7f3f2'),
      `<g transform="translate(${cx - 34} ${cy - 22})"><path d="M22 44v18" stroke-width="2.4"/><circle cx="22" cy="22" r="22" fill="#0043ff"/><path fill="#e7f3f2" stroke="none" transform="scale(.29)" d="M118.4 105.6 105.6 96.9C99.2 104.8 90 109 79.5 109C62.2 109 50 95 50 76S62.2 43 79.5 43C90 43 99.2 47.2 105.6 55.1L118.4 46.4C109 34.5 95.4 28 79.5 28C58 28 44 38 34 54L22 62H1A76 76 0 0 0 1 90H22L34 98C44 114 58 124 79.5 124C95.4 124 109 117.5 118.4 105.6Z"/></g>`,
      caixa(560, 540, 58, 28, 9, { z: 5, topo: '#99b4ff', esq: '#668eff', dir: '#0043ff' }) +
        caixa(574, 542, 30, 24, 10, { z: 14, topo: '#99b4ff', esq: '#e7f3f2', dir: '#e7f3f2' }),
    ],
  },
  {
    placa: 'O seu sistema',
    teto: [800, 480, 196],
    alto: 8,
    lado: 32,
    lote:
      chao(710, 365, 890, 600) +
      `<g stroke="${ROXO}" stroke-width="2.4" stroke-dasharray="10 7">${chao(728, 385, 872, 580, '#f6ecfc')}</g>`,
    pecas: [
      ...[0, 1, 2].map(
        (a) =>
          caixa(752, 420, 96, 120, 32, { z: a * 32, topo: a === 2 ? LILAS : '#fff', esq: ROXO, dir: '#63069f' }) +
          janelas('esq', 758, 842, 540, 4, 9 + a * 32, 16, '#f6ecfc') +
          janelas('dir', 426, 534, 848, 5, 9 + a * 32, 16, '#d9b8f5'),
      ),
      `<path d="M${lx} ${ly + 42}V${ly}" stroke-width="2.4"/><rect x="${lx - 27}" y="${ly - 50}" width="54" height="54" rx="10" fill="${ROXO}" stroke="#fff" stroke-width="2"/>` +
        `<g stroke="none" transform="translate(${lx - 18} ${ly - 42}) scale(.088)">${LOBO.replaceAll(ROXO.toUpperCase(), LILAS)}</g>`,
    ],
  },
];

const [ox, oy] = em([450, 300]);
const TERRENO =
  area('#d3d3cb', [-20, 620], [920, 620], [920, 620, -14], [-20, 620, -14]) +
  area('#bdbdb4', [920, 620], [920, -20], [920, -20, -14], [920, 620, -14]) +
  chao(-20, -20, 920, 620, '#fafaf7') +
  `<g stroke="none">${chao(-20, 274, 920, 326, '#0043ff')}${chao(424, -20, 476, 620, '#0043ff')}<ellipse cx="${ox}" cy="${oy}" rx="78" ry="39" fill="#0043ff"/></g>` +
  `<g stroke="#fff" stroke-width="1.6" stroke-dasharray="9 8"><path d="${linha([-10, 300], [350, 300])}${linha([550, 300], [910, 300])}${linha([450, -10], [450, 200])}${linha([450, 400], [450, 610])}"/><ellipse cx="${ox}" cy="${oy}" rx="58" ry="29"/></g>` +
  `<ellipse cx="${ox}" cy="${oy}" rx="37" ry="18.5" fill="#e7f3f2"/>${arvore(450, 300)}`;

// Quadras roxas ao fundo, mais fortes à direita, longe do texto.
let quadras = '';
for (let l = -1; l < 15; l++)
  for (let c = 0; c < 15; c++) {
    if ((l + c) % 2) continue;
    const forca = [0.16, 0.3, 0.08, 0.42, 0.22][(l * 2 + c * 3 + 10) % 5] * Math.max(0, (c - 3) / 11);
    if (forca) quadras += `<path fill="${ROXO}" fill-opacity="${forca.toFixed(2)}" d="M${c * 92} ${l * 46 - 40}l80 40-80 40-80-40Z"/>`;
  }

/** Progresso de 0 a 1 a partir de `de`, durante `dura` segundos, freando no fim. */
const avanco = (t, de, dura) => 1 - (1 - Math.min(1, Math.max(0, (t - de) / dura))) ** 3;

// Começa e termina na cidade pronta: o laço não tem corte e, sem animação, a imagem já conta tudo.
const DESMONTA = 1.4;
const VAZIO = 2.2;
const inicio = (b) => (b < 6 ? 2.3 + b * 0.42 : 5.5);
const presenca = (t, b, i, n) =>
  t < VAZIO
    ? 1 - avanco(t, DESMONTA + b * 0.03 + (n - 1 - i) * 0.05, 0.3)
    : avanco(t, inicio(b) + i * 0.16, 0.4);

function placa(texto, x, y, p) {
  if (p <= 0) return '';
  const w = texto.length * 12 + 26;
  return (
    `<g opacity="${p}" transform="translate(0 ${(1 - p) * 14})"><rect x="${x - w / 2}" y="${y - 24}" width="${w}" height="36" rx="7" fill="#fff"/>` +
    `<text x="${x}" y="${y + 1.5}" text-anchor="middle" font-size="22" font-weight="500" fill="${TINTA}" stroke="none">${texto}</text></g>`
  );
}

function quadro(indice) {
  const t = indice / QPS;
  let predios = '';
  let placas = '';
  PREDIOS.forEach(({ placa: texto, teto, alto, lado = 0, lote, pecas }, b) => {
    predios += lote;
    pecas.forEach((peca, i) => {
      const p = presenca(t, b, i, pecas.length);
      if (p > 0) predios += `<g opacity="${Math.min(1, p * 1.6)}" transform="translate(0 ${(p - 1) * 90})">${peca}</g>`;
    });
    const p = presenca(t, b, pecas.length, pecas.length + 1);
    const [x, y] = em(teto);
    if (p > 0) placas += `<path opacity="${p}" d="M${x} ${y - alto + 10}V${y}"/>${placa(texto, x + lado, y - alto, p)}`;
  });
  const [vx, vy] = em([800, 480]);
  if (t > VAZIO) placas += placa('Terreno vago', vx, vy + 6, avanco(t, VAZIO, 0.3) - avanco(t, 5.3, 0.25));

  const frase = (linhas, p) =>
    p > 0 ? `<g opacity="${p}" fill="${LILAS}">${linhas.map((l, i) => `<text x="52" y="${496 + i * 50}">${l}</text>`).join('')}</g>` : '';
  const prontas = avanco(t, 2.4, 0.4) - avanco(t, 5.1, 0.25);
  const sua = t < VAZIO ? 1 - avanco(t, DESMONTA, 0.3) : avanco(t, 5.45, 0.4);

  return (
    `<rect width="${LARGURA}" height="${ALTURA}" fill="#0a0a0a"/>${quadras}` +
    `<g transform="translate(362 10) scale(.84)" stroke="${TINTA}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" fill="none"><g transform="translate(-60 -10)">${TERRENO}${predios}${placas}</g></g>` +
    `<g transform="translate(40 26) scale(.115)">${LOGO}</g>` +
    `<g font-size="46" font-weight="500" letter-spacing="-1.4" fill="#fff"><text x="52" y="396">A gente constrói</text><text x="52" y="446">soluções.</text>` +
    `${frase(['Algumas já', 'estão prontas.'], prontas)}${frase(['A sua pode ser', 'a próxima.'], sua)}</g>`
  );
}

const tmp = mkdtempSync(join(tmpdir(), 'thera-gif-'));
try {
  const estilo =
    '<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Geist;font-weight:100 900;src:url(https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/files/geist-latin-wght-normal.woff2)}*{margin:0}svg{display:block;overflow:hidden;font-family:Geist}</style>' +
    '<svg width="0" height="0"><pattern id="hachura" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><path d="M0 0V9" stroke="#fff" stroke-width="6"/></pattern></svg>';
  await Promise.all(
    Array.from({ length: QUADROS / POR_FOLHA }, async (_, f) => {
      const pagina = join(tmp, `${f}.html`);
      const saida = join(tmp, `folha-${f}.png`);
      const quadros = Array.from(
        { length: POR_FOLHA },
        (_, i) => `<svg width="${LARGURA}" height="${ALTURA}">${quadro(f * POR_FOLHA + i)}</svg>`,
      );
      writeFileSync(pagina, estilo + quadros.join(''));
      await executa(chrome, [
        ...['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1'],
        ...['--virtual-time-budget=5000', `--user-data-dir=${join(tmp, `perfil-${f}`)}`],
        ...[`--window-size=${LARGURA},${ALTURA * POR_FOLHA}`, `--screenshot=${saida}`, pathToFileURL(pagina).href],
      ]);
      if (!existsSync(saida)) throw new Error(`o Chrome não gerou ${saida}`);
    }),
  );
  await executa('ffmpeg', [
    ...['-v', 'error', '-y', '-framerate', '1', '-i', join(tmp, 'folha-%d.png'), '-filter_complex'],
    `untile=1x${POR_FOLHA},setpts=N/(${QPS}*TB),split[a][b];[a]palettegen=max_colors=128:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
    ...['-r', String(QPS), '-loop', '0', join(import.meta.dirname, '..', 'profile', 'thera.gif')],
  ]);
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
