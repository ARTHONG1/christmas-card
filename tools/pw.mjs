import { createRequire } from 'module'; import { readdirSync } from 'fs'; import { homedir } from 'os';
const base = homedir() + '/Library/VibeCoding/AgentTools/playwright/';
const dir = readdirSync(base).filter(d => !d.startsWith('.')).sort().pop();
const { chromium } = createRequire(base + dir + '/node_modules/')('playwright-core');
export const GPU = ['--enable-gpu', '--ignore-gpu-blocklist'], NOGL = ['--disable-gpu', '--disable-software-rasterizer']; // 정상, 3D 막힘
export const launch = (args = GPU) => chromium.launch({ channel: 'chrome', headless: !process.env.SHOW, args });
export const URL0 = process.env.URL0 ?? 'http://127.0.0.1:5180/';
export const PHONE = { viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1440, height: 810 } };
