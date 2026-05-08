import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { gsap } from "gsap";

export type WinTier = {
  label: string;
  color: number;
  amount: number;
  bagScale: number;
  showCoins?: boolean;
  showBars?: boolean;
};

export const WIN_TIERS: WinTier[] = [
  { label: "BIG WIN", color: 0x4ade80, amount: 100_000, bagScale: 1 },
  { label: "MEGA WIN", color: 0xff3df0, amount: 1_300_000, bagScale: 1.15, showCoins: true },
  { label: "SUPER MEGA WIN", color: 0xff3b3b, amount: 10_300_000, bagScale: 1.25, showCoins: true, showBars: true },
  { label: "TOTAL WIN", color: 0x38bdf8, amount: 300_000, bagScale: 1 },
];

export interface WinPopupOptions {
  width: number;
  height: number;
  bagTexture: Texture;
  coinTexture: Texture;
  barTexture: Texture;
}

export class WinPopup {
  readonly container: Container;
  private readonly opts: WinPopupOptions;
  private readonly title: Text;
  private readonly amountText: Text;
  private readonly plate: Container;
  private readonly bag: Sprite;
  private readonly coins: Sprite[] = [];
  private readonly bars: Sprite[] = [];

  constructor(opts: WinPopupOptions) {
    this.opts = opts;
    this.container = new Container();
    this.container.visible = false;
    this.container.x = opts.width / 2;
    this.container.y = opts.height / 2;

    // Title text.
    this.title = new Text({
      text: "BIG WIN",
      style: {
        fontFamily: "Impact, system-ui",
        fontSize: 56,
        fontWeight: "900",
        fill: 0x4ade80,
        stroke: { color: 0x111111, width: 6 },
        dropShadow: { color: 0x000000, blur: 6, distance: 4, alpha: 0.6, angle: Math.PI / 2 },
        align: "center",
      },
    });
    this.title.anchor.set(0.5);
    this.title.y = -120;

    // Amount plate.
    this.plate = this.buildPlate(360, 70);
    this.plate.y = -40;

    this.amountText = new Text({
      text: "$ 0",
      style: {
        fontFamily: "Impact, system-ui",
        fontSize: 42,
        fontWeight: "900",
        fill: 0xffd24d,
        stroke: { color: 0x4a2300, width: 5 },
        align: "center",
      },
    });
    this.amountText.anchor.set(0.5);
    this.amountText.y = -40;

    // Bag of money.
    this.bag = new Sprite(opts.bagTexture);
    this.bag.anchor.set(0.5);
    const bagScale = 180 / Math.max(this.bag.texture.width, this.bag.texture.height);
    this.bag.scale.set(bagScale);
    this.bag.y = 80;

    this.container.addChild(this.bag, this.plate, this.amountText, this.title);
  }

  private buildPlate(w: number, h: number): Container {
    const g = new Graphics();
    g.roundRect(-w / 2, -h / 2, w, h, h / 2)
      .fill({ color: 0x1f2937 })
      .stroke({ color: 0xc0c0c0, width: 6 });
    // Inner highlight.
    g.roundRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, h / 2 - 6)
      .stroke({ color: 0x4b5563, width: 2 });
    // Side rivets.
    const rivetL = new Graphics()
      .circle(-w / 2 - 6, 0, 12)
      .fill({ color: 0xc0c0c0 })
      .stroke({ color: 0x6b7280, width: 2 });
    const rivetR = new Graphics()
      .circle(w / 2 + 6, 0, 12)
      .fill({ color: 0xc0c0c0 })
      .stroke({ color: 0x6b7280, width: 2 });
    const c = new Container();
    c.addChild(g, rivetL, rivetR);
    return c;
  }

  async play(tier: WinTier): Promise<void> {
    this.container.visible = true;
    this.title.text = tier.label;
    this.title.style.fill = tier.color;
    this.amountText.text = "$ 0";

    // Reset.
    this.container.alpha = 0;
    this.container.scale.set(0.6);
    this.bag.scale.set(0);

    // Clear extras.
    for (const c of this.coins) this.container.removeChild(c);
    for (const b of this.bars) this.container.removeChild(b);
    this.coins.length = 0;
    this.bars.length = 0;

    if (tier.showCoins) this.spawnCoins(tier.label === "SUPER MEGA WIN" ? 14 : 8);
    if (tier.showBars) this.spawnBars(6);

    const targetBagScale = (180 / Math.max(this.bag.texture.width, this.bag.texture.height)) * tier.bagScale;

    await gsap.to(this.container, { alpha: 1, duration: 0.25 });
    await gsap.to(this.container.scale, { x: 1, y: 1, duration: 0.4, ease: "back.out(2)" });
    gsap.to(this.bag.scale, { x: targetBagScale, y: targetBagScale, duration: 0.5, ease: "back.out(2.5)" });

    // Animate counter.
    const counter = { v: 0 };
    await gsap.to(counter, {
      v: tier.amount,
      duration: 1.6,
      ease: "power2.out",
      onUpdate: () => {
        this.amountText.text = "$ " + Math.floor(counter.v).toLocaleString("en-US");
      },
    });

    // Hold and shake.
    await gsap.to(this.title.scale, { x: 1.08, y: 1.08, duration: 0.2, yoyo: true, repeat: 3 });
    await gsap.delayedCall(0.4, () => {}).then();

    // Out.
    await gsap.to(this.container, { alpha: 0, duration: 0.3 });
    this.container.visible = false;
  }

  private spawnCoins(n: number) {
    for (let i = 0; i < n; i++) {
      const c = new Sprite(this.opts.coinTexture);
      c.anchor.set(0.5);
      const s = (30 + Math.random() * 20) / Math.max(c.texture.width, c.texture.height);
      c.scale.set(s);
      const angle = (i / n) * Math.PI * 2;
      const r = 90 + Math.random() * 30;
      c.x = Math.cos(angle) * r;
      c.y = 80 + Math.sin(angle) * r * 0.4;
      c.alpha = 0;
      this.container.addChildAt(c, 0);
      this.coins.push(c);
      gsap.to(c, { alpha: 1, duration: 0.3, delay: 0.2 + i * 0.04 });
      gsap.to(c, { y: c.y - 10, duration: 0.6, yoyo: true, repeat: -1, ease: "sine.inOut", delay: i * 0.05 });
    }
  }

  private spawnBars(n: number) {
    for (let i = 0; i < n; i++) {
      const b = new Sprite(this.opts.barTexture);
      b.anchor.set(0.5);
      const s = 70 / Math.max(b.texture.width, b.texture.height);
      b.scale.set(s);
      b.x = -120 + (i / (n - 1)) * 240 + (Math.random() - 0.5) * 20;
      b.y = 130;
      b.alpha = 0;
      this.container.addChildAt(b, 0);
      this.bars.push(b);
      gsap.fromTo(
        b,
        { y: b.y - 60, alpha: 0 },
        { y: b.y, alpha: 1, duration: 0.5, delay: 0.3 + i * 0.06, ease: "bounce.out" },
      );
    }
  }
}
