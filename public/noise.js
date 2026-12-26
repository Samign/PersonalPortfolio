/*
  Small maths helpers for drawing stone. Used by marble.js and crack.js.
*/

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, amount) => from + (to - from) * amount;

// 0 below start, 1 above end, and a soft curve in between.
function smoothstep(start, end, value) {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

// Always gives the same "random" number, from 0 to 1, for the same input.
function randomAt(x, y = 0) {
  let a = (x * 0.1031) % 1;
  let b = (y * 0.1031) % 1;
  if (a < 0) a += 1;
  if (b < 0) b += 1;
  const sum = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return ((a + b + sum * 2) * (a + sum)) % 1;
}

function noise(x, y) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  let fx = x - cellX;
  let fy = y - cellY;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);

  const top = mix(randomAt(cellX, cellY), randomAt(cellX + 1, cellY), fx);
  const bottom = mix(randomAt(cellX, cellY + 1), randomAt(cellX + 1, cellY + 1), fx);
  return mix(top, bottom, fy);
}

// Several layers of noise, each finer and fainter than the last.
function layeredNoise(x, y) {
  let sum = 0;
  let strength = 0.5;
  for (let i = 0; i < 6; i++) {
    sum += strength * noise(x, y);
    [x, y] = [1.62 * x - 1.18 * y + 3.1, 1.18 * x + 1.62 * y + 3.1];
    strength *= 0.5;
  }
  return sum;
}

// Noise made of straight pieces, so it gets corners like broken stone.
function jagged(x) {
  const i = Math.floor(x);
  return mix(randomAt(i + 311, 7), randomAt(i + 312, 7), x - i) - 0.5;
}