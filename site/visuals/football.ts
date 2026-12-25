import { n } from "./shared.ts";

// A football of any size, which can spin.
// One pentagon in the middle with seams to the edge, for a ball of radius 1.
const seams = [0, 1, 2, 3, 4].map((i) => {
  const angle = (i / 5) * 2 * Math.PI - Math.PI / 2, x = Math.cos(angle), y = Math.sin(angle);
  return { panel: `${i ? "L" : "M"}${(x * 0.42).toFixed(2)} ${(y * 0.42).toFixed(2)}`, seam: `M${(x * 0.42).toFixed(2)} ${(y * 0.42).toFixed(2)}L${(x * 0.95).toFixed(2)} ${(y * 0.95).toFixed(2)}` };
});
const panel = `${seams.map((x) => x.panel).join("")}Z`, seam = seams.map((x) => x.seam).join("");

export function football(x: number, y: number, size: number, turn: number): string {
  return `<g class="ball" transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${n(size)})"><circle r="1"/><path class="seam" d="${seam}"/><path class="panel" d="${panel}"/></g>`;
}
