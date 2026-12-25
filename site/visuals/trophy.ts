import { n } from "./shared.ts";

// The trophy the leaders carry.
const cup = "M-.5-.8H.5C.5-.1 .3 .2 .08 .28V.52H.32V.76H-.32V.52H-.08V.28C-.3 .2-.5-.1-.5-.8Z";
const handles = "M-.49-.62C-.98-.7-.92-.05-.33 0M.49-.62C.98-.7 .92-.05 .33 0";
export const trophy = (x: number, y: number, size: number) => `<g class="trophy" transform="translate(${n(x)} ${n(y)}) scale(${n(size)})"><path class="handles" d="${handles}"/><path d="${cup}"/></g>`;
