/*
  The chips and dust that fly off when the stone breaks.
  throwChips() is used by main.js and plaque.js.
*/

const throwChips = (() => {
  const canvas = document.getElementById("chips");
  const context = canvas.getContext("2d");
  const GRAVITY = 1500;

  let pieces = [];
  let canvasWidth = 0;
  let lastTime = 0;
  let running = false;

  const randomBetween = (min, max) => min + Math.random() * (max - min);

  function randomGrey(min, max) {
    const value = Math.floor(randomBetween(min, max));
    return `rgb(${value}, ${value - 2}, ${value - 6})`;
  }

  /* ---------- Making pieces ---------- */

  function createDust(x, y, black) {
    return {
      isDust: true,
      x,
      y,
      radius: randomBetween(16, 42),
      speedX: randomBetween(-45, 45),
      speedY: randomBetween(-42, 28),
      life: randomBetween(0.7, 1.6),
      color: black ? "150, 142, 130" : "214, 208, 198"
    };
  }

  function createChip(x, y, black) {
    const radius = 1.6 + 11 * Math.random() ** 3.2; // mostly small, a few large
    const cornerCount = Math.floor(randomBetween(5, 8));
    const corners = Array.from({ length: cornerCount }, (_, i) => {
      const angle = (i / cornerCount) * Math.PI * 2;
      const distance = radius * randomBetween(0.55, 1.15);
      return [Math.cos(angle) * distance * 1.25, Math.sin(angle) * distance];
    });

    return {
      isDust: false,
      x,
      y,
      radius,
      corners,
      speedX: randomBetween(-170, 170),
      speedY: randomBetween(-270, 30),
      angle: randomBetween(0, 6),
      spin: randomBetween(-6.5, 6.5),
      life: 2.4,
      topColor: black ? randomGrey(26, 66) : randomGrey(214, 246),
      sideColor: black ? randomGrey(74, 112) : randomGrey(186, 212),
      bottomColor: black ? randomGrey(8, 18) : randomGrey(132, 160)
    };
  }

  /* ---------- Moving and drawing ---------- */

  function moveDust(dust, seconds) {
    dust.x += dust.speedX * seconds;
    dust.y += dust.speedY * seconds;
    dust.speedX *= 0.97;
    dust.speedY *= 0.97;
    dust.radius += 26 * seconds;
  }

  function moveChip(chip, seconds) {
    chip.speedY += GRAVITY * seconds;
    chip.x += chip.speedX * seconds;
    chip.y += chip.speedY * seconds;
    chip.angle += chip.spin * seconds;
  }

  function drawDust({ x, y, radius, life, color }) {
    const opacity = 0.16 * Math.min(1, life);
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${color}, ${opacity})`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawShape(corners, color, offsetY = 0) {
    context.fillStyle = color;
    context.beginPath();
    for (const [x, y] of corners) context.lineTo(x, y + offsetY);
    context.closePath();
    context.fill();
  }

  function drawChip(chip) {
    context.save();
    context.translate(chip.x, chip.y);
    context.rotate(chip.angle);
    context.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(chip.angle * 1.7))); // looks like tumbling
    drawShape(chip.corners, chip.bottomColor, chip.radius * 0.35);
    drawShape(chip.corners, chip.topColor);
    drawShape(chip.corners.slice(0, 4), chip.sideColor);
    context.restore();
  }

  function animate(now) {
    const seconds = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    context.clearRect(0, 0, innerWidth, canvas.clientHeight);

    for (const piece of pieces) {
      piece.life -= seconds;
      if (piece.isDust) {
        moveDust(piece, seconds);
        drawDust(piece);
      } else {
        moveChip(piece, seconds);
        drawChip(piece);
      }
    }
    pieces = pieces.filter(piece => piece.life > 0 && piece.y < canvas.clientHeight + 40);

    if (pieces.length) {
      requestAnimationFrame(animate);
    } else {
      running = false;
      context.clearRect(0, 0, innerWidth, canvas.clientHeight);
    }
  }

  function fitCanvas() {
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    if (canvasWidth !== innerWidth) {
      canvasWidth = innerWidth;
      canvas.width = innerWidth * scale;
      canvas.height = canvas.clientHeight * scale;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }

  // Start over when the window is resized or the phone is turned.
  addEventListener("resize", () => {
    if (innerWidth === canvasWidth) return;
    pieces = [];
    canvasWidth = 0;
    canvas.width = 1;
  });

  // Throws pieces along a line. x and y are its middle, in screen pixels.
  return function throwChips({ x, y, amount, halfWidth, angle = 0, black = isBlackStone() }) {
    if (prefersReducedMotion) return;
    fitCanvas();

    for (let i = 0; i < amount; i++) {
      const along = randomBetween(-halfWidth, halfWidth);
      const pieceX = x + Math.cos(angle) * along;
      const pieceY = y + Math.sin(angle) * along + randomBetween(-23, 23);

      const isVisible =
        pieceX > -20 && pieceX < innerWidth + 20 && pieceY > -20 && pieceY < innerHeight + 20;
      if (!isVisible) continue;

      const create = i % 4 === 0 ? createDust : createChip;
      pieces.push(create(pieceX, pieceY, black));
    }

    if (!running) {
      running = true;
      lastTime = performance.now();
      requestAnimationFrame(animate);
    }
  };
})();