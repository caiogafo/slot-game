import {
  AnimatedSprite,
  Application,
  Assets,
  Circle,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
} from "pixi.js";
import {
  ASSET_URLS,
  BIG_WIN_FRAMES,
  FOX_IDLE_FRAMES,
  FOX_WIN_FRAMES,
  MEGA_WIN_FRAMES,
  SUPER_MEGA_WIN_FRAMES,
  TOTAL_WIN_FRAMES,
} from "./assets";

type WinType = "bigWin" | "megaWin" | "superMegaWin" | "totalWin";

const BET_AMOUNTS = [25, 50, 100, 200, 500, 1000];

// All positions as fractions of the 1922×1082 main scene image
const POS = {
  // Buttons — original x values were correct; only COVER mode caused y issues
  spinX:    0.886,  spinY:    0.918,
  betDownX: 0.845,  betDownY: 0.918,
  betUpX:   0.927,  betUpY:   0.918,
  betTextX: 0.460,  betTextY: 0.920,
  // Center of the reels area (win overlay position)
  reelCX: 0.378, reelCY: 0.470,
  // Fox sprite center relative to image
  foxX: 0.874, foxY: 0.580,
};

export class SlotGame {
  readonly app: Application;
  private parent?: HTMLElement;

  // Display tree
  private root!: Container;
  private frameWrap!: Container;
  private bgSprite!: Sprite;
  private dimOverlay!: Graphics;   // darkens scene during wins
  private foxIdle!: AnimatedSprite;
  private foxWin!: AnimatedSprite;
  private winOverlays!: Record<WinType, AnimatedSprite>;

  // HUD (outside frameWrap so it sits above everything in root)
  private spinButton!: Graphics;
  private betDownButton!: Graphics;
  private betUpButton!: Graphics;
  private betValueText!: Text;

  private resizeObserver?: ResizeObserver;
  private destroyed = false;
  private running = false;
  private activeRunId = 0;
  private betIndex = 2;
  private readonly boundResize = () => this.layout();

  constructor() {
    this.app = new Application();
  }

  // ─── Init ────────────────────────────────────────────────────────────────

