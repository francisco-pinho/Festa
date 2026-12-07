/** Desenha as superfícies (three/surfaceArt.ts) fora da linha principal: recebe o tipo, devolve as imagens. */
import { drawSurface, type SurfaceKind } from './surfaceArt';

self.onmessage = (e: MessageEvent<SurfaceKind>) => {
  const { color, relief } = drawSurface(e.data);
  (self as unknown as Worker).postMessage({ kind: e.data, color, relief }, [color.buffer, relief.buffer]);
};
