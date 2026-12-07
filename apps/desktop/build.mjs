/**
 * Prepara a app de computador:
 *  - junta o processo principal (com o servidor) e o preload em ficheiros únicos (esbuild);
 *  - copia o `cloudflared` instalado neste PC para dentro da app (resources/bin), se existir.
 * O cliente web (apps/web/dist) entra como recurso extra pelo electron-builder.
 */
import { build } from 'esbuild';
import { chmodSync, copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const common = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: false,
  logLevel: 'info',
  // `electron` vem do próprio Electron; os outros são opcionais do `ws` (aceleradores nativos).
  external: ['electron', 'bufferutil', 'utf-8-validate'],
};

await build({ ...common, entryPoints: [join(here, 'src/main.ts')], outfile: join(here, 'dist/main.cjs') });
await build({ ...common, entryPoints: [join(here, 'src/preload.ts')], outfile: join(here, 'dist/preload.cjs') });

// cloudflared dentro da app: o que está instalado neste PC (winget no Windows; .deb/apt/PATH no Linux).
const isWin = process.platform === 'win32';
const exe = isWin ? 'cloudflared.exe' : 'cloudflared';
const pathDirs = (process.env.PATH ?? '').split(delimiter).filter(Boolean);
const candidates = [
  process.env.CLOUDFLARED,
  ...(isWin
    ? ['C:\\Program Files (x86)\\cloudflared\\cloudflared.exe', 'C:\\Program Files\\cloudflared\\cloudflared.exe']
    : ['/usr/local/bin/cloudflared', '/usr/bin/cloudflared']),
  ...pathDirs.map((d) => join(d, exe)),
].filter(Boolean);
const found = candidates.find((p) => existsSync(p) && statSync(p).isFile());
mkdirSync(join(here, 'resources/bin'), { recursive: true });
const dest = join(here, 'resources/bin', exe);
if (found) {
  // Já lá está a mesma versão? (pode estar em uso por uma app aberta)
  if (!existsSync(dest) || statSync(dest).size !== statSync(found).size) copyFileSync(found, dest);
  if (!isWin) chmodSync(dest, 0o755);
  console.log(`cloudflared incluído: ${found}`);
} else {
  console.warn('⚠ cloudflared não encontrado: a app vai precisar dele instalado para «Jogar online».');
}
