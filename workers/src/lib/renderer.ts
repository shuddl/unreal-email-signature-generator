import satori from 'satori';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
// @ts-expect-error - WASM module import handled by wrangler bundler
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';

let wasmInitialized = false;

async function ensureWasm(): Promise<void> {
  if (!wasmInitialized) {
    await initWasm(resvgWasm);
    wasmInitialized = true;
  }
}

let fontData: ArrayBuffer | null = null;

export async function loadFont(assets: R2Bucket): Promise<ArrayBuffer> {
  if (fontData) return fontData;

  // Try loading from R2 first
  const obj = await assets.get('fonts/Inter-Bold.woff');
  if (obj) {
    fontData = await obj.arrayBuffer();
    return fontData;
  }

  // Fallback: fetch from Google Fonts CDN
  const res = await fetch(
    'https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYMZhrib2Bg-4.ttf'
  );
  fontData = await res.arrayBuffer();
  return fontData;
}

export interface RenderOptions {
  width: number;
  height: number;
  jsx: React.ReactNode;
  fonts: { name: string; data: ArrayBuffer; weight: number; style: string }[];
}

export async function renderToPng(options: RenderOptions): Promise<Uint8Array> {
  await ensureWasm();

  const svg = await satori(options.jsx as React.ReactElement, {
    width: options.width,
    height: options.height,
    fonts: options.fonts.map((f) => ({
      name: f.name,
      data: f.data,
      weight: f.weight as 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900,
      style: f.style as 'normal' | 'italic',
    })),
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: options.width },
  });
  const pngData = resvg.render();
  return pngData.asPng();
}
