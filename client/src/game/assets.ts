export const ASSET_URLS = {
  mainScene:    "/assets/main_scene.png",
  mainScene2:   "/assets/main_scene2.png",
} as const;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export const FOX_IDLE_FRAMES  = range(61).map(i => `/assets/fox_idle/Fox-Idle_${String(i).padStart(2, "0")}.png`);
export const FOX_WIN_FRAMES   = range(61).map(i => `/assets/fox_win/Win_${String(i).padStart(2, "0")}.png`);

export const BIG_WIN_FRAMES        = range(46).map(i => `/assets/big_win_anim/Big_Win_${String(i).padStart(2, "0")}.png`);
export const MEGA_WIN_FRAMES       = range(46).map(i => `/assets/mega_win_anim/Mega_Win_${String(i).padStart(2, "0")}.png`);
export const SUPER_MEGA_WIN_FRAMES = range(46).map(i => `/assets/super_mega_win_anim/Super_Mega_Win_${String(i).padStart(2, "0")}.png`);
export const TOTAL_WIN_FRAMES      = range(46).map(i => `/assets/total_win_anim/Total_Win_${String(i).padStart(2, "0")}.png`);
