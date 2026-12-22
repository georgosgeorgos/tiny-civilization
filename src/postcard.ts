export type PostcardInfo = {
  title: string;
  era: string;
  landmark: string;
  year: number;
  season: string;
  people: number;
  neighbors: number;
  seed: number;
};

/** Composite a clean, framed PNG postcard from the live WebGL canvas. */
export function renderPostcardDataUrl(sourceCanvas: HTMLCanvasElement, info: PostcardInfo): string {
  const width = Math.max(640, sourceCanvas.width || 1280);
  const height = Math.max(360, sourceCanvas.height || 720);
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Unable to create 2D canvas context for postcard.");

  ctx.drawImage(sourceCanvas, 0, 0, width, height);

  // Subtle bottom gradient scrim so typography stays crisp over bright water or snow.
  const scrim = ctx.createLinearGradient(0, height * 0.68, 0, height);
  scrim.addColorStop(0, "rgba(6, 14, 20, 0)");
  scrim.addColorStop(1, "rgba(6, 14, 20, 0.78)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  // Delicate parchment inset frame.
  const inset = Math.round(Math.min(width, height) * 0.024);
  ctx.strokeStyle = "rgba(243, 239, 228, 0.32)";
  ctx.lineWidth = Math.max(1, Math.round(width / 960));
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  const scale = width / 1280;
  const padX = inset + Math.round(28 * scale);
  const baseY = height - inset - Math.round(26 * scale);

  ctx.textBaseline = "bottom";
  ctx.fillStyle = "#7ce0c2";
  ctx.font = `700 ${Math.round(13 * scale)}px "Segoe UI", sans-serif`;
  ctx.fillText(`TINY CIVILIZATION  ·  ${info.era.toUpperCase()} ERA  ·  ${info.landmark.toUpperCase()}`, padX, baseY - Math.round(52 * scale));

  ctx.fillStyle = "#f3efe4";
  ctx.font = `700 ${Math.round(34 * scale)}px "Iowan Old Style", Palatino, Georgia, serif`;
  ctx.fillText(info.title, padX, baseY - Math.round(14 * scale));

  ctx.fillStyle = "#c9d7d0";
  ctx.font = `600 ${Math.round(15 * scale)}px "Segoe UI", sans-serif`;
  ctx.fillText(
    `Year ${info.year} · ${info.season} · ${info.people} residents${info.neighbors > 0 ? ` · ${info.neighbors} neighboring societies` : ""}`,
    padX,
    baseY + Math.round(8 * scale),
  );

  // Right-aligned seed stamp.
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(243, 239, 228, 0.72)";
  ctx.font = `600 ${Math.round(13 * scale)}px "Segoe UI", sans-serif`;
  ctx.fillText(`Seed #${info.seed}`, width - padX, baseY + Math.round(8 * scale));

  return out.toDataURL("image/png");
}

export function downloadPostcardPng(sourceCanvas: HTMLCanvasElement, info: PostcardInfo): void {
  const dataUrl = renderPostcardDataUrl(sourceCanvas, info);
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `tiny-civilization-y${info.year}-seed${info.seed}.png`;
  link.click();
}