  async init(parent: HTMLElement) {
    this.parent = parent;
    await this.app.init({
      background: 0x000000,
      resizeTo: parent,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    parent.appendChild(this.app.canvas);

    await Assets.load([
      ...Object.values(ASSET_URLS),
      ...FOX_IDLE_FRAMES,
      ...FOX_WIN_FRAMES,
      ...BIG_WIN_FRAMES,
      ...MEGA_WIN_FRAMES,
      ...SUPER_MEGA_WIN_FRAMES,
      ...TOTAL_WIN_FRAMES,
    ]);

    this.build();
    this.layout();

    window.addEventListener("resize", this.boundResize);
    this.resizeObserver = new ResizeObserver(this.boundResize);
    this.resizeObserver.observe(parent);
  }

  destroy() {
    this.destroyed = true;
    this.activeRunId++;
    window.removeEventListener("resize", this.boundResize);
    this.resizeObserver?.disconnect();
    this.spinButton?.removeAllListeners();
    this.betDownButton?.removeAllListeners();
    this.betUpButton?.removeAllListeners();
    this.app.destroy(true, { children: true, texture: false });
  }

  // ─── Build scene ─────────────────────────────────────────────────────────

  private build() {
    this.root = new Container();
    this.root.sortableChildren = true;
    this.app.stage.addChild(this.root);

    // Solid black background
    const bgFill = new Graphics();
    bgFill.label = "background";
    bgFill.zIndex = 0;
    this.root.addChild(bgFill);

    // frameWrap is centered; everything inside uses local coords
    this.frameWrap = new Container();
    this.frameWrap.sortableChildren = true;
    this.frameWrap.zIndex = 1;
    this.root.addChild(this.frameWrap);

    // Layer 0 – static background image (includes static fox)
    this.bgSprite = new Sprite(Texture.from(ASSET_URLS.mainScene));
    this.bgSprite.anchor.set(0.5);
    this.bgSprite.zIndex = 0;
    this.frameWrap.addChild(this.bgSprite);

    // Layer 1 – dim overlay (hidden by default, shown during wins)
    this.dimOverlay = new Graphics();
    this.dimOverlay.zIndex = 1;
    this.dimOverlay.visible = false;
    this.frameWrap.addChild(this.dimOverlay);

    // Layer 2 – win overlays (centered on reels, above dim, below fox)
    this.winOverlays = {} as Record<WinType, AnimatedSprite>;
    const winConfigs: [WinType, string[]][] = [
      ["bigWin",       BIG_WIN_FRAMES],
      ["megaWin",      MEGA_WIN_FRAMES],
      ["superMegaWin", SUPER_MEGA_WIN_FRAMES],
      ["totalWin",     TOTAL_WIN_FRAMES],
    ];
    for (const [key, urls] of winConfigs) {
      const anim = new AnimatedSprite(urls.map(u => Texture.from(u)));
      anim.animationSpeed = 0.4;
      anim.loop = false;
      anim.anchor.set(0.5);
      anim.zIndex = 2;
      anim.visible = false;
      this.frameWrap.addChild(anim);
      this.winOverlays[key] = anim;
    }

    // Layer 3 – fox idle (above win overlay so fox stays visible during wins)
    this.foxIdle = new AnimatedSprite(FOX_IDLE_FRAMES.map(u => Texture.from(u)));
    this.foxIdle.animationSpeed = 0.15;
    this.foxIdle.loop = true;
    this.foxIdle.anchor.set(0.5);
    this.foxIdle.zIndex = 3;
    this.frameWrap.addChild(this.foxIdle);
    this.foxIdle.play();

    // Layer 3 – fox win animation (same level as idle, swapped in on wins)
    this.foxWin = new AnimatedSprite(FOX_WIN_FRAMES.map(u => Texture.from(u)));
    this.foxWin.animationSpeed = 0.4;
    this.foxWin.loop = false;
    this.foxWin.anchor.set(0.5);
    this.foxWin.zIndex = 3;
    this.foxWin.visible = false;
    this.frameWrap.addChild(this.foxWin);

    // HUD buttons & text sit in root above frameWrap
    this.spinButton = new Graphics();
    this.spinButton.label = "spinButton";
    this.spinButton.eventMode = "static";
    this.spinButton.cursor = "pointer";
    this.spinButton.zIndex = 100;
    this.spinButton.on("pointerdown", () => { void this.onSpinClick(); });
    this.root.addChild(this.spinButton);

    this.betDownButton = new Graphics();
    this.betDownButton.label = "betDownButton";
    this.betDownButton.eventMode = "static";
    this.betDownButton.cursor = "pointer";
    this.betDownButton.zIndex = 100;
    this.betDownButton.on("pointerdown", () => { this.onBetDown(); });
    this.root.addChild(this.betDownButton);

    this.betUpButton = new Graphics();
    this.betUpButton.label = "betUpButton";
    this.betUpButton.eventMode = "static";
    this.betUpButton.cursor = "pointer";
    this.betUpButton.zIndex = 100;
    this.betUpButton.on("pointerdown", () => { this.onBetUp(); });
    this.root.addChild(this.betUpButton);

    this.betValueText = new Text({
      text: `$${BET_AMOUNTS[this.betIndex].toLocaleString("en-US")}`,
      style: {
        fontFamily: "Impact, Arial Black, system-ui",
        fontSize: 28,
        fontWeight: "900",
        fill: 0xffd24d,
        stroke: { color: 0x4a2300, width: 3 },
        align: "center",
      },
    });
    this.betValueText.anchor.set(0.5);
    this.betValueText.zIndex = 101;
    this.root.addChild(this.betValueText);
  }

  // ─── Input ───────────────────────────────────────────────────────────────

  private onSpinClick() {
    if (this.running || this.destroyed) return;
    // Weighted pool: ~75% no win, 15% big, 6% mega, 3% super mega, 1% total
    const pool = [
      ...Array(75).fill("noWin"),
      ...Array(15).fill("bigWin"),
      ...Array(6).fill("megaWin"),
      ...Array(3).fill("superMegaWin"),
      ...Array(1).fill("totalWin"),
    ] as const;
    void this.playSpin(pool[Math.floor(Math.random() * pool.length)]);
  }

  private onBetDown() {
    if (this.running || this.destroyed) return;
    if (this.betIndex > 0) { this.betIndex--; this.updateBetDisplay(); }
  }

  private onBetUp() {
    if (this.running || this.destroyed) return;
    if (this.betIndex < BET_AMOUNTS.length - 1) { this.betIndex++; this.updateBetDisplay(); }
  }

  private updateBetDisplay() {
    this.betValueText.text = `$${BET_AMOUNTS[this.betIndex].toLocaleString("en-US")}`;
  }

  // ─── Spin & win logic ────────────────────────────────────────────────────

  private async playSpin(outcome: string) {
    if (this.running || this.destroyed) return;
    this.running = true;
    const runId = ++this.activeRunId;

    try {
      // Reel spin: alternate between two background frames
      const steps = [500, 180, 180, 180, 180, 180, 120];
      let alt = false;
      for (const ms of steps) {
        if (!this.isActive(runId)) return;
        this.bgSprite.texture = Texture.from(alt ? ASSET_URLS.mainScene2 : ASSET_URLS.mainScene);
        alt = !alt;
        await this.wait(ms);
      }
      this.bgSprite.texture = Texture.from(ASSET_URLS.mainScene);

      if (!this.isActive(runId)) return;

      if (outcome !== "noWin") {
        await this.playWin(outcome as WinType, runId);
      }
    } finally {
      if (this.isActive(runId)) {
        this.bgSprite.texture = Texture.from(ASSET_URLS.mainScene);
        this.endWinState();
        this.running = false;
      }
    }
  }

  private playWin(type: WinType, runId: number): Promise<void> {
    return new Promise<void>((resolve) => {
      if (!this.isActive(runId)) { resolve(); return; }

      // Dim the background
      this.dimOverlay.visible = true;

      // Swap fox to win pose
      this.foxIdle.visible = false;
      this.foxWin.visible = true;
      this.foxWin.gotoAndPlay(0);

      // Show win overlay
      this.hideAllWinOverlays();
      const overlay = this.winOverlays[type];
      overlay.visible = true;

      let resolved = false;
      const done = () => { if (!resolved) { resolved = true; resolve(); } };
      overlay.onComplete = done;
      overlay.gotoAndPlay(0);

      // Safety fallback
      const fallbackMs = (overlay.textures.length / (overlay.animationSpeed * 60)) * 1000 + 400;
      window.setTimeout(done, fallbackMs);
    });
  }

  private endWinState() {
    this.dimOverlay.visible = false;
    this.hideAllWinOverlays();
    this.foxWin.visible = false;
    this.foxIdle.visible = true;
  }

  private hideAllWinOverlays() {
    for (const anim of Object.values(this.winOverlays)) {
      anim.visible = false;
      anim.stop();
    }
  }

  private wait(ms: number) {
    return new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });
  }

