#!/usr/bin/env node
/**
 * Auditoría de cumplimiento: Estándar GUI v4.0 + Anexo v4.1  (SOLO LECTURA, no modifica nada)
 *
 * Uso (desde la raíz del frontend):
 *   node audit-gui.mjs --docs docs/Estandar_GUI_v4_0.md docs/Anexo_Refinamiento_Visual_v4_1.md
 *
 * Opciones:
 *   --src <dir>       carpeta a escanear            (por defecto: src)
 *   --tokens <file>   archivo de tokens             (por defecto: src/shared/styles/tokens.css)
 *   --docs <a> <b>    documentos del estándar para cruzar tokens (opcional)
 *   --out <file>      informe en Markdown           (por defecto: auditoria-gui.md)
 *   --ci              termina con código 1 si hay hallazgos de severidad "error"
 */
import fs from 'node:fs';
import path from 'node:path';

// ───────────────────────── argumentos ─────────────────────────
const args = process.argv.slice(2);
const opt = { src: 'src', tokens: 'src/shared/styles/tokens.css', docs: [], out: 'auditoria-gui.md', ci: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--src') opt.src = args[++i];
  else if (a === '--tokens') opt.tokens = args[++i];
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--ci') opt.ci = true;
  else if (a === '--docs') while (args[i + 1] && !args[i + 1].startsWith('--')) opt.docs.push(args[++i]);
}
if (!fs.existsSync(opt.src)) {
  console.error(`No existe la carpeta "${opt.src}". Ejecuta el script desde la raíz del frontend o usa --src.`);
  process.exit(2);
}

// ───────────────────────── utilidades ─────────────────────────
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage', 'build', '.vite']);
const norm = (p) => p.split(path.sep).join('/');
const isTest = (f) => /(\.spec\.|\.test\.|__tests__|\/tests?\/)/.test(f);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(vue|css|ts|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Devuelve [{l, b}] con el bloque (template/script/style/none) de cada línea. */
function withBlocks(file, text) {
  const lines = text.split(/\r?\n/);
  if (file.endsWith('.css')) return lines.map((l) => ({ l, b: 'style' }));
  if (!file.endsWith('.vue')) return lines.map((l) => ({ l, b: 'script' }));
  let cur = 'none';
  return lines.map((l) => {
    const open = l.match(/^<(template|script|style)\b/);
    if (open) cur = open[1];
    const rec = { l, b: cur };
    if (/^<\/(template|script|style)>/.test(l)) cur = 'none';
    return rec;
  });
}

const stripVar = (s) => s.replace(/var\([^)]*\)/g, '');
const decl = (l, prop) => {
  const m = l.match(new RegExp('(?:^|[\\s;{])(?:' + prop + ')\\s*:\\s*([^;}]*)'));
  return m ? m[1].trim() : null;
};
const SCALE = new Set([0, 4, 8, 12, 16, 20, 24, 32, 40, 48]); // v4.0 §2.4
const SPACING_PROP = '(?:padding|margin)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?|(?:row-|column-)?gap';

