declare module "imagetracerjs" {
  const tracer: {
    imagedataToSVG(image: ImageData, options: Record<string, unknown>): string;
  };
  export default tracer;
}
declare module "gifenc" {
  export function GIFEncoder(): {
    writeFrame(
      indices: Uint8Array,
      w: number,
      h: number,
      options: Record<string, unknown>,
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  };
  export function quantize(data: Uint8ClampedArray, size: number): number[][];
  export function applyPalette(
    data: Uint8ClampedArray,
    palette: number[][],
  ): Uint8Array;
}
declare module "csso" {
  export function minify(css: string): { css: string };
}
declare module "parse-hdr" {
  export default function parse(buffer: Uint8Array): {
    shape: [number, number];
    data: Float32Array;
  };
}
