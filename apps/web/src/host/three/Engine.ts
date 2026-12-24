/**
 * Motor 3D: um renderizador Three.js, um ciclo de jogo e um "palco" ativo
 * (tabuleiro, minijogo, pódio…). Cada palco tem a sua cena e câmara.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { settings, type GraphicsLevel } from '../game/Settings';
import { Tweens } from './tweens';
import { detailGround } from './groundDetail';

/** Uma parte do ecrã dividido: câmara e retângulo em frações da área do palco (x, y a partir de cima à esquerda). */
export interface StageView {
  camera: THREE.PerspectiveCamera;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Mexe na cena antes de desenhar esta vista (as sombras voltam a calcular-se). */
  prepare?(): void;
}

/** Vistas do ecrã dividido. Com `cover` tapam tudo: a câmara principal não se desenha (fundo preto entre elas). */
export interface SplitScreen {
  list: StageView[];
  cover: boolean;
}

export interface Stage {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Ecrã dividido (`null` = só a câmara principal). As vistas não levam os efeitos de imagem (oclusão e brilho). */
  views?(): SplitScreen | null;
  update(dt: number, time: number): void;
  dispose?(): void;
}

export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly tweens = new Tweens();
  private stage: Stage | null = null;
  /** Janela pequena com outro palco por cima do principal (ex.: treino do minijogo). */
  private inset: { stage: Stage; el: HTMLElement } | null = null;
  private time = 0;
  private last = performance.now();
  private lastFrameAt = performance.now();
  /** Em pausa: nada avança (tweens, esperas, palco), só se desenha. */
  paused = false;
  /** Velocidade do jogo (definição "velocidade das animações"). */
  timeScale = 1;

  /**
   * Imagem melhorada (definição «Gráficos»): sombras suaves, luz ambiente de estúdio,
   * oclusão ambiente (cantos e contactos mais escuros) e brilho suave nas luzes.
   */
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private gtao: GTAOPass | null = null;
  private bloom: UnrealBloomPass | null = null;
  private envMap: THREE.Texture | null = null;
  private graphics: GraphicsLevel = 'alto';

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);
    // Luz de ambiente de estúdio (reflexos e volume nos materiais dos modelos).
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.applyGraphics(settings.value.graphics);
    settings.events.on('changed', (s) => s.graphics !== this.graphics && this.applyGraphics(s.graphics));

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
    // Com o separador escondido/minimizado o browser pára o requestAnimationFrame. A festa
    // não pode congelar (os telemóveis estão à espera), por isso a lógica
    // continua a correr com temporizadores — só não se desenha.
    setInterval(() => {
      if (performance.now() - this.lastFrameAt > 250) this.backgroundTick();
    }, 100);
  }

  private backgroundTick(): void {
    const now = performance.now();
    let remaining = Math.min(2, (now - this.last) / 1000);
    this.last = now;
    while (remaining > 0) {
      const dt = Math.min(0.05, remaining);
      remaining -= dt;
      this.step(dt);
    }
  }

  /** Avança o jogo `dt` segundos reais (respeita pausa e velocidade). */
  private step(realDt: number): void {
    if (this.paused) return;
    const dt = realDt * this.timeScale;
    this.time += dt;
    this.tweens.update(dt);
    this.stage?.update(dt, this.time);
    this.inset?.stage.update(dt, this.time);
  }

  /**
   * Mostra outro palco numa janela por cima do principal, no sítio do elemento `el` (que só desenha
   * a moldura). `null` tira a janela e destrói esse palco.
   */
  setInset(stage: Stage | null, el?: HTMLElement): void {
    if (this.inset && this.inset.stage !== stage) this.inset.stage.dispose?.();
    this.inset = stage && el ? { stage, el } : null;
    if (stage) this.prepareScene(stage.scene);
  }

  private renderInset(): void {
    if (!this.inset) return;
    const r = this.inset.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const { scene, camera } = this.inset.stage;
    const split = this.inset.stage.views?.();
    this.renderRect(r, split?.cover ? null : scene, camera);
    if (split) this.renderViews(r, scene, split);
  }

  /** Desenha a cena só nesse retângulo do ecrã (px); sem cena, limpa-o. */
  private renderRect(r: DOMRect, scene: THREE.Scene | null, cam: THREE.PerspectiveCamera): void {
    if (r.width < 2 || r.height < 2) return;
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    if (Math.abs(cam.aspect - r.width / r.height) > 1e-3) {
      cam.aspect = r.width / r.height;
      cam.updateProjectionMatrix();
    }
    this.renderer.setScissorTest(true);
    this.renderer.setScissor(r.left, h - r.bottom, r.width, r.height);
    this.renderer.setViewport(r.left, h - r.bottom, r.width, r.height);
    if (scene) this.renderer.render(scene, cam);
    else this.renderer.clear();
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
  }

  private renderViews(area: DOMRect, scene: THREE.Scene, split: SplitScreen): void {
    // As sombras são iguais em todas as vistas: calculam-se uma vez (ou já vêm da câmara principal).
    const shadows = this.renderer.shadowMap;
    shadows.autoUpdate = false;
    shadows.needsUpdate = split.cover;
    for (const v of split.list) {
      if (v.prepare) {
        v.prepare();
        shadows.needsUpdate = true;
      }
      this.renderRect(new DOMRect(area.x + v.x * area.width, area.y + v.y * area.height, v.w * area.width, v.h * area.height), scene, v.camera);
    }
    shadows.autoUpdate = true;
  }

  /** Muda de palco. O anterior só é destruído se `disposePrevious`. */
  setStage(stage: Stage, disposePrevious = true): void {
    if (this.stage && this.stage !== stage && disposePrevious) this.stage.dispose?.();
    this.stage = stage;
    this.prepareScene(stage.scene);
    this.resize();
  }

  /** Luz de ambiente e sombras da qualidade escolhida em cada cena nova. */
  private prepareScene(scene: THREE.Scene): void {
    // Relva e areia com textura (os cenários podem acrescentar chão depois: repete-se uns frames).
    detailGround(scene);
    setTimeout(() => detailGround(scene), 300);
    if (!scene.environment && this.envMap && this.graphics !== 'baixo') {
      scene.environment = this.envMap;
      scene.environmentIntensity = 0.45;
    }
    const size = this.graphics === 'alto' ? 4096 : 2048;
    scene.traverse((o) => {
      const l = o as THREE.DirectionalLight;
      if (l.isDirectionalLight && l.castShadow && l.shadow.mapSize.x < size) {
        l.shadow.mapSize.set(size, size);
        l.shadow.radius = 3;
        l.shadow.map?.dispose();
        l.shadow.map = null;
      }
    });
  }

  /** Liga/desliga os efeitos conforme a qualidade. */
  private applyGraphics(level: GraphicsLevel): void {
    this.graphics = level;
    this.composer?.dispose();
    this.composer = null;
    this.gtao = null;
    this.bloom = null;
    this.renderPass = null;
    this.renderer.shadowMap.type = level === 'baixo' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (level === 'baixo') return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    const dummyScene = new THREE.Scene();
    const dummyCam = new THREE.PerspectiveCamera();
    this.renderPass = new RenderPass(dummyScene, dummyCam);
    composer.addPass(this.renderPass);
    if (level === 'alto') {
      this.gtao = new GTAOPass(dummyScene, dummyCam, w, h);
      this.gtao.blendIntensity = 0.85;
      // A oclusão ambiente não deve ver textos (sprites) nem coisas transparentes:
      // senão aparecem «caixas» escuras atrás dos nomes e emojis.
      const gtao = this.gtao as unknown as { scene: THREE.Scene; _visibilityCache: THREE.Object3D[]; _overrideVisibility: () => void };
      gtao._overrideVisibility = () => {
        gtao.scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
          const transparent = Array.isArray(m) ? m.some((x) => x.transparent) : !!m?.transparent;
          if (o.visible && ((o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || transparent)) {
            o.visible = false;
            gtao._visibilityCache.push(o);
          }
        });
      };
      this.gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1 });
      composer.addPass(this.gtao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.3, 2.5); // limiar alto: só brilham as luzes e emissivos fortes, não as superfícies brancas ao sol (com 1,5 a neve e o mar ao sol ficavam num nevoeiro branco)
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.resize();
  }

  /**
   * Prepara um palco na placa gráfica antes de se ver (texturas enviadas e shaders compilados),
   * para o primeiro segundo não engasgar. Espera ainda uns fotogramas (sombras e efeitos).
   */
  async warmUp(stage: Stage): Promise<void> {
    const r = this.renderer;
    const seen = new Set<THREE.Texture>();
    const upload = (v: unknown) => {
      const t = v as THREE.Texture | null;
      if (t?.isTexture && !seen.has(t)) {
        seen.add(t);
        r.initTexture(t);
      }
    };
    stage.scene.traverse((o) => {
      const mats = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const m of mats ? [mats].flat() : []) {
        for (const v of Object.values(m)) upload(v);
        // Texturas que só entram pelo shader (three/surfaces.ts).
        for (const t of (m.userData.textures as THREE.Texture[] | undefined) ?? []) upload(t);
        const u = (m as THREE.ShaderMaterial).uniforms;
        if (u) for (const x of Object.values(u)) upload(x.value);
      }
    });
    try {
      await r.compileAsync(stage.scene, stage.camera);
    } catch {
      // Sem compilação em paralelo: compila no primeiro fotograma (só demora mais um pouco).
    }
    await this.wait(0.2);
  }

  get current(): Stage | null {
    return this.stage;
  }

  wait(seconds: number): Promise<void> {
    return this.tweens.wait(seconds);
  }

  tween(duration: number, update: (t: number) => void, easing?: (t: number) => number): Promise<void> {
    return this.tweens.tween(duration, update, easing);
  }

  /** Converte um ponto 3D para coordenadas do ecrã (px), para colocar HTML por cima. */
  project(point: THREE.Vector3): { x: number; y: number; visible: boolean } {
    if (!this.stage) return { x: 0, y: 0, visible: false };
    const v = point.clone().project(this.stage.camera);
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible: v.z < 1 };
  }

  private frame(): void {
    const now = performance.now();
    this.lastFrameAt = now;
    // Limita o dt para não "teletransportar" coisas depois de uma pausa.
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.step(dt);
    if (!this.stage) return;
    const split = this.stage.views?.();
    if (split?.cover) this.renderer.clear();
    else if (this.composer && this.renderPass) {
      const { scene, camera } = this.stage;
      this.renderPass.scene = scene;
      this.renderPass.camera = camera;
      if (this.gtao) {
        this.gtao.scene = scene;
        this.gtao.camera = camera;
      }
      this.composer.render();
    } else this.renderer.render(this.stage.scene, this.stage.camera);
    if (split) this.renderViews(this.renderer.domElement.getBoundingClientRect(), this.stage.scene, split);
    this.renderInset();
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    if (this.stage) {
      this.stage.camera.aspect = w / h;
      this.stage.camera.updateProjectionMatrix();
    }
  }
}
