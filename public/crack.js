/*
  Draws the crack and moves the two halves of the slab.

  Change the values in Crack.state and call Crack.draw(). While the crack is
  closed it's one small picture on top of the stone. When it opens, the slab
  is copied into two halves that the browser can slide apart.
*/

const Crack = (() => {
  const cracks = document.getElementById("cracks");
  const halves = document.getElementById("halves");
  const [upperWall, lowerWall, upperStone, lowerStone] = halves.children;

  const state = {
    x: 0, // center, in page pixels
    y: 0,
    angle: 0,
    seed: 1, // every number gives a different crack
    roughness: 1,
    titleWidth: 0, // half the width of the title above it
    reach: 0, // how far it has run in each direction
    width: 0,
    opening: 0, // 0 closed, 1 fully open
    moveUp: 0, // how far each half travels
    moveDown: 0,
    black: false,
    showsPage: false, // true when the page itself is behind the halves
    usedButton: null // the "View project" button that's gone once it's open
  };

  /* ---------- The shape ---------- */

  // The halves reach a bit past the screen, so no gap shows when they tilt
  const SIDE_ROOM = 40;

  let shape = null;

  // s runs along the crack and n across it, both from its center.
  // This finds the part of the crack that's on the screen.
  function findLength() {
    const cos = Math.cos(state.angle);
    const sin = Math.sin(state.angle);
    const y = state.y - scrollY;
    const ends = [
      [0, 0],
      [innerWidth, 0],
      [0, halves.offsetHeight],
      [innerWidth, halves.offsetHeight]
    ].map(([cornerX, cornerY]) => (cornerX - state.x) * cos + (cornerY - y) * sin);
    return {
      start: Math.floor(Math.min(...ends)) - SIDE_ROOM,
      end: Math.ceil(Math.max(...ends)) + SIDE_ROOM
    };
  }

  // Works out everything that depends on s, once per crack.
  function createShape() {
    const { seed, roughness, titleWidth, angle, black } = state;
    const scale = Slab.scale;
    const { start, end } = findLength();
    const count = Math.ceil((end - start) * scale);
    const newArray = () => new Float32Array(count);
    const result = {
      start,
      count,
      scale,
      black,
      roughness,
      path: newArray(),
      lost: newArray(),
      crumbs: newArray(),
      flake: newArray(),
      upperWall: newArray(),
      lowerWall: newArray(),
      colors: new Float32Array(count * 3),
      lowest: 0,
      highest: 0
    };

    const brokenEdge = s =>
      roughness *
      (jagged(s / 205 + seed) * 84 +
        jagged(s / 71 + seed * 2) * 40 +
        jagged(s / 24 + seed * 3) * 15 +
        jagged(s / 8 + seed * 4) * 5 +
        jagged(s / 2.7) * 1.6);
    const center = brokenEdge(0);

    // Below a title the crack stays under the letters
    result.pathAt = s => {
      const path = brokenEdge(s) - center;
      const underTitle = 1 - smoothstep(titleWidth, titleWidth + 90, Math.abs(s));
      return mix(path, Math.abs(path) * 0.15, underTitle);
    };

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let i = 0; i < count; i++) {
      const s = start + i / scale;
      const path = result.pathAt(s);
      result.path[i] = path;
      result.lowest = Math.min(result.lowest, path);
      result.highest = Math.max(result.highest, path);
      result.lost[i] = 0.12 + Math.abs(jagged(s / 33 + seed)) * 0.9;
      result.crumbs[i] = 0.3 * (jagged(s / 13 + seed * 7) + 0.5);
      result.flake[i] =
        1.2 + 21 * (jagged(s / 27 + seed * 5) + 0.5) ** 3 + 5 * (jagged(s / 7) + 0.5) ** 2;
      result.upperWall[i] =
        0.62 + jagged(s / 58 + seed * 9) * 0.7 + jagged(s / 15 + seed * 11) * 0.3;
      result.lowerWall[i] =
        0.8 + jagged(s / 49 + seed * 13) * 0.7 + jagged(s / 12 + seed * 15) * 0.3;

      const color = Slab.stoneColorAt(
        state.x + cos * s - sin * path,
        state.y + sin * s + cos * path,
        black
      );
      result.colors.set(color, i * 3);
    }

    result.branches = createBranches(result);
    return result;
  }

  // The same crack is used until one of these changes.
  function getShape() {
    const { x, y, angle, seed, titleWidth, black } = state;
    const key = [x, y, angle, seed, titleWidth, black, Slab.scale, innerWidth].join();
    if (shape?.key !== key) {
      shape = createShape();
      shape.key = key;
    }
    return shape;
  }

  // 1 at the center, 0 at the tips.
  function taperAt(s) {
    const { reach } = state;
    return smoothstep(0, 1, (reach - Math.abs(s)) / Math.max(170, reach * 0.55));
  }

  /* ---------- Thin side cracks ---------- */

  function createBranches({ start, count, scale, pathAt }) {
    const { seed, roughness } = state;
    const end = start + count / scale;

    return Array.from({ length: 9 }, (_, n) => {
      const s = mix(start, end, randomAt(n + seed * 3, 1));
      const side = randomAt(n * 3.1 + seed, 2) > 0.5 ? 1 : -1;
      const angle = 0.35 + randomAt(n + 40 + seed, 3) * 0.75;
      const flip = randomAt(n + 70 + seed, 4) > 0.5 ? 1 : -1;
      const size = (50 + 190 * randomAt(n + 9 + seed, 5)) * roughness;
      const directionX = Math.cos(angle) * flip;
      const directionY = Math.sin(angle) * side;
      const originY = pathAt(s);

      const wobbleAt = t =>
        jagged(t / 37 + n * 5) * 22 + jagged(t / 11 + n * 8) * 8 + jagged(t / 3.5) * 1.6;
      const points = [];
      for (let t = 0; t <= 1; t += 3 / size) {
        const along = t * size;
        const wobble = (wobbleAt(along) - wobbleAt(0)) * Math.min(1, along / 26);
        points.push([
          s + directionX * along - directionY * wobble,
          originY + directionY * along + directionX * wobble
        ]);
      }
      return { s, points };
    });
  }

  function drawBranches(context, { branches, black }) {
    const thickness = Math.min(state.width, 4) * 0.42;
    for (const { s, points } of branches) {
      const grown = smoothstep(0, 260, state.reach - Math.abs(s));
      const count = Math.floor(points.length * grown);
      if (count < 2) continue;

      // A light edge below, then the dark crack, thinner towards the tip
      const strokes = [
        [black ? "rgba(255, 250, 240, 0.14)" : "rgba(255, 255, 255, 0.5)", 1.3],
        ["rgba(0, 0, 0, 0.74)", 0]
      ];
      for (const [color, offset] of strokes) {
        context.fillStyle = color;
        context.beginPath();
        for (let i = 0; i < count; i++) {
          context.lineTo(points[i][0], points[i][1] + offset);
        }
        for (let i = count - 1; i >= 0; i--) {
          const width = (1 - i / count) * thickness * 1.6 + 0.7;
          context.lineTo(points[i][0], points[i][1] + offset + width);
        }
        context.fill();
      }
    }
  }

  /* ---------- Broken stone ---------- */

  // A pattern of small faces that repeats without visible borders.
  const TEXTURE_WIDTH = 513;
  const TEXTURE_HEIGHT = 132;
  let brokenTexture = null;

  // Gives each point the number of its nearest cell, wrapping at the edges.
  function createCells(columns, rows, offset) {
    const wrap = (value, length) => ((value % length) + length) % length;
    return (x, y) => {
      const column = Math.floor(x);
      const row = Math.floor(y);
      let shortest = 9;
      let value = 0;
      for (let j = row - 1; j <= row + 1; j++) {
        for (let i = column - 1; i <= column + 1; i++) {
          const id = wrap(j, rows) * columns + wrap(i, columns) + offset;
          const dx = i + randomAt(id, 11) - x;
          const dy = j + randomAt(id, 23) - y;
          const distance = dx * dx + dy * dy;
          if (distance < shortest) {
            shortest = distance;
            value = randomAt(id, 37);
          }
        }
      }
      return value;
    };
  }

  function getBrokenTexture(scale) {
    if (brokenTexture?.scale === scale) return brokenTexture;
    const width = Math.round(TEXTURE_WIDTH * scale);
    const height = Math.round(TEXTURE_HEIGHT * scale);
    const shade = new Float32Array(width * height);
    const largeFaces = createCells(27, 12, 0);
    const smallFaces = createCells(95, 35, 5000);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const v = y / height;
        const small = smallFaces(u * 95, v * 35);
        let value = 0.58 + largeFaces(u * 27, v * 12) * 0.42 + (small - 0.5) * 0.34;
        value += (noise((x / scale) * 0.8, (y / scale) * 0.8) - 0.5) * 0.22;
        if (small > 0.955) value += 0.14; // a crystal that catches the light
        shade[y * width + x] = value;
      }
    }
    brokenTexture = { scale, width, height, shade };
    return brokenTexture;
  }

  // Writes one pixel of broken stone. column is the position along the crack.
  function writeBroken(data, i, shape, texture, column, depth, light, alpha = 1) {
    const x = (column + Math.round(shape.start * shape.scale) + texture.width * 40) % texture.width;
    const y = Math.floor(Math.abs(depth) * 1.5 * shape.scale) % texture.height;
    const shade = texture.shade[y * texture.width + x] * light;
    const { colors, black } = shape;

    for (let c = 0; c < 3; c++) {
      const stone = colors[column * 3 + c];
      const fresh = black ? stone * 1.5 + 0.105 - c * 0.007 : mix(0.8 - c * 0.02, stone, 0.45);
      data[i + c] = fresh * shade * 255;
    }
    data[i + 3] = alpha * 255;
  }

  // Calls write for every pixel between two heights in one column.
  function fillColumn(from, to, top, scale, height, write) {
    const first = Math.max(0, Math.floor((from - top) * scale));
    const last = Math.min(height - 1, Math.ceil((to - top) * scale));
    for (let row = first; row <= last; row++) write(row, top + (row + 0.5) / scale);
  }

  // How much of a pixel is covered, for smooth edges.
  const coverage = (distance, scale) => clamp(distance * scale + 0.5, 0, 1);

  // The chipped surface along the edge of a half. side is -1 for the upper
  // half and 1 for the lower one. distance is how far a pixel is from the edge.
  function writeFlake(data, i, shape, texture, column, distance, flake, side) {
    const slope = clamp(distance / flake, 0, 1);
    const light = side < 0 ? 0.66 + 0.22 * slope : 1.08 - 0.16 * slope;
    const alpha = 1 - 0.5 * smoothstep(0.86, 1, slope);
    writeBroken(
      data,
      i,
      shape,
      texture,
      column,
      distance + 60,
      light,
      alpha * coverage(flake - distance, shape.scale)
    );
  }

  /* ---------- A closed crack ---------- */

  let gapCanvas = null; // the crack under the pointer
  let gapPicture = null;

  function createGapCanvas() {
    const canvas = document.createElement("canvas");
    cracks.append(canvas);
    return canvas;
  }

  function drawGap() {
    if (state.reach < 1 || state.width < 0.1) {
      if (gapCanvas) gapCanvas.hidden = true;
      return;
    }

    const shape = getShape();
    const texture = getBrokenTexture(shape.scale);
    const { start, count, scale, roughness } = shape;
    const top = Math.floor(shape.lowest) - 90;
    const height = Math.ceil((shape.highest + 130 - top) * scale);

    gapCanvas ??= createGapCanvas();
    gapCanvas.hidden = false;
    if (gapCanvas.shape !== shape) {
      gapCanvas.shape = shape;
      gapCanvas.width = count;
      gapCanvas.height = height;
      gapCanvas.style.width = `${count / scale}px`;
      gapCanvas.style.height = `${height / scale}px`;
      gapCanvas.style.transform =
        `translate(${state.x}px, ${state.y}px) rotate(${state.angle}rad) ` +
        `translate(${start}px, ${top}px)`;
      gapPicture = new ImageData(count, height);
    }

    const { data } = gapPicture;
    data.fill(0);
    const firstColumn = clamp(Math.floor((-state.reach - start) * scale), 0, count);
    const lastColumn = clamp(Math.ceil((state.reach - start) * scale), 0, count);

    for (let column = firstColumn; column < lastColumn; column++) {
      const width = state.width * taperAt(start + column / scale);
      if (width <= 0.05) continue;

      const gap = width * (1 + shape.lost[column]);
      const upperEdge = shape.path[column];
      const lowerEdge = upperEdge + gap + Math.min(gap, 14) * shape.crumbs[column];
      const flake = shape.flake[column] * smoothstep(0.4, 5, gap) * roughness * (0.35 + gap / 60);
      const thickness = gap * 0.34 + 1.5;
      const upperWall = gap > 7 ? thickness * shape.upperWall[column] : 0;
      const lowerWall = gap > 7 ? thickness * shape.lowerWall[column] : 0;

      fillColumn(upperEdge - flake - 1, lowerEdge + flake + 1, top, scale, height, (row, n) => {
        const i = (row * count + column) * 4;
        const belowUpper = n - upperEdge;
        const aboveLower = lowerEdge - n;

        if (belowUpper < 0) {
          writeFlake(data, i, shape, texture, column, -belowUpper, flake * 0.7 + 0.01, -1);
        } else if (aboveLower < 0) {
          writeFlake(data, i, shape, texture, column, -aboveLower, flake + 0.01, 1);
        } else if (belowUpper < upperWall) {
          const light = mix(0.5, 0.1, belowUpper / upperWall);
          writeBroken(data, i, shape, texture, column, belowUpper, light);
        } else if (aboveLower < lowerWall) {
          const light = mix(1.02, 0.22, (aboveLower / lowerWall) ** 2);
          writeBroken(data, i, shape, texture, column, aboveLower, light);
        } else {
          data[i + 3] = 255 * Math.min(1, gap); // too deep to see anything
        }
      });
    }

    const context = gapCanvas.getContext("2d");
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.putImageData(gapPicture, 0, 0);
    context.globalCompositeOperation = "destination-over";
    context.setTransform(scale, 0, 0, scale, -start * scale, -top * scale);
    drawBranches(context, shape);
    context.globalCompositeOperation = "source-over";
  }

  // Lets this crack fade by itself, so a new one can start right away.
  function release() {
    if (!gapCanvas || gapCanvas.hidden) return;
    const oldCanvas = gapCanvas;
    gapCanvas = null;
    oldCanvas.classList.add("closing");
    setTimeout(() => oldCanvas.remove(), 160);
  }

  /* ---------- An open crack ---------- */

  let isSplit = false;
  let isShown = false;
  const START_WIDTH = 8; // the gap that's already there when the halves start

  function sizeCanvas(canvas, width, height, scale) {
    canvas.width = Math.max(1, Math.ceil(width * scale));
    canvas.height = Math.max(1, Math.ceil(height * scale));
    canvas.style.width = `${canvas.width / scale}px`;
    canvas.style.height = `${canvas.height / scale}px`;
  }

  const lowerEdgeAt = (shape, column) =>
    shape.path[column] + START_WIDTH * (1 + shape.lost[column] + shape.crumbs[column]);
  const edgeAt = (shape, column, side) =>
    side < 0 ? shape.path[column] : lowerEdgeAt(shape, column);

  // One half of what's on the screen, cut along the crack.
  function paintStoneHalf(canvas, shape, side) {
    const { start, count, scale, roughness } = shape;
    const y = state.y - scrollY;
    const screenHeight = halves.offsetHeight;

    // A level crack needs only its own part of the screen
    let top = 0;
    let bottom = screenHeight;
    if (state.angle === 0) {
      if (side < 0) bottom = clamp(Math.ceil(y + shape.highest) + 2, 1, screenHeight);
      else top = clamp(Math.floor(y + shape.lowest) - 2, 0, screenHeight - 1);
    }
    sizeCanvas(canvas, innerWidth + SIDE_ROOM * 2, bottom - top, scale);
    canvas.style.left = `${-SIDE_ROOM}px`;
    canvas.style.top = `${top}px`;
    canvas.style.transformOrigin = `${state.x + SIDE_ROOM}px ${y - top}px`;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.setTransform(scale, 0, 0, scale, SIDE_ROOM * scale, -top * scale);
    context.save();
    context.translate(state.x, y);
    context.rotate(state.angle);
    context.beginPath();
    for (let column = 0; column < count; column++) {
      context.lineTo(start + column / scale, edgeAt(shape, column, side));
    }
    const far = side * 6000;
    context.lineTo(start + count / scale, far);
    context.lineTo(start, far);
    context.closePath();
    context.rotate(-state.angle);
    context.translate(-state.x, -y);
    context.clip();
    Slab.paintScreen(context, shape.black, state.usedButton);

    context.translate(state.x, y);
    context.rotate(state.angle);
    drawBranches(context, shape);
    context.restore();

    // The chipped edge
    const texture = getBrokenTexture(scale);
    const flakeTop = Math.floor(shape.lowest) - 40;
    const height = Math.ceil((shape.highest + 80 - flakeTop) * scale);
    const flakes = document.createElement("canvas");
    flakes.width = count;
    flakes.height = height;
    const picture = new ImageData(count, height);

    for (let column = 0; column < count; column++) {
      const edge = edgeAt(shape, column, side);
      const flake = shape.flake[column] * roughness * (side < 0 ? 0.7 : 1);
      const from = side < 0 ? edge - flake - 1 : edge;
      const to = side < 0 ? edge : edge + flake + 1;
      fillColumn(from, to, flakeTop, scale, height, (row, n) => {
        const distance = (n - edge) * side;
        if (distance < 0) return;
        const i = (row * count + column) * 4;
        writeFlake(picture.data, i, shape, texture, column, distance, flake, side);
      });
    }
    flakes.getContext("2d").putImageData(picture, 0, 0);
    context.translate(state.x, y);
    context.rotate(state.angle);
    context.drawImage(flakes, start, flakeTop, count / scale, height / scale);
  }

  // The broken wall below or above a half, and the shadow behind it. They lie
  // behind the stone and come out as the crack opens.
  function paintWall(element, shape, side) {
    const [shadow, wall] = element.children;
    const { start, count, scale, roughness } = shape;
    const texture = getBrokenTexture(scale);
    const thickness = 46 * roughness;
    const sizes = side < 0 ? shape.upperWall : shape.lowerWall;
    const top = Math.floor(shape.lowest - (side < 0 ? 12 : thickness * 1.4));
    const bottom = Math.ceil(shape.highest + (side < 0 ? thickness * 1.3 : 40));

    sizeCanvas(wall, count / scale, bottom - top, scale);
    const height = wall.height;
    const picture = new ImageData(count, height);
    for (let column = 0; column < count; column++) {
      const edge = edgeAt(shape, column, side);
      const size = thickness * sizes[column];
      const from = side < 0 ? edge - 10 : edge - size;
      const to = side < 0 ? edge + size : edge + 10;
      fillColumn(from, to, top, scale, height, (row, n) => {
        const depth = (edge - n) * side;
        const amount = clamp(depth / size, 0, 1);
        const light = side < 0 ? mix(0.5, 0.1, amount) : mix(1.02, 0.22, amount * amount);
        const i = (row * count + column) * 4;
        writeBroken(
          picture.data,
          i,
          shape,
          texture,
          column,
          depth,
          light,
          coverage(size - depth, scale)
        );
      });
    }
    wall.width = count;
    wall.getContext("2d").putImageData(picture, 0, 0);
    wall.style.transform = `translate(${start}px, ${top}px)`;

    // The shadow is soft, so a small picture is enough
    const shadowScale = 0.25;
    const length = 170;
    const shadowTop = side < 0 ? shape.lowest : shape.lowest - thickness - length;
    const shadowHeight = shape.highest - shape.lowest + thickness * 1.4 + length + 30;
    sizeCanvas(shadow, count / scale, shadowHeight, shadowScale);
    const soft = new ImageData(shadow.width, shadow.height);
    const strength = side < 0 ? 0.93 : 0.75;
    const distance = side < 0 ? 40 : 30;
    for (let x = 0; x < shadow.width; x++) {
      const column = Math.min(count - 1, Math.floor((x / shadowScale) * scale));
      const edge = edgeAt(shape, column, side);
      const size = thickness * sizes[column];
      for (let y = 0; y < shadow.height; y++) {
        const depth = (edge - shadowTop - y / shadowScale) * side - size;
        if (depth < -size) continue;
        const alpha = strength * Math.exp(-Math.max(0, depth) / distance);
        soft.data[(y * shadow.width + x) * 4 + 3] = alpha * 255;
      }
    }
    shadow.getContext("2d").putImageData(soft, 0, 0);
    shadow.style.transform = `translate(${start}px, ${shadowTop}px)`;

    element.style.left = `${state.x}px`;
    element.style.top = `${state.y - scrollY}px`;
  }

  // Prepares the two halves. They stay hidden until the crack opens.
  function split() {
    if (!Slab.isReady) return;
    const shape = getShape();
    paintStoneHalf(upperStone, shape, -1);
    paintStoneHalf(lowerStone, shape, 1);
    paintWall(upperWall, shape, -1);
    paintWall(lowerWall, shape, 1);
    isSplit = true;
  }

  // How far the broken edges reach into the opening.
  function getEdges() {
    if (!isSplit) return { top: 0, bottom: 0 };
    const wall = 30 * shape.roughness;
    return { top: shape.highest + wall, bottom: wall - shape.lowest };
  }

  function showHalves(isVisible) {
    if (isShown === isVisible) return;
    isShown = isVisible;
    halves.classList.toggle("shown", isVisible);
    document.body.classList.toggle("broken", isVisible && !state.showsPage);
    if (gapCanvas) gapCanvas.hidden = true;
  }

  function moveHalves() {
    const { opening, moveUp, moveDown, angle, roughness, seed } = state;
    const screenReach = Math.max(innerWidth, halves.offsetHeight);
    const thickness = 46 * roughness;
    const gap = START_WIDTH + (moveUp + moveDown) * opening;
    const hiddenWall = thickness * (1 - Math.min(1, (gap * 0.34 + 1.5) / thickness));

    // The halves rock slightly on the way
    const rock = opening * (1 - opening) * 1.7 * (randomAt(seed + 5) > 0.5 ? 1 : -1);
    const parts = [
      { stone: upperStone, wall: upperWall, side: -1, travel: moveUp, mostRock: 0.075 },
      { stone: lowerStone, wall: lowerWall, side: 1, travel: moveDown, mostRock: 0.06 }
    ];
    for (const { stone, wall, side, travel, mostRock } of parts) {
      const distance = travel * opening * side;
      const turn = rock * side * Math.min(mostRock, (0.5 * travel) / screenReach);
      const x = -Math.sin(angle) * distance;
      const y = Math.cos(angle) * distance;
      stone.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad)`;
      wall.style.transform =
        `translate(${x}px, ${y}px) rotate(${angle + turn}rad) ` +
        `translateY(${hiddenWall * side}px)`;
    }

    // It's dark in there until the gap is wide enough
    if (!state.showsPage) {
      document.getElementById("inside").style.opacity = smoothstep(16, 130, gap);
    }
  }

  /* ---------- Drawing ---------- */

  function draw() {
    if (!Slab.isReady) return;
    if (state.opening > 0) {
      if (!isSplit) split();
      moveHalves();
      showHalves(true);
    } else {
      showHalves(false);
      drawGap();
    }
  }

  // Forgets the halves and frees their memory.
  function clear() {
    showHalves(false);
    isSplit = false;
    for (const canvas of halves.querySelectorAll("canvas")) canvas.width = canvas.height = 1;
  }

  // Does the slow preparation ahead of time.
  function prepare() {
    getBrokenTexture(Slab.scale);
  }

  return { state, draw, split, getEdges, clear, release, prepare };
})();