  private isActive(runId: number) {
    return !this.destroyed && this.activeRunId === runId;
  }

  // ─── Layout ──────────────────────────────────────────────────────────────

  private layout() {
    if (!this.parent || this.destroyed) return;

    const w = this.app.screen.width;
    const h = this.app.screen.height;

    // Black fill
    const bgFill = this.root.getChildByLabel("background") as Graphics;
    bgFill.clear().rect(0, 0, w, h).fill({ color: 0x000000 });

    // Center frameWrap
    this.frameWrap.x = w / 2;
    this.frameWrap.y = h / 2;

    // CONTAIN mode – never crop the image
    const tex = this.bgSprite.texture;
    const scale = Math.min(w / tex.width, h / tex.height);
    this.bgSprite.scale.set(scale);

    // Half-sizes for local-space calculations (frameWrap origin = center of image)
    const hw = tex.width  * scale / 2;
    const hh = tex.height * scale / 2;

    // dim overlay covers the entire image area
    this.dimOverlay
      .clear()
      .rect(-hw, -hh, hw * 2, hh * 2)
      .fill({ color: 0x000000, alpha: 0.65 });

    // Helper: image-fraction → frameWrap local coordinate
    const lx = (fx: number) => (fx - 0.5) * tex.width  * scale;
    const ly = (fy: number) => (fy - 0.5) * tex.height * scale;

    // Fox – sized to visually match the static fox in the background
    const foxScale = scale * 1.05;
    this.foxIdle.scale.set(foxScale);
    this.foxWin.scale.set(foxScale);
    this.foxIdle.x = this.foxWin.x = lx(POS.foxX);
    this.foxIdle.y = this.foxWin.y = ly(POS.foxY);

    // Win overlays – centered on the reel area
    // Scale to fill ~85% of the reel area height
    const reelAreaH = tex.height * scale * 0.80; // reels occupy ~80% of image height
    for (const [key, anim] of Object.entries(this.winOverlays) as [WinType, AnimatedSprite][]) {
      const t0 = anim.textures[0];
      const natH = (t0 && "height" in t0 ? (t0 as Texture).height : null) ?? 653;
      const winScale = (reelAreaH / natH) * 0.85;
      anim.scale.set(winScale);
      anim.x = lx(POS.reelCX);
      anim.y = ly(POS.reelCY);
    }

    // ── Screen-space button positions ──
    const sl = w / 2 - hw; // frameLeft in screen coords
    const st = h / 2 - hh; // frameTop  in screen coords
    const sx = (fx: number) => sl + fx * tex.width  * scale;
    const sy = (fy: number) => st + fy * tex.height * scale;

    // Spin button
    const spinX = sx(POS.spinX);
    const spinY = sy(POS.spinY);
    const spinR = Math.max(28, hh * 0.11);
    this.spinButton
      .clear()
      .circle(spinX, spinY, spinR)
      .fill({ color: 0xff0000, alpha: 0.001 });
    this.spinButton.hitArea = new Circle(spinX, spinY, spinR * 1.3);

    // Bet Down
    const bdX = sx(POS.betDownX);
    const bdY = sy(POS.betDownY);
    const smallR = Math.max(20, hh * 0.076);
    this.betDownButton
      .clear()
      .circle(bdX, bdY, smallR)
      .fill({ color: 0x00ff00, alpha: 0.001 });
    this.betDownButton.hitArea = new Circle(bdX, bdY, smallR * 1.4);

    // Bet Up
    const buX = sx(POS.betUpX);
    const buY = sy(POS.betUpY);
    this.betUpButton
      .clear()
      .circle(buX, buY, smallR)
      .fill({ color: 0x00ff00, alpha: 0.001 });
    this.betUpButton.hitArea = new Circle(buX, buY, smallR * 1.4);

    // Bet value text
    this.betValueText.x = sx(POS.betTextX);
    this.betValueText.y = sy(POS.betTextY);
    this.betValueText.style.fontSize = Math.max(14, Math.round(24 * scale));
  }
}
