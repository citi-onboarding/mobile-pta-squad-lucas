import * as T from "three";

// The web portal draws its surface textures on a canvas; the phone has none,
// so the same patterns are filled in memory, pixel by pixel.

function dataTexture(
  size: [number, number],
  fill: (data: Uint8Array, w: number, h: number) => void,
  { srgb = false, repeat }: { srgb?: boolean; repeat?: [number, number] } = {},
) {
  const [w, h] = size;
  const data = new Uint8Array(w * h * 4);
  fill(data, w, h);
  const texture = new T.DataTexture(data, w, h);
  if (srgb) texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  if (repeat) {
    texture.wrapS = T.RepeatWrapping;
    texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  texture.needsUpdate = true;
  return texture;
}

/** A fine matte grain, for the plug's amber. */
export const grainTexture = () =>
  dataTexture(
    [128, 128],
    (data, w, h) => {
      for (let i = 0; i < w * h; i++) {
        const v = (205 + Math.random() * 50) | 0;
        data.set([v, v, v, 255], i * 4);
      }
    },
    { repeat: [2.5, 2.5] },
  );

/** Brushed metal: thin horizontal streaks, for the socket's plate. */
export const brushedTexture = () =>
  dataTexture(
    [256, 64],
    (data, w, h) => {
      data.fill(200);
      for (let i = 0; i < 450; i++) {
        const y = (Math.random() * h) | 0;
        const x0 = (Math.random() * w) | 0;
        const length = (15 + Math.random() * 80) | 0;
        const v = 150 + Math.random() * 100;
        for (let x = x0; x < x0 + length; x++) {
          const at = (y * w + (x % w)) * 4;
          const mixed = (data[at] + v) / 2;
          data[at] = mixed;
          data[at + 1] = mixed;
          data[at + 2] = mixed;
        }
      }
      for (let i = 3; i < data.length; i += 4) data[i] = 255;
    },
    { repeat: [1.2, 1.2] },
  );

/**
 * A basket braid: pairs of round strands crossing over and under on the two
 * diagonals, repeating without a seam. For the cable.
 */
export const braidTexture = () =>
  dataTexture(
    [128, 128],
    (data, w, h) => {
      const cells = 4;
      const fract = (v: number) => v - Math.floor(v);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const a = ((x + 0.5) / w + (y + 0.5) / h) * (cells / 2);
          const b = ((x + 0.5) / w - (y + 0.5) / h + 1) * (cells / 2);
          const over = (Math.floor(a) + Math.floor(b)) % 2 === 0;
          const [along, across] = over ? [a, b] : [b, a];
          const round = Math.sin(fract(across * 2) * Math.PI) ** 0.6;
          const dip = 0.45 + 0.55 * Math.sin(fract(along) * Math.PI) ** 0.5;
          const light = round * dip * (over ? 1 : 0.8);
          data.set(
            [14 + 50 * light, 15 + 51 * light, 18 + 57 * light, 255],
            (y * w + x) * 4,
          );
        }
      }
    },
    { srgb: true, repeat: [60, 5] },
  );
