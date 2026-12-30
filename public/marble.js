/*
  Draws the slab: the marble, the engraved text, the portrait, the plaque and
  the screws. Everything is drawn once, at full sharpness, and then only moved
  around by the browser. That's why it also runs well without a graphics card.
*/

const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isBlackStone = () => document.documentElement.dataset.stone === "black";

const Slab = (() => {
  const face = document.getElementById("face");
  const slab = document.getElementById("slab");
  const plaque = document.getElementById("plate");
  const plaquePicture = document.getElementById("plaque-picture");
  const portrait = document.getElementById("portrait");

  // Light comes from the upper left
  const LIGHT_X = -0.552;
  const LIGHT_Y = -0.834;

  const page = { width: 1, height: 1 };
  const view = {
    plaqueHome: null, // where the plaque hangs: x, y, width, height
    plaquePose: null, // where its center is now: x, y, angle
    screws: [], // x, y, angle, size
    screwInset: 44
  };

  let scale = 1; // picture pixels per page pixel
  let walls = {}; // the finished slabs, by colour
  const cleanStones = {}; // the stone behind each button, by colour
  let stoneSamples = {}; // small copies of the stones, to look up colours in
  let isReady = false;
  let buildNumber = 0;

  /* ---------- Helpers ---------- */

  const nameOf = black => (black ? "black" : "white");
  const pause = () => new Promise(resolve => setTimeout(resolve, 0));

  function createCanvas(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  }

  // Keeps the canvas out of the graphics card's memory, because the drawing
  // here reads the pixels back.
  const getContext = canvas => canvas.getContext("2d", { willReadFrequently: true });

  /* ---------- The marble ---------- */

  // How much of the page one picture covers
  const MARBLE_WIDTH = 1920;
  const MARBLE_HEIGHT = 2200;

  const pictures = {};

  async function loadImage(file) {
    const image = new Image();
    image.src = `images/${file}`;
    await image.decode();
    return image;
  }

  // Every picture is loaded only once.
  function getPicture(file) {
    pictures[file] ??= loadImage(file);
    return pictures[file];
  }

  const getMarble = black => getPicture(`marble-${nameOf(black)}.webp`);

  // Covers the whole page. Below the picture, it continues as a mirror image.
  function drawMarble(context, marble) {
    const zoom = Math.max(1, page.width / MARBLE_WIDTH);
    const width = MARBLE_WIDTH * zoom;
    const height = MARBLE_HEIGHT * zoom;
    context.imageSmoothingQuality = "high";

    for (let i = 0; i * height < page.height; i++) {
      context.save();
      if (i % 2) {
        context.translate(0, (i + 1) * height);
        context.scale(1, -1);
      } else {
        context.translate(0, i * height);
      }
      context.drawImage(marble, 0, 0, width, height);
      context.restore();
    }
  }

  // A small copy of the wall, made before anything is carved into it.
  function createSample(wall) {
    const size = 0.25;
    const canvas = createCanvas(page.width * size, page.height * size);
    const context = getContext(canvas);
    context.drawImage(wall, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return { data, width, height, size };
  }

  // The colour of the bare stone at a point on the page.
  function stoneColorAt(x, y, black) {
    const { data, width, height, size } = stoneSamples[nameOf(black)];
    const column = clamp(Math.floor(x * size), 0, width - 1);
    const row = clamp(Math.floor(y * size), 0, height - 1);
    const i = (row * width + column) * 4;
    return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
  }

  const goldIn = (red, blue) => clamp((red - blue - 0.2) / 0.2, 0, 1);

  /* ---------- Measuring the letters ---------- */

  // Replaces every value with the squared distance to the nearest zero.
  // This is the distance transform by Felzenszwalb and Huttenlocher.
  function distanceTransform(grid, width, height) {
    const longest = Math.max(width, height);
    const values = new Float64Array(longest);
    const parabolas = new Int32Array(longest);
    const borders = new Float64Array(longest + 1);

    function transformLine(start, stride, length) {
      for (let i = 0; i < length; i++) values[i] = grid[start + i * stride];

      let last = 0;
      parabolas[0] = 0;
      borders[0] = -1e20;
      borders[1] = 1e20;

      for (let i = 1; i < length; i++) {
        let crossing;
        do {
          const j = parabolas[last];
          crossing = (values[i] - values[j] + i * i - j * j) / (i - j) / 2;
        } while (crossing <= borders[last] && --last > -1);

        last++;
        parabolas[last] = i;
        borders[last] = crossing;
        borders[last + 1] = 1e20;
      }

      let current = 0;
      for (let i = 0; i < length; i++) {
        while (borders[current + 1] < i) current++;
        const j = parabolas[current];
        grid[start + i * stride] = values[j] + (i - j) ** 2;
      }
    }

    for (let x = 0; x < width; x++) transformLine(x, width, height);
    for (let y = 0; y < height; y++) transformLine(y * width, 1, width);
  }

  // Distance to the edge of the letters: positive inside, negative outside.
  function distanceToEdge(ink, width, height, scale) {
    const count = width * height;
    const outside = new Float64Array(count);
    const inside = new Float64Array(count);

    for (let i = 0; i < count; i++) {
      const alpha = ink[i * 4 + 3] / 255;
      if (alpha === 1) {
        outside[i] = 0;
        inside[i] = 1e10;
      } else if (alpha === 0) {
        outside[i] = 1e10;
        inside[i] = 0;
      } else {
        outside[i] = Math.max(0, 0.5 - alpha) ** 2;
        inside[i] = Math.max(0, alpha - 0.5) ** 2;
      }
    }

    distanceTransform(outside, width, height);
    distanceTransform(inside, width, height);

    const distance = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      distance[i] = (Math.sqrt(inside[i]) - Math.sqrt(outside[i])) / scale;
    }
    return distance;
  }

  function blur(source, width, height) {
    const result = source.slice();
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const sides = source[i - 1] + source[i + 1] + source[i - width] + source[i + width];
        const corners =
          source[i - width - 1] +
          source[i - width + 1] +
          source[i + width - 1] +
          source[i + width + 1];
        result[i] = (source[i] * 4 + sides * 2 + corners) / 16;
      }
    }
    return result;
  }

  // Draws every character exactly where the browser has placed it.
  function drawText(context, element, origin) {
    const style = getComputedStyle(element);
    const textNode = element.firstChild;
    const range = document.createRange();
    const uppercase = style.textTransform === "uppercase";
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

    let position = 0;
    for (const character of textNode.data) {
      range.setStart(textNode, position);
      position += character.length;
      range.setEnd(textNode, position);
      if (!character.trim()) continue;

      const box = range.getBoundingClientRect();
      const letter = uppercase ? character.toUpperCase() : character;
      const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
        context.measureText(letter);
      const baseline = box.top - origin.top + (box.height - ascent - descent) / 2 + ascent;
      context.fillText(letter, box.left - origin.left, baseline);
    }
  }

  // Finds the shape of every piece of text on the page. x and y are where the
  // piece starts, in picture pixels.
  function measureLetters() {
    const padding = Math.ceil(21 * scale);
    const origin = face.getBoundingClientRect();
    const sheet = createCanvas(1, 1);
    const context = getContext(sheet);
    const pieces = [];

    for (const element of face.querySelectorAll("[data-cut]")) {
      const box = element.getBoundingClientRect();
      const isLine = element.matches(".rule, .divider");
      if (!box.width || (!element.firstChild && !isLine)) continue;

      const x = Math.max(0, Math.floor((box.left - origin.left) * scale) - padding);
      const y = Math.max(0, Math.floor((box.top - origin.top) * scale) - padding);
      const width = Math.ceil(box.width * scale) + padding * 2;
      const height = Math.ceil(box.height * scale) + padding * 2;

      sheet.width = width;
      sheet.height = height;
      context.setTransform(scale, 0, 0, scale, -x, -y);
      context.fillStyle = "#fff";
      if (isLine) {
        context.fillRect(box.left - origin.left, box.top - origin.top, box.width, box.height);
      } else {
        drawText(context, element, origin);
      }

      const ink = context.getImageData(0, 0, width, height).data;
      const isSmall = element.dataset.cut === "small";
      const piece = {
        x,
        y,
        width,
        height,
        padding,
        isSmall,
        onPlaque: plaque.contains(element),
        isButton: element.matches(".view"),
        element
      };
      if (isSmall) {
        piece.ink = ink;
      } else {
        const fontSize = parseFloat(getComputedStyle(element).fontSize);
        piece.depth = element.id === "name" ? 0.52 : clamp(fontSize / 72, 0.5, 1);
        piece.distance = distanceToEdge(ink, width, height, scale);
        piece.smooth = blur(blur(piece.distance, width, height), width, height);
      }
      pieces.push(piece);
    }
    return pieces;
  }

  /* ---------- Engraving ---------- */

  // Makes the stone behind small text a bit plainer, so it's easier to read.
  function calmStone(context, { x: left, y: top, width, height, padding }, black) {
    const picture = context.getImageData(left, top, width, height);
    const { data } = picture;
    const plain = black ? [0.11, 0.107, 0.105] : [0.8, 0.797, 0.79];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const toSide = Math.min(x, width - 1 - x, y, height - 1 - y);
        const fade = smoothstep(0, padding, toSide);
        const gold = goldIn(data[i] / 255, data[i + 2] / 255);
        let calm = smoothstep(-19, -4, -20 + 15 * fade);
        calm *= black ? 0.62 + 0.33 * gold : 0.55 + 0.38 * gold;
        for (let c = 0; c < 3; c++) data[i + c] = mix(data[i + c], plain[c] * 255, calm);
      }
    }
    context.putImageData(picture, left, top);
  }

  // Small text is ink in the stone, or on a gold button.
  function writeSmallText(context, piece, left, top, black) {
    const { width, height, ink, onPlaque, isButton } = piece;
    const picture = context.getImageData(left, top, width, height);
    const { data } = picture;
    const rowsAbove = Math.max(1, Math.round(1.1 * scale)) * width * 4;

    let inkColor = black || onPlaque ? [0.9, 0.87, 0.81] : [0.11, 0.095, 0.08];
    if (isButton) inkColor = [0.106, 0.075, 0.02];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const amount = ink[i + 3] / 255;
        const upperEdge = i >= rowsAbove ? ink[i + 3 - rowsAbove] / 255 : 0;
        if (!amount && !upperEdge) continue;

        const edge = onPlaque || isButton ? 1 : 1 - upperEdge * 0.35 * (1 - amount);
        const strength = onPlaque ? 1.05 : 0.9 + 0.2 * noise((x / scale) * 0.7, (y / scale) * 0.7);
        for (let c = 0; c < 3; c++) {
          const stone = (data[i + c] / 255) * edge;
          data[i + c] = mix(stone, inkColor[c] * strength, amount * 0.96) * 255;
        }
      }
    }
    context.putImageData(picture, left, top);
  }

  // Reads the distance field between its pixels.
  function readDistance({ distance, width, height }, x, y) {
    x = clamp(x, 0, width - 1.001);
    y = clamp(y, 0, height - 1.001);
    const column = Math.floor(x);
    const row = Math.floor(y);
    const i = row * width + column;
    const top = mix(distance[i], distance[i + 1], x - column);
    const bottom = mix(distance[i + width], distance[i + width + 1], x - column);
    return mix(top, bottom, y - row);
  }

  // White slab: a V-shaped cut, dark on the side nearest the light.
  function shadeWhiteCut(piece, x, y, depth, lit) {
    const reach = 3.6 * scale;
    const towardsLight = readDistance(piece, x + LIGHT_X * reach, y + LIGHT_Y * reach) + 0.7;
    const shadow = 1 - smoothstep(-1.2, 1.4, towardsLight);
    return (0.62 + lit * 0.34) * mix(1, 0.35, shadow) * (1 - 0.26 * smoothstep(1, 8, depth));
  }

  // Black slab: a white floor, shaped by a soft shadow from the upper edge.
  function shadeBlackCut(piece, x, y, depth, lit) {
    let shadow = 0;
    for (let i = 1; i < 7; i++) {
      const reach = i * 1.15 * piece.depth * scale;
      const towardsLight = readDistance(piece, x + LIGHT_X * reach, y + LIGHT_Y * reach);
      shadow += 1 - smoothstep(-0.9, 0.9, towardsLight + 1);
    }

    const pageX = (piece.x + x) / scale;
    const pageY = (piece.y + y) / scale;
    let floor = 0.84 + 0.08 * noise(pageX * 1.4, pageY * 1.4);
    floor += 0.08 * noise(pageX * 0.35, pageY * 0.5);
    floor *= mix(1, 0.035, (shadow / 6) ** 0.62);
    const nearWall = 0.55 + 0.45 * smoothstep(0, 2.6 * piece.depth, depth);
    floor *= mix(1, nearWall, smoothstep(-0.4, 0.35, -lit));
    return floor * (1 + 0.16 * (1 - smoothstep(0.6, 2.4, depth)) * smoothstep(0.2, 0.8, lit));
  }

  function engraveLetters(context, piece, black) {
    const { width, height, distance, smooth } = piece;
    const picture = context.getImageData(piece.x, piece.y, width, height);
    const { data } = picture;
    const plain = black ? [0.11, 0.107, 0.105] : [0.8, 0.797, 0.79];
    const clean = black ? [0.93, 0.92, 0.9] : [0.95, 0.945, 0.93];
    const shadeCut = black ? shadeBlackCut : shadeWhiteCut;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        if (distance[index] < -19) continue;

        const i = index * 4;
        const gold = goldIn(data[i] / 255, data[i + 2] / 255);
        const calm = black ? 0.62 + 0.33 * gold : 0.55 + 0.38 * gold;
        const near = smoothstep(-19, -4, distance[index]) * calm;
        const depth = distance[index] + (black ? 1.6 : 0.7);
        const inside = smoothstep(-0.55, 0.45, depth);

        let shade = 0;
        let rimLight = 0;
        if (depth > -2.4) {
          const slopeX = smooth[index + 1] - smooth[index - 1];
          const slopeY = smooth[index + width] - smooth[index - width];
          const length = Math.max(Math.hypot(slopeX, slopeY), 1.2 / scale);
          const lit = (slopeX * LIGHT_X + slopeY * LIGHT_Y) / length;
          if (!black) rimLight = smoothstep(-2.4, -0.3, depth) * (1 - inside) * lit * 0.16;
          if (inside > 0) shade = shadeCut(piece, x, y, depth, lit);
        }

        for (let c = 0; c < 3; c++) {
          const stone = data[i + c] / 255;
          const cut = black ? clean[c] : mix(stone, clean[c], 0.5 + 0.5 * gold);
          const color = mix(mix(stone, plain[c], near), cut * shade, inside);
          data[i + c] = (color + rimLight) * 255;
        }
      }
    }
    context.putImageData(picture, piece.x, piece.y);
  }

  /* ---------- The portrait ---------- */

  function readPicture(image, width, height) {
    const canvas = createCanvas(width, height);
    const context = getContext(canvas);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  }

  // Layered noise is slow, so it's worked out on a coarse grid.
  function createNoiseGrid(width, height, size, offset) {
    const step = 6;
    const columns = Math.ceil(width / step) + 2;
    const rows = Math.ceil(height / step) + 2;
    const values = new Float32Array(columns * rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        values[y * columns + x] = layeredNoise(
          (x * step) / size + offset,
          (y * step) / size + offset
        );
      }
    }
    return (x, y) =>
      readDistance({ distance: values, width: columns, height: rows }, x / step, y / step);
  }

  async function drawPortrait(context, black) {
    const origin = face.getBoundingClientRect();
    const box = portrait.getBoundingClientRect();
    if (!box.width) return;

    // Red and green in the relief say which way the surface leans, blue says
    // how light the stone is
    const [reliefImage, paintImage] = await Promise.all([
      getPicture("portrait-relief.jpg"),
      getPicture("portrait-colors.jpg")
    ]);

    const left = Math.round((box.left - origin.left) * scale);
    const top = Math.round((box.top - origin.top) * scale);
    const width = Math.round(box.width * scale);
    const height = Math.round(box.height * scale);
    const relief = readPicture(reliefImage, width, height);
    const paint = readPicture(paintImage, width, height);
    const picture = context.getImageData(left, top, width, height);
    const { data } = picture;

    const shoulders = createNoiseGrid(box.width, box.height, 26, 0);
    const wear = createNoiseGrid(box.width, box.height, 34, 60);
    const paintStrength = SETTINGS.portraitColor ?? 0.6;
    const plain = black ? [0.075, 0.073, 0.072] : [0.86, 0.855, 0.845];
    const marble = [0.88, 0.865, 0.84];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const tone = relief[i + 2] / 255;
        let leanX = (relief[i] / 255) * 2 - 1;
        let leanY = (relief[i + 1] / 255) * 2 - 1;
        const steepness = Math.hypot(leanX, leanY);
        const figure = smoothstep(0.05, 0.15, tone);
        if (figure <= 0 && steepness < 0.007) continue;
        const flatten = smoothstep(0.006, 0.03, steepness);
        leanX *= flatten;
        leanY *= flatten;

        // The shoulders were never finished: they fade out into rough stone
        const u = x / width;
        const v = y / height;
        const grain = shoulders(x / scale, y / scale) - 0.48;
        let finished = 1 - smoothstep(0.74, 0.99, v + grain * 0.22);
        finished *= smoothstep(0, 0.12, Math.min(u, 1 - u) + grain * 0.12);
        finished *= smoothstep(0, 0.03, v);
        if (finished <= 0) continue;

        // Light on the surface. 1 is flat stone.
        const height3d = Math.sqrt(Math.max(0, 1 - leanX * leanX - leanY * leanY));
        const lit = height3d + (leanX * LIGHT_X + leanY * LIGHT_Y) * 1.2;
        let shade = lit > 1 ? 1 + 0.22 * (1 - Math.exp((1 - lit) * 1.6)) : Math.max(lit, 0.1);
        const softShade = mix(1, shade, 0.5);
        shade = mix(shade, 1, 0.35 * paintStrength);

        // Veins fade on the face, so none of them crosses an eye
        const onFace = 1 - smoothstep(0.8, 1.25, Math.hypot((u - 0.49) / 0.22, (v - 0.42) / 0.31));
        const worn = smoothstep(0.4, 0.72, wear(x / scale, y / scale));
        const painted = paintStrength * figure * (1 - 0.3 * worn) * mix(0.68, 1, onFace);

        const cut = smoothstep(0.3, 1, tone) * figure;
        const polish = smoothstep(1, 1.2, shade) * 0.16 * figure;

        for (let c = 0; c < 3; c++) {
          const wall = data[i + c] / 255;
          const stone = mix(wall, plain[c], onFace * 0.86);
          const pigment = (paint[i + c] / 255) ** 0.82;
          let color;
          if (black) {
            // The more is cut away, the paler the black stone gets
            color = stone * mix(1, shade, 0.6) + marble[c] * shade * (cut * 0.74 + 0.07 * figure);
            color += marble[c] * polish;
            color = mix(color, stone * 0.7 + marble[c] * pigment * softShade * 0.92, painted);
          } else {
            color = stone * mix(1, shade, 0.92) * (1 - 0.42 * figure * (1 - tone));
            color = mix(color, (stone / 0.86) * pigment * softShade, painted);
          }
          data[i + c] = mix(wall, color, finished) * 255;
        }
      }
    }
    context.putImageData(picture, left, top);
  }

  /* ---------- The plaque ---------- */

  const PLAQUE_MARGIN = 80; // room for the shadow around it

  // What the wall looks like behind the plaque.
  function drawWallMarks(context) {
    const { x, y, width, height } = view.plaqueHome;
    for (let i = -11; i < 12; i++) {
      context.strokeStyle = `rgba(0, 0, 0, ${0.16 * Math.exp(-Math.abs(i) / 5)})`;
      context.strokeRect(x - i, y - i, width + i * 2, height + i * 2);
    }

    for (const holeX of [x + view.screwInset, x + width - view.screwInset]) {
      for (const holeY of [y + view.screwInset, y + height - view.screwInset]) {
        context.beginPath();
        context.arc(holeX, holeY, 4.4, 0, Math.PI * 2);
        context.fillStyle = "#030303";
        context.fill();
        context.strokeStyle = "rgba(255, 255, 255, 0.12)";
        context.stroke();
      }
    }
  }

  function drawPlaque(marble, pieces) {
    const home = view.plaqueHome;
    const isNarrow = home.width < 600;
    const border = isNarrow ? 13 : 22;
    const thickness = isNarrow ? 5 : 9;
    const halfWidth = home.width / 2;
    const halfHeight = home.height / 2;
    const canvas = createCanvas(
      (home.width + PLAQUE_MARGIN * 2) * scale,
      (home.height + PLAQUE_MARGIN * 2) * scale
    );
    const { width, height } = canvas;
    const context = getContext(canvas);

    // The frame is cut from the white marble
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.translate(PLAQUE_MARGIN - home.x, PLAQUE_MARGIN - home.y);
    drawMarble(context, marble);
    const picture = context.getImageData(0, 0, width, height);
    const { data } = picture;

    // Distance to the edge: negative on the plaque, positive outside
    function edgeAt(x, y) {
      const kx = Math.abs(x) - halfWidth + 7;
      const ky = Math.abs(y) - halfHeight + 7;
      return Math.hypot(Math.max(kx, 0), Math.max(ky, 0)) + Math.min(Math.max(kx, ky), 0) - 7;
    }

    // How much the nearest side of the frame faces the light
    function facingAt(x, y) {
      const kx = Math.abs(x) - halfWidth + 7;
      const ky = Math.abs(y) - halfHeight + 7;
      if (kx > 0 && ky > 0) {
        return (kx * Math.sign(x) * LIGHT_X + ky * Math.sign(y) * LIGHT_Y) / Math.hypot(kx, ky);
      }
      return kx > ky ? Math.sign(x) * LIGHT_X : Math.sign(y) * LIGHT_Y;
    }

    function shadeFrame(edge, facing) {
      const across = -edge / border;
      const outerSlope = 1 - smoothstep(0.24, 0.3, across);
      const innerSlope = smoothstep(0.66, 0.72, across);
      const outerGroove = 1 - smoothstep(0.3, 1.3, Math.abs(-edge - border * 0.27));
      const innerGroove = 1 - smoothstep(0.3, 1.3, Math.abs(-edge - border * 0.69));
      const light = 0.9 + outerSlope * facing * 0.34 - innerSlope * (facing * 0.46 + 0.06);
      return light * (1 - 0.38 * outerGroove - 0.45 * innerGroove);
    }

    function shadePlate(x, y, edge, facing) {
      const slant = (x * 0.8 + y) / 520;
      let reflection = smoothstep(-0.62, -0.45, slant) * (1 - smoothstep(-0.16, -0.02, slant));
      reflection += 0.55 * smoothstep(0.1, 0.15, slant) * (1 - smoothstep(0.24, 0.3, slant));
      let plate = 0.03 + reflection * 0.017 + (noise(x * 1.9, y * 1.9) - 0.5) * 0.008;

      const fromFrame = Math.max(-edge - border, 0);
      if (fromFrame < 40) {
        plate *= 1 - Math.exp(-fromFrame / 7) * (0.55 + 0.4 * Math.max(facing, 0));
      }
      const hole = Math.hypot(
        Math.abs(x) - halfWidth + view.screwInset,
        Math.abs(y) - halfHeight + view.screwInset
      );
      plate *= smoothstep(3.8, 5, hole);
      return plate + 0.16 * (1 - smoothstep(0, 1.3, Math.abs(hole - 5.2)));
    }

    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const i = (row * width + column) * 4;
        const x = (column + 0.5) / scale - PLAQUE_MARGIN - halfWidth;
        const y = (row + 0.5) / scale - PLAQUE_MARGIN - halfHeight;
        const edge = edgeAt(x, y);
        const onPlaque = 1 - smoothstep(-0.6, 0.6, edge);
        const facing = facingAt(x, y);

        // Around the plaque: its shadow, and its thickness below the frame
        let shadow = 0;
        let side = 0;
        let sideShade = 0;
        if (onPlaque < 1) {
          const shadowEdge = Math.max(edgeAt(x - 8, y - 16), 0);
          shadow = 1 - 0.72 * Math.exp(-shadowEdge / 20);
          shadow = 1 - shadow * (1 - 0.5 * Math.exp(-Math.max(edge, 0) / 3));
          if (shadow < 0.012) shadow = 0;
          const sideEdge = edgeAt(x - thickness * 0.35, y - thickness);
          side = 1 - smoothstep(-0.6, 0.6, sideEdge);
          sideShade = -sideEdge / thickness < 0.3 ? 0.3 : 0.5;
        }

        const onFrame = smoothstep(-border - 0.6, -border + 0.6, edge);
        const frameShade = onFrame > 0 && onPlaque > 0 ? shadeFrame(edge, facing) : 0;
        const plate = onFrame < 1 ? shadePlate(x, y, edge, facing) : 0;

        const solid = Math.max(onPlaque, side);
        const alpha = solid + (1 - solid) * shadow;
        for (let c = 0; c < 3; c++) {
          const stone = data[i + c] / 255;
          const frame = mix(stone, 0.95, 0.6) * frameShade;
          const front = mix(plate, frame, onFrame);
          const color = mix(stone * sideShade * side, front, onPlaque);
          data[i + c] = alpha ? (color / alpha) * 255 : 0;
        }
        data[i + 3] = alpha * 255;
      }
    }
    context.putImageData(picture, 0, 0);

    const offsetX = Math.round((PLAQUE_MARGIN - home.x) * scale);
    const offsetY = Math.round((PLAQUE_MARGIN - home.y) * scale);
    for (const piece of pieces) {
      if (piece.onPlaque) {
        writeSmallText(context, piece, piece.x + offsetX, piece.y + offsetY, true);
      }
    }

    // Show it. The picture lies inside the plaque, so it moves along with it.
    plaquePicture.width = width;
    plaquePicture.height = height;
    plaquePicture.getContext("2d").drawImage(canvas, 0, 0);
    plaquePicture.style.width = `${width / scale}px`;
    plaquePicture.style.height = `${height / scale}px`;
    plaquePicture.style.left = `${-PLAQUE_MARGIN}px`;
    plaquePicture.style.top = `${-PLAQUE_MARGIN}px`;
  }

  /* ---------- The screws ---------- */

  function drawScrews() {
    const radius = view.plaqueHome.width < 600 ? 5.5 : 10;
    const size = 44;

    for (const button of document.querySelectorAll("#screws button")) {
      const [head, slot] = button.children;
      for (const canvas of [head, slot]) {
        canvas.width = canvas.height = Math.round(size * scale);
      }

      const context = head.getContext("2d");
      context.setTransform(scale, 0, 0, scale, (size / 2) * scale, (size / 2) * scale);
      const shadow = context.createRadialGradient(1.5, 2.5, radius - 1, 1.5, 2.5, radius + 5);
      shadow.addColorStop(0, "rgba(0, 0, 0, 0.75)");
      shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
      context.fillStyle = shadow;
      context.fillRect(-size / 2, -size / 2, size, size);

      const brass = context.createLinearGradient(
        -radius * 0.6,
        -radius * 0.8,
        radius * 0.6,
        radius * 0.8
      );
      brass.addColorStop(0, "#e9bd66");
      brass.addColorStop(0.35, "#a98241");
      brass.addColorStop(0.7, "#83622c");
      brass.addColorStop(1, "#3a2a10");
      context.fillStyle = brass;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(205, 158, 78, 0.65)";
      context.beginPath();
      context.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
      context.fill();

      const groove = slot.getContext("2d");
      groove.setTransform(scale, 0, 0, scale, (size / 2) * scale, (size / 2) * scale);
      groove.fillStyle = "rgba(20, 12, 3, 0.88)";
      groove.fillRect(-radius * 0.95, -radius * 0.12, radius * 1.9, radius * 0.24);
      groove.fillStyle = "rgba(255, 226, 160, 0.4)";
      groove.fillRect(-radius * 0.93, radius * 0.14, radius * 1.86, Math.max(0.6, radius * 0.07));
    }
  }

  /* ---------- Putting it together ---------- */

  function measure() {
    plaque.style.transform = "";
    const origin = face.getBoundingClientRect();
    const box = plaque.getBoundingClientRect();
    const home = {
      x: box.left - origin.left,
      y: box.top - origin.top,
      width: box.width,
      height: box.height
    };
    view.plaqueHome = home;
    view.plaquePose = { x: home.x + home.width / 2, y: home.y + home.height / 2, angle: 0 };
    view.screwInset = home.width < 600 ? 25 : 44;

    // A little extra at the bottom, for when the page grows under a loose plaque
    const swingBottom = home.y + Math.hypot(home.width, home.height) + 80;
    page.width = innerWidth;
    page.height = Math.ceil(Math.max(face.offsetHeight, innerHeight, swingBottom));

    // As sharp as the screen, but phones have a limit for how large a picture can be
    const sharpest = Math.sqrt(14e6 / (page.width * page.height));
    scale = Math.min(devicePixelRatio || 1, 3, sharpest);
  }

  // A gold button on the stone. Looks the same as .gold in styles.css.
  function drawGoldPlate(context, { x, y, width, height, padding }) {
    const left = (x + padding) / scale;
    const top = (y + padding) / scale;
    const plateWidth = (width - padding * 2) / scale;
    const plateHeight = (height - padding * 2) / scale;

    // The gradient runs at 115 degrees, from corner to corner
    const angle = (115 * Math.PI) / 180;
    const directionX = Math.sin(angle);
    const directionY = -Math.cos(angle);
    const reach = (plateWidth * directionX + plateHeight * directionY) / 2;
    const centerX = left + plateWidth / 2;
    const centerY = top + plateHeight / 2;
    const gold = context.createLinearGradient(
      centerX - directionX * reach,
      centerY - directionY * reach,
      centerX + directionX * reach,
      centerY + directionY * reach
    );
    gold.addColorStop(0, "#c39639");
    gold.addColorStop(0.35, "#edd48c");
    gold.addColorStop(0.6, "#c99c3f");
    gold.addColorStop(0.8, "#f3dfa0");
    gold.addColorStop(1, "#c39639");

    context.save();
    context.shadowColor = "rgba(0, 0, 0, 0.6)";
    context.shadowBlur = 10 * scale;
    context.shadowOffsetY = 3 * scale;
    context.fillStyle = gold;
    context.fillRect(left, top, plateWidth, plateHeight);
    context.restore();
  }

  // Remembers what the stone looks like without a button on it.
  function keepCleanStone(wall, { element, x, y, width, height }, black) {
    const picture = createCanvas(width, height);
    getContext(picture).drawImage(wall, -x, -y);
    cleanStones[nameOf(black)].set(element, { picture, x, y });
  }

  async function createWall(black, pieces) {
    cleanStones[nameOf(black)] = new Map();
    const marble = await getMarble(black);
    const canvas = createCanvas(page.width * scale, page.height * scale);
    const context = getContext(canvas);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    drawMarble(context, marble);
    stoneSamples[nameOf(black)] = createSample(canvas);
    drawWallMarks(context);
    await drawPortrait(context, black);

    const onWall = pieces.filter(piece => !piece.onPlaque);
    const smallTexts = onWall.filter(piece => piece.isSmall);
    for (const piece of smallTexts) {
      if (!piece.isButton) calmStone(context, piece, black);
    }
    for (const piece of onWall) {
      if (piece.isSmall) continue;
      engraveLetters(context, piece, black);
      await pause(); // lets the page react in between
    }
    for (const piece of smallTexts) {
      if (piece.isButton) {
        keepCleanStone(canvas, piece, black);
        drawGoldPlate(context, piece);
      }
      writeSmallText(context, piece, piece.x, piece.y, black);
    }

    canvas.style.width = `${page.width}px`;
    canvas.style.height = `${page.height}px`;
    return canvas;
  }

  function showStone(black) {
    const wall = walls[nameOf(black)];
    if (wall) slab.replaceChildren(wall);
  }

  // Run this when the page has changed size or content. The stone that's in
  // use is drawn first. The other one follows, so it's ready for the switch.
  function build() {
    buildNumber++;
    const number = buildNumber;
    const black = isBlackStone();
    measure();

    async function run() {
      const pieces = measureLetters();
      const newWalls = {};
      newWalls[nameOf(black)] = await createWall(black, pieces);
      if (number !== buildNumber) return;

      walls = newWalls;
      // The first time, the carving fades in on the plain marble
      if (!isReady) walls[nameOf(black)].classList.add("fade-in");
      drawScrews();
      showStone(black);
      isReady = true;
      document.documentElement.classList.add("carved");

      drawPlaque(await getMarble(false), pieces);
      document.documentElement.classList.add("plaque-ready");
      const other = await createWall(!black, pieces);
      if (number === buildNumber) walls[nameOf(!black)] = other;
    }

    // Without the pictures the page still works, as plain text on plain stone
    building = run().catch(error => console.warn("The marble couldn't be drawn.", error));
    return building;
  }

  let building = Promise.resolve();

  async function prepareStone(black) {
    if (!walls[nameOf(black)]) await building;
  }

  // Draws everything that's on the screen right now onto another canvas.
  // hiddenElement is left out: there's only bare marble in its place.
  function paintScreen(context, black, hiddenElement) {
    const wall = walls[nameOf(black)];
    context.drawImage(wall, 0, -scrollY, page.width, page.height);
    // Past the sides the stone continues as a mirror image
    for (const side of [0, page.width * 2]) {
      context.save();
      context.translate(side, -scrollY);
      context.scale(-1, 1);
      context.drawImage(wall, 0, 0, page.width, page.height);
      context.restore();
    }

    const clean = cleanStones[nameOf(black)].get(hiddenElement);
    if (clean) {
      const { picture, x, y } = clean;
      const width = picture.width / scale;
      context.drawImage(picture, x / scale, y / scale - scrollY, width, picture.height / scale);
    }

    const { plaqueHome: home, plaquePose: pose } = view;
    context.save();
    context.translate(pose.x, pose.y - scrollY);
    context.rotate(pose.angle);
    context.drawImage(
      plaquePicture,
      -home.width / 2 - PLAQUE_MARGIN,
      -home.height / 2 - PLAQUE_MARGIN,
      home.width + PLAQUE_MARGIN * 2,
      home.height + PLAQUE_MARGIN * 2
    );
    context.restore();

    document.querySelectorAll("#screws button").forEach((button, i) => {
      const screw = view.screws[i];
      const [head, slot] = button.children;
      context.save();
      context.translate(screw.x, screw.y - scrollY);
      context.scale(screw.size, screw.size);
      context.drawImage(head, -22, -22, 44, 44);
      context.rotate(screw.angle);
      context.drawImage(slot, -22, -22, 44, 44);
      context.restore();
    });
  }

  return {
    view,
    build,
    showStone,
    prepareStone,
    paintScreen,
    stoneColorAt,
    hasStone: black => Boolean(walls[nameOf(black)]),
    get isReady() {
      return isReady;
    },
    get scale() {
      return scale;
    }
  };
})();