// ───────────────────────── reglas ─────────────────────────
// sev: error = viola una regla explícita del estándar · warn = revisar · info = decisión o revisión manual
const rules = [
  {
    id: 'color-literal', sev: 'error', ref: 'v4.0 §8.1.1', blocks: ['style'],
    desc: 'Color literal (#hex, rgb(), hsl() o nombre de color) fuera de tokens.css',
    test: (l) => {
      const code = l.trim();
      if (code.startsWith('/*') || code.startsWith('*') || code.startsWith('//')) return null;
      if (/\{\s*$/.test(code)) return null; // línea de selector (evita falsos positivos como #add)
      if (/#[0-9a-fA-F]{3,8}\b/.test(code) || /\b(?:rgba?|hsla?)\(/.test(code)) return 'color literal';
      if (/(?:color|background(?:-color)?|border(?:-[a-z]+)*|fill|stroke|outline(?:-color)?)\s*:\s*[^;]*\b(?:white|black|gray|grey|red|blue|green|orange|yellow|purple|pink|navy)\b/i.test(code)) return 'nombre de color';
      return null;
    },
  },
  {
    id: 'color-literal-template', sev: 'error', ref: 'v4.0 §8.1.1', blocks: ['template'],
    desc: 'Color literal en atributos style/fill/stroke/color del template',
    test: (l) => /(?:style\s*=|:style\s*=|\b(?:fill|stroke|color|background)\s*=)\s*["'][^"']*(?:#[0-9a-fA-F]{3,8}\b|rgba?\()/.test(l) ? 'color en template' : null,
  },
  {
    id: 'color-literal-script', sev: 'info', ref: 'excepción documentada (paletaAzules)', blocks: ['script'],
    desc: 'HEX dentro de <script> (solo es válido si es lógica de gráficos, p. ej. paletaAzules)',
    test: (l, c) => (!c.isTokens && /#[0-9a-fA-F]{6}\b/.test(l) && !l.trim().startsWith('//') ? 'hex en script' : null),
  },
  {
    id: 'font-size-literal', sev: 'error', ref: 'v4.0 §8.1.2', blocks: ['style'],
    desc: 'font-size / font literal',
    test: (l) => {
      for (const p of ['font-size', 'font']) {
        const v = decl(l, p);
        if (v !== null && !/^(var\(|inherit|initial|unset)/.test(v)) return `${p}: ${v}`;
      }
      return null;
    },
  },
  {
    id: 'font-weight-literal', sev: 'error', ref: 'v4.0 §8.1.2', blocks: ['style'],
    desc: 'font-weight literal',
    test: (l) => { const v = decl(l, 'font-weight'); return v !== null && !/^(var\(|inherit|initial|unset)/.test(v) ? `font-weight: ${v}` : null; },
  },
  {
    id: 'font-family-literal', sev: 'error', ref: 'v4.0 §2.3', blocks: ['style'],
    desc: 'font-family fuera de var(--fuente-base)',
    test: (l) => { const v = decl(l, 'font-family'); return v !== null && !/^(var\(|inherit)/.test(v) ? `font-family: ${v}` : null; },
  },
  {
    id: 'radius-literal', sev: 'error', ref: 'v4.0 §8.1.3 / v4.1 §2.6', blocks: ['style'],
    desc: 'border-radius literal (solo se permiten tokens, 0 y 50%)',
    test: (l) => {
      const v = decl(l, 'border(?:-[a-z]+)*-radius');
      if (v === null) return null;
      const rest = stripVar(v).trim();
      if (rest === '' || /^(0|50%|inherit)(\s+(0|50%))*$/.test(rest) || !/\d/.test(rest) || /^(0\s*)+$/.test(rest.replace(/\s+/g, ' '))) return null;
      return `border-radius: ${v}`;
    },
  },
  {
    id: 'shadow-literal', sev: 'error', ref: 'v4.0 §8.1.3 / v4.1 §2.3', blocks: ['style'],
    desc: 'box-shadow literal (solo tokens --sombra-*)',
    test: (l) => {
      const v = decl(l, 'box-shadow');
      if (v === null) return null;
      const rest = stripVar(v).replace(/\bnone\b|inherit/g, '').trim();
      return /\d/.test(rest) ? `box-shadow: ${v}` : null;
    },
  },
  {
    id: 'spacing-off-scale', sev: 'warn', ref: 'v4.0 §2.4', blocks: ['style'],
    desc: 'padding/margin/gap fuera de la escala 0·4·8·12·16·20·24·32·40·48',
    test: (l) => {
      const v = decl(l, SPACING_PROP);
      if (v === null) return null;
      const bad = [];
      for (const m of stripVar(v).matchAll(/(-?\d*\.?\d+)(px|rem|em)\b/g)) {
        const px = m[2] === 'px' ? parseFloat(m[1]) : parseFloat(m[1]) * 16;
        if (!SCALE.has(px)) bad.push(m[0]);
      }
      return bad.length ? `valor(es) fuera de escala: ${bad.join(', ')}` : null;
    },
  },
  {
    id: 'height-literal', sev: 'warn', ref: 'v4.0 §8.1.3', blocks: ['style'],
    desc: 'height / min-height literal en px o rem (debería ser token --alto-*)',
    test: (l) => {
      const v = decl(l, 'height|min-height');
      if (v === null) return null;
      const rest = stripVar(v);
      const m = rest.match(/(\d*\.?\d+)(px|rem)\b/);
      return m && parseFloat(m[1]) > 1 ? `altura literal: ${v}` : null;
    },
  },
  {
    id: 'zindex-literal', sev: 'error', ref: 'v4.0 §8.1.3', blocks: ['style'],
    desc: 'z-index literal (usar --capa-*)',
    test: (l) => { const v = decl(l, 'z-index'); return v !== null && !/^(var\(|auto|inherit|0)$/.test(v) && !/^var\(/.test(v) ? `z-index: ${v}` : null; },
  },
  {
    id: 'motion-literal', sev: 'error', ref: 'v4.0 §8.1.3 / §2.8', blocks: ['style'],
    desc: 'duración de transition/animation literal (usar --transicion-*)',
    test: (l) => {
      const v = decl(l, 'transition(?:-duration|-delay)?|animation(?:-duration|-delay)?');
      return v !== null && /\b\d*\.?\d+m?s\b/.test(stripVar(v)) ? `duración literal: ${v}` : null;
    },
  },
  {
    id: 'uppercase', sev: 'error', ref: 'v4.0 §2.3.3 (2)', blocks: ['style'],
    desc: 'text-transform: uppercase fuera de badges',
    test: (l, c) => (/text-transform\s*:\s*uppercase/.test(l) && !c.isBadge ? 'uppercase fuera de badge' : null),
  },
  {
    id: 'gradient', sev: 'warn', ref: 'v4.1 §1.2 (7)', blocks: ['style'],
    desc: 'Degradados (el anexo los prohíbe)',
    test: (l) => (/(?:linear|radial|conic)-gradient\(/.test(l) ? 'degradado' : null),
  },
  {
    id: 'important', sev: 'warn', ref: 'buena práctica', blocks: ['style'],
    desc: '!important (suele ocultar un override de un componente base)',
    test: (l) => (/!important/.test(l) ? '!important' : null),
  },
  {
    id: 'accent-border', sev: 'warn', ref: 'v4.1 §2.4 / §1.2 (7)', blocks: ['style'],
    desc: 'Borde de 2 px o más (acentos decorativos). Válido solo en avisos compactos (4 px izquierdo) y sidebar',
    test: (l) => {
      const v = decl(l, 'border(?:-(?:top|right|bottom|left))?');
      if (v !== null && /^([2-9]|\d{2,})px\b/.test(stripVar(v).trim())) return `borde grueso: ${v}`;
      const w = decl(l, 'border(?:-(?:top|right|bottom|left))?-width');
      if (w !== null && /^([2-9]|\d{2,})px/.test(w)) return `borde grueso: ${w}`;
      return null;
    },
  },
  {
    id: 'border-1px', sev: 'info', ref: 'v4.1 §2.4 / §7', blocks: ['style'],
    desc: 'Borde de 1 px: revisar que NO esté en tarjeta, tabla, header o bloque interno (v4.1 los quiere sin borde)',
    test: (l) => (/(?:^|[\s;{])border(?:-(?:top|right|bottom|left))?\s*:\s*1px\s+(?!none)/.test(l) ? 'borde 1px' : null),
  },
  {
    id: 'transform-hover', sev: 'warn', ref: 'v4.1 §5.1 / §5.4', blocks: ['style'],
    desc: 'translate > 2 px o scale > 1 (elevación máxima 2 px, sin escalados)',
    test: (l) => {
      if (!/transform/.test(l)) return null;
      for (const m of l.matchAll(/translate(?:Y|X)?\(\s*(-?\d*\.?\d+)px/g)) if (Math.abs(parseFloat(m[1])) > 2) return `translate ${m[1]}px`;
      for (const m of l.matchAll(/scale\(\s*(\d*\.?\d+)\s*\)/g)) if (parseFloat(m[1]) > 1) return `scale ${m[1]}`;
      return null;
    },
  },
  {
    id: 'letter-spacing', sev: 'info', ref: 'sin definir en el estándar', blocks: ['style'],
    desc: 'letter-spacing (el estándar no lo define; si aparece, es decisión de cada vista)',
    test: (l) => { const v = decl(l, 'letter-spacing'); return v !== null ? `letter-spacing: ${v}` : null; },
  },
  {
    id: 'line-height', sev: 'info', ref: 'solo existe --interlineado-base', blocks: ['style'],
    desc: 'line-height (el estándar solo define 1.5 global)',
    test: (l) => { const v = decl(l, 'line-height'); return v !== null && !/^var\(--interlineado-base\)$/.test(v) ? `line-height: ${v}` : null; },
  },
  {
    id: 'deep-override', sev: 'info', ref: 'v4.0 §8.2', blocks: ['style'],
    desc: ':deep() / ::v-deep (una vista está pisando estilos de un componente base)',
    test: (l) => (/:deep\(|::v-deep|>>>/.test(l) ? 'override profundo' : null),
  },
  {
    id: 'native-element', sev: 'warn', ref: 'v4.0 §8.2', blocks: ['template'],
    desc: 'Elemento nativo (<button>, <table>, <select>, <input>, <textarea>, <dialog>) fuera de src/shared/components',
    test: (l, c) => (!c.isShared && !c.isTest ? (l.match(/<(button|table|select|input|textarea|dialog)\b/) || [])[0] || null : null),
  },
  {
    id: 'inline-style', sev: 'info', ref: 'v4.0 §8.1', blocks: ['template'],
    desc: 'style="" o :style="" en el template',
    test: (l) => (/\sstyle\s*=\s*"|:style\s*=/.test(l) ? 'estilo en línea' : null),
  },
  {
    id: 'emoji', sev: 'error', ref: 'v4.0 §1.2 (5) / §8.5', blocks: ['template', 'script'],
    desc: 'Emojis en la interfaz',
    test: (l, c) => {
      if (c.isTest) return null;
      for (const m of l.matchAll(/\p{Extended_Pictographic}/gu)) if (!['©', '®', '™'].includes(m[0])) return `emoji ${m[0]}`;
      return null;
    },
  },
  {
    id: 'icon-lib', sev: 'error', ref: 'v4.0 §4.7 / §8.2', blocks: ['template', 'script'],
    desc: 'Librería de iconos distinta de @lucide/vue',
    test: (l) => (/from\s+['"](?:lucide-vue-next|lucide-vue|@heroicons|@fortawesome|font-awesome|@mdi|bootstrap-icons|material-icons|remixicon|@iconify|vue-feather)[^'"]*['"]/.test(l) || /<i\s+class="(?:fa[srb]?|mdi|bi)\b/.test(l) ? 'otra librería de iconos' : null),
  },
];

// ───────────────────────── escaneo ─────────────────────────
const files = walk(opt.src);
const tokensPath = norm(path.resolve(opt.tokens));
const hits = [];
const varUses = new Map(); // --x -> [{file,line}]
const varDefsAnywhere = new Set();

for (const file of files) {
  const nf = norm(file);
  const text = fs.readFileSync(file, 'utf8');
  const ctx = {
    isTokens: norm(path.resolve(file)) === tokensPath,
    isShared: nf.includes('/shared/components/'),
    isBadge: /badge/i.test(path.basename(file)),
    isTest: isTest(nf),
  };
  const mod = (() => {
    const seg = nf.split('/');
    const i = seg.indexOf('modules');
    if (i >= 0 && seg[i + 1]) return seg[i + 1];
    const j = seg.indexOf(norm(opt.src).split('/').pop());
    return seg[j + 1] && !seg[j + 1].includes('.') ? seg[j + 1] : '(raíz)';
  })();

  const lines = withBlocks(file, text);
  lines.forEach(({ l, b }, idx) => {
    for (const m of l.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
      if (!varUses.has(m[1])) varUses.set(m[1], []);
      varUses.get(m[1]).push({ file: nf, line: idx + 1 });
    }
    for (const m of l.matchAll(/(^|[\s;{])(--[a-zA-Z0-9-]+)\s*:/g)) varDefsAnywhere.add(m[2]);
    if (ctx.isTokens || ctx.isTest) return; // tokens.css es el único lugar donde se permiten literales
    for (const r of rules) {
      if (!r.blocks.includes(b)) continue;
      const msg = r.test(l, ctx);
      if (msg) hits.push({ rule: r.id, sev: r.sev, file: nf, line: idx + 1, text: l.trim().slice(0, 140), msg, mod });
    }
  });
}

// ───────────────────────── análisis de tokens ─────────────────────────
const EXPECTED = {
  // v4.0 §2.1 (intocables en v4.1 §0.1)
  '--color-primario': '#1e40af', '--color-secundario': '#1e3a8a', '--color-exito': '#15803d',
  '--color-advertencia': '#d97706', '--color-advertencia-texto': '#b45309', '--color-error': '#b91c1c',
  '--color-info': '#0369a1', '--color-fondo': '#f8fafc', '--color-texto': '#1e293b',
  '--color-texto-secundario': '#64748b', '--color-superficie': '#ffffff', '--color-borde': '#e2e8f0',
  '--color-borde-campo': '#cbd5e1', '--color-superficie-neutra': '#f1f5f9', '--boton-cancelar-fondo': '#64748b',
  // tipografía v4.0 §2.3
  '--fuente-titulo-1': '28px', '--fuente-titulo-2': '22px', '--fuente-titulo-3': '18px',
  '--fuente-cuerpo': '16px', '--fuente-secundario': '14px', '--fuente-pequeno': '12px',
  '--peso-normal': '400', '--peso-medio': '500', '--peso-enfasis': '600', '--peso-fuerte': '700',
  '--interlineado-base': '1.5',
  // espaciado v4.0 §2.4
  '--espaciado-xs': '4px', '--espaciado-sm': '8px', '--espaciado-md': '12px', '--espaciado-lg': '16px',
  '--espaciado-xl': '20px', '--espaciado-2xl': '24px', '--espaciado-3xl': '32px', '--espaciado-4xl': '40px',
  '--espaciado-5xl': '48px',
  '--alto-control': '40px', '--alto-control-sm': '32px',
  // layout v4.0 §3 (decisiones 1-3, 18)
  '--alto-header': '64px', '--ancho-sidebar': '250px', '--ancho-contenido-max': '1200px',
  // v4.1 §6.3 (valores que CAMBIAN) y §6.2 (nuevos)
  '--radio-xs': '4px', '--radio-sm': '8px', '--radio-md': '12px', '--radio-pill': '999px',
  '--alto-fila-tabla': '56px', '--alto-fila-persona': '64px', '--alto-cabecera-entidad': '80px',
  '--avatar-sm': '32px', '--avatar-md': '40px', '--avatar-lg': '48px', '--avatar-xl': '64px',
  '--indicador-menu': '4px 20px', '--desplazamiento-elevacion': '-2px',
};
const tokenDefs = new Map();
const tokenFindings = [];
if (fs.existsSync(opt.tokens)) {
  const t = fs.readFileSync(opt.tokens, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of t.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) tokenDefs.set(m[1], m[2].trim().replace(/\s+/g, ' '));
  const n = (v) => v.toLowerCase().replace(/\s+/g, '');
  for (const [k, exp] of Object.entries(EXPECTED)) {
    if (!tokenDefs.has(k)) { tokenFindings.push({ sev: 'error', kind: 'token-faltante', token: k, detail: `esperado ${exp}` }); continue; }
    const act = tokenDefs.get(k);
    if (/var\(/.test(act)) continue; // indirecto: no se puede comparar sin resolver
    if (n(act) !== n(exp)) tokenFindings.push({ sev: 'error', kind: 'valor-distinto', token: k, detail: `tokens.css = ${act} · estándar = ${exp}` });
  }
  // Sombras: v4.1 exige sombras teñidas con --color-secundario (30,58,138), no negras ni slate neutro del v4.0
  for (const [k, v] of tokenDefs) {
    if (!k.startsWith('--sombra-')) continue;
    if (/rgba?\(\s*(0\s*,\s*0\s*,\s*0|15\s*,\s*23\s*,\s*42)\b/.test(v) && !['--sombra-menu-activo'].includes(k))
      tokenFindings.push({ sev: 'warn', kind: 'sombra-residual-v4.0', token: k, detail: `${v} (v4.1 pide sombra teñida con --color-secundario; solo --sombra-menu-activo es negra)` });
  }
} else {
  tokenFindings.push({ sev: 'error', kind: 'sin-tokens', token: opt.tokens, detail: 'No se encontró el archivo de tokens; usa --tokens' });
}

// Tokens que citan los documentos y no existen en tokens.css
const docTokens = new Set();
for (const d of opt.docs) {
  if (!fs.existsSync(d)) { console.warn(`(aviso) no existe el documento ${d}`); continue; }
  const md = fs.readFileSync(d, 'utf8');
  for (const m of md.matchAll(/`(--[a-z0-9][a-z0-9-]*(?:\{[a-z]+\}[a-z0-9-]*)*)`/g)) {
    const t = m[1];
    if (/\{(?:estado|tipo|x)\}/.test(t)) for (const e of ['exito', 'advertencia', 'error', 'info']) docTokens.add(t.replace(/\{(?:estado|tipo|x)\}/, e));
    else docTokens.add(t);
  }
}
const missingFromCss = [...docTokens].filter((t) => !tokenDefs.has(t)).sort();

// Variables usadas que no existen en ningún lado, y tokens definidos que nadie usa
const undefinedVars = [...varUses.keys()].filter((v) => !tokenDefs.has(v) && !varDefsAnywhere.has(v)).sort();
const usedInTokens = new Set();
for (const v of tokenDefs.values()) for (const m of v.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) usedInTokens.add(m[1]);
const unusedTokens = [...tokenDefs.keys()].filter((t) => !varUses.has(t) && !usedInTokens.has(t)).sort();

// ───────────────────────── informe ─────────────────────────
const sevOrder = { error: 0, warn: 1, info: 2 };
const byRule = new Map();
for (const h of hits) { if (!byRule.has(h.rule)) byRule.set(h.rule, []); byRule.get(h.rule).push(h); }
const ruleMeta = Object.fromEntries(rules.map((r) => [r.id, r]));
const ruleIds = [...byRule.keys()].sort((a, b) => sevOrder[ruleMeta[a].sev] - sevOrder[ruleMeta[b].sev] || byRule.get(b).length - byRule.get(a).length);
const count = (s) => hits.filter((h) => h.sev === s).length;

const mods = new Map();
for (const h of hits.filter((x) => x.sev !== 'info')) mods.set(h.mod, (mods.get(h.mod) || 0) + 1);

let md = `# Auditoría GUI — Estándar v4.0 + Anexo v4.1\n\n`;
md += `Generado: ${new Date().toISOString().slice(0, 10)} · Archivos escaneados: ${files.length} · Solo lectura.\n\n`;
md += `| Severidad | Hallazgos |\n|---|---|\n| error (viola regla explícita) | ${count('error')} |\n| warn (revisar) | ${count('warn')} |\n| info (decisión / revisión manual) | ${count('info')} |\n\n`;
md += `Hallazgos de tokens: ${tokenFindings.length} · Variables usadas sin definir: ${undefinedVars.length} · Tokens del estándar ausentes en tokens.css: ${missingFromCss.length} · Tokens definidos sin uso: ${unusedTokens.length}\n\n`;

md += `## 1. Tokens vs. documentos\n\n`;
if (tokenFindings.length) {
  md += `| Severidad | Tipo | Token | Detalle |\n|---|---|---|---|\n`;
  for (const f of tokenFindings) md += `| ${f.sev} | ${f.kind} | \`${f.token}\` | ${f.detail} |\n`;
} else md += `Los valores clave de tokens.css coinciden con v4.0 + v4.1.\n`;
md += `\n### Tokens que citan los documentos y no existen en tokens.css (${missingFromCss.length})\n\n`;
md += opt.docs.length ? (missingFromCss.length ? missingFromCss.map((t) => `- \`${t}\``).join('\n') : 'Ninguno.') : '_No se pasó --docs; esta comprobación se omitió._';
md += `\n\n### Variables usadas con var() que no están definidas (${undefinedVars.length})\n\n`;
md += undefinedVars.length ? undefinedVars.map((v) => `- \`${v}\` → ${varUses.get(v).slice(0, 3).map((u) => `${u.file}:${u.line}`).join(', ')}${varUses.get(v).length > 3 ? ` … (${varUses.get(v).length} usos)` : ''}`).join('\n') : 'Ninguna.';
md += `\n\n### Tokens definidos que nadie usa (${unusedTokens.length})\n\n`;
md += unusedTokens.length ? unusedTokens.map((t) => `\`${t}\``).join(' · ') : 'Ninguno.';

md += `\n\n## 2. Hallazgos por regla\n\n`;
md += `| Regla | Sev. | Hallazgos | Referencia |\n|---|---|---|---|\n`;
for (const id of ruleIds) md += `| \`${id}\` | ${ruleMeta[id].sev} | ${byRule.get(id).length} | ${ruleMeta[id].ref} |\n`;
md += `\n## 3. Hallazgos error/warn por módulo\n\n| Módulo | Hallazgos |\n|---|---|\n`;
for (const [m, n] of [...mods.entries()].sort((a, b) => b[1] - a[1])) md += `| ${m} | ${n} |\n`;

md += `\n## 4. Detalle (archivo:línea)\n`;
for (const id of ruleIds) {
  const list = byRule.get(id);
  md += `\n### \`${id}\` — ${ruleMeta[id].desc} (${list.length})\n\n`;
  const perFile = new Map();
  for (const h of list) { if (!perFile.has(h.file)) perFile.set(h.file, []); perFile.get(h.file).push(h); }
  for (const [f, hs] of perFile) {
    md += `- **${f}** (${hs.length})\n`;
    for (const h of hs.slice(0, 8)) md += `  - L${h.line}: \`${h.text.replace(/`/g, "'")}\`\n`;
    if (hs.length > 8) md += `  - … ${hs.length - 8} más\n`;
  }
}
fs.writeFileSync(opt.out, md, 'utf8');

// ───────────────────────── consola ─────────────────────────
console.log(`\nAuditoría GUI v4.0 + v4.1 — ${files.length} archivos`);
console.log(`  error: ${count('error')}   warn: ${count('warn')}   info: ${count('info')}`);
console.log(`  tokens: ${tokenFindings.length} hallazgos · var() sin definir: ${undefinedVars.length} · ausentes vs. docs: ${missingFromCss.length}`);
for (const id of ruleIds.filter((i) => ruleMeta[i].sev !== 'info').slice(0, 12)) console.log(`  [${ruleMeta[id].sev}] ${id}: ${byRule.get(id).length}`);
console.log(`\nInforme completo: ${opt.out}\n`);
if (opt.ci && (count('error') > 0 || tokenFindings.some((f) => f.sev === 'error') || undefinedVars.length)) process.exit(1);
