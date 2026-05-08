import { useEffect, useRef } from "react";
import { SlotGame } from "@/game/SlotGame";

export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const game = new SlotGame();
    let cancelled = false;
    game.init(ref.current).catch((e: unknown) => console.error("Game init failed", e));
    return () => {
      cancelled = true;
      void cancelled;
      game.destroy();
    };
  }, []);

  return (
    <div
      ref={ref}
      className="fixed inset-0 h-screen w-screen overflow-hidden bg-slate-900"
      aria-label="Vault Heist slot game"
    />
  );
}
