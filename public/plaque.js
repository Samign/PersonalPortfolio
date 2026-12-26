/*
  The plaque with About and Contact hangs on four screws. With two or more it
  hangs still, with one it swings, and with none it falls and can be thrown
  around. It never leaves the page.

  Units are pixels and seconds. y points down and angles are in radians.
*/

{
  const board = document.getElementById("plate");
  const face = document.getElementById("face");
  const screwButtons = document.getElementById("screws");
  const hangButton = document.getElementById("rehang");
  const extraWall = document.getElementById("room");

  const { gravity, bounce, screwRise } = SETTINGS;
  const FRICTION = 0.45;
  const SCREW_TIME = 0.42;
  const SCREW_TURNS = 15; // radians
  const WALL_GAP = 3;
  const FLOOR_GAP = 12;

  const size = { width: 1, height: 1 };
  const page = { width: 1, height: 1 };
  const home = { x: 0, y: 0 };
  const body = { x: 0, y: 0, angle: 0, speedX: 0, speedY: 0, spin: 0 };

  let holes = []; // from the center of the plaque
  let screwInset = 44;
  let screwRadius = 10;
  let grabbed = null; // { offset, x, y } while someone holds the plaque
  let liftingScrews = 0; // screws that are carrying the plaque back up
  let hasExtraWall = false;

  /* ---------- Helpers ---------- */

  const easeInOut = t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const mix = (from, to, amount) => from + (to - from) * amount;

  function rotate(point, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
  }

  // How hard a push at a point makes something turn.
  const torque = (arm, force) => arm.x * force.y - arm.y * force.x;

  // How hard it is to turn the plaque around its center.
  const rotationalInertia = () => (size.width ** 2 + size.height ** 2) / 12;

  function resetBody() {
    Object.assign(body, { x: home.x, y: home.y, angle: 0, speedX: 0, speedY: 0, spin: 0 });
  }

  function scrollToY(y) {
    const behavior = prefersReducedMotion ? "instant" : "smooth";
    setTimeout(() => scrollTo({ top: y, behavior }), 60);
  }

  /* ---------- Screws ---------- */

  // state: "in", "turningOut", "loose" or "returning"
  const screws = ["top left", "top right", "bottom left", "bottom right"].map((name, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(document.createElement("canvas"), document.createElement("canvas"));

    const screw = {
      index,
      name,
      button,
      state: "in",
      x: 0,
      y: 0,
      speedX: 0,
      speedY: 0,
      angle: 0.4 + index * 1.3,
      spin: 0,
      size: 1,
      time: 0,
      hoverAngle: 0,
      targetHoverAngle: 0,
      isLifting: false
    };

    button.addEventListener("click", () => {
      if (screw.state === "in") unscrew(screw);
      else if (screw.state === "loose") screwBackIn(screw);
    });
    button.addEventListener("pointerenter", () => {
      screw.targetHoverAngle = screw.state === "in" ? -0.35 : 0;
      startAnimation();
    });
    button.addEventListener("pointerleave", () => {
      screw.targetHoverAngle = 0;
      startAnimation();
    });

    if (SETTINGS.screws) screwButtons.append(button);
    return screw;
  });

  const holdingScrews = () =>
    screws.filter(screw => screw.state === "in" || screw.state === "turningOut");

  function currentHole(index) {
    const offset = rotate(holes[index], body.angle);
    return { x: body.x + offset.x, y: body.y + offset.y };
  }

  function homeHole(index) {
    return { x: home.x + holes[index].x, y: home.y + holes[index].y };
  }

  function unscrew(screw) {
    screw.state = "turningOut";
    screw.time = 0;
    screw.startAngle = screw.angle;
    updateButtons();
    startAnimation();
  }

  function screwBackIn(screw) {
    // With fewer than two screws the plaque has to be lifted back first
    if (holdingScrews().length < 2) {
      liftingScrews++;
      screw.isLifting = true;
      grabbed = null;
      Object.assign(body, { speedX: 0, speedY: 0, spin: 0 });
      scrollToY(home.y - innerHeight / 2);
    }

    screw.state = "returning";
    screw.time = 0;
    screw.start = { x: screw.x, y: screw.y, angle: screw.angle };
    screw.bodyStart = { x: body.x, y: body.y, angle: body.angle };
    updateButtons();
    startAnimation();
  }

  function hangPlaque() {
    const looseScrews = screws.filter(screw => screw.state === "loose");
    looseScrews.forEach((screw, i) => {
      setTimeout(() => {
        if (screw.state === "loose") screwBackIn(screw);
      }, i * 110);
    });
  }

  function updateButtons() {
    const holding = holdingScrews().length;
    for (const screw of screws) {
      const isIn = screw.state === "in";
      screw.button.title = isIn ? "Unscrew" : "Screw back in";
      screw.button.setAttribute(
        "aria-label",
        isIn ? `Unscrew the ${screw.name} screw` : `Put back the ${screw.name} screw`
      );
    }
    board.classList.toggle("loose", holding < 2 && !liftingScrews);
    hangButton.hidden = holding > 1 || screws.some(screw => screw.state === "returning");
  }

  // The page gets longer while the plaque is loose, so it has room to swing.
  function updateExtraWall() {
    const isNeeded = holdingScrews().length < 2 && !liftingScrews;
    if (isNeeded === hasExtraWall) return;
    hasExtraWall = isNeeded;

    const topHole = home.y - size.height / 2 + screwInset;
    const longestSwing = Math.hypot(size.width - screwInset, size.height - screwInset);
    const missing = Math.ceil(topHole + longestSwing + 60 - face.offsetHeight);
    const extra = isNeeded ? Math.max(0, missing) : 0;

    extraWall.style.height = `${extra}px`;
    page.height = face.offsetHeight + extra;
  }

  /* ---------- Moving the screws ---------- */

  function moveFixedScrew(screw, seconds) {
    const hole = homeHole(screw.index);
    screw.x = hole.x;
    screw.y = hole.y;
    screw.hoverAngle = mix(screw.hoverAngle, screw.targetHoverAngle, Math.min(1, seconds * 14));
  }

  function moveScrewOut(screw, seconds) {
    screw.time += seconds / 0.5;
    const progress = Math.min(1, screw.time);
    const hole = currentHole(screw.index);
    screw.x = hole.x;
    screw.y = hole.y;
    screw.angle = screw.startAngle - easeInOut(progress) * SCREW_TURNS;
    screw.size = 1 + screwRise * progress;
    screw.hoverAngle = 0;
    if (progress < 1) return;

    // It's out: let it drop
    screw.state = "loose";
    screw.speedX = (Math.random() - 0.5) * 420;
    screw.speedY = -260 - Math.random() * 160;
    screw.spin = screw.speedX / 30;
    updateButtons();
    updateExtraWall();
    followPlaque();
  }

  function followPlaque() {
    const holding = holdingScrews().length;
    if (holding === 1) scrollToY(home.y - size.height / 2 - 40);
    if (holding === 0) {
      setTimeout(() => {
        if (!holdingScrews().length) scrollToY(page.height - innerHeight);
      }, 260);
    }
  }

  function moveScrewBack(screw, seconds) {
    screw.time += seconds;

    // First it flies back to its hole
    const flight = easeInOut(Math.min(1, screw.time / SCREW_TIME));
    const hole = homeHole(screw.index);
    screw.x = mix(screw.start.x, hole.x, flight);
    screw.y = mix(screw.start.y, hole.y, flight);
    screw.size = 1 + screwRise * flight;

    if (screw.isLifting) {
      const { x, y, angle } = screw.bodyStart;
      const shortestAngle = Math.atan2(Math.sin(angle), Math.cos(angle));
      body.x = mix(x, home.x, flight);
      body.y = mix(y, home.y, flight);
      body.angle = shortestAngle * (1 - flight);
    }

    // Then it's screwed in
    if (screw.time <= SCREW_TIME) return;
    const turning = Math.min(1, (screw.time - SCREW_TIME) / SCREW_TIME);
    screw.angle = screw.start.angle + easeInOut(turning) * SCREW_TURNS;
    screw.size = 1 + screwRise * (1 - turning);
    if (turning < 1) return;

    screw.state = "in";
    if (screw.isLifting) {
      screw.isLifting = false;
      liftingScrews--;
    }
    updateButtons();
    updateExtraWall();
  }

  function moveLooseScrew(screw, seconds) {
    const floor = page.height - FLOOR_GAP - screwRadius;
    const left = screwRadius + WALL_GAP;
    const right = page.width - screwRadius - WALL_GAP;

    screw.speedY += gravity * seconds;
    screw.x += screw.speedX * seconds;
    screw.y += screw.speedY * seconds;
    screw.size = mix(screw.size, 1, Math.min(1, seconds * 7));

    if (screw.y > floor) {
      screw.y = floor;
      screw.speedY = screw.speedY > 130 ? -screw.speedY * 0.38 : 0;
      screw.speedX *= Math.exp(-2.4 * seconds);
      screw.spin = screw.speedX / screwRadius; // rolls along the floor
    }
    if (screw.x < left) {
      screw.x = left;
      screw.speedX = Math.abs(screw.speedX) * 0.5;
    }
    if (screw.x > right) {
      screw.x = right;
      screw.speedX = -Math.abs(screw.speedX) * 0.5;
    }
    screw.angle += screw.spin * seconds;
  }

  const moveScrew = {
    in: moveFixedScrew,
    turningOut: moveScrewOut,
    returning: moveScrewBack,
    loose: moveLooseScrew
  };

  /* ---------- Moving the plaque ---------- */

  function getCorners() {
    const x = size.width / 2;
    const y = size.height / 2;
    return [
      { x: -x, y: -y },
      { x, y: -y },
      { x: -x, y },
      { x, y }
    ].map(corner => rotate(corner, body.angle));
  }

  // x and y say which way each wall pushes. depth is how far a point is inside it.
  function getWalls() {
    return [
      { x: 1, y: 0, depth: point => WALL_GAP - point.x },
      { x: -1, y: 0, depth: point => point.x - (page.width - WALL_GAP) },
      { x: 0, y: 1, depth: point => WALL_GAP - point.y },
      { x: 0, y: -1, depth: point => point.y - (page.height - FLOOR_GAP) }
    ];
  }

  let lastImpact = 0;

  function hitWall(speed, x, y) {
    const now = performance.now();
    if (speed < 420 || now - lastImpact < 180) return;
    lastImpact = now;
    throwChips({
      x,
      y: y - scrollY,
      halfWidth: Math.min(140, speed / 8),
      amount: Math.min(40, Math.floor(speed / 28))
    });
  }

  // The hand works like a stiff spring between the grabbed point and the pointer.
  function getPull(arm, speedX, speedY) {
    const targetX = clamp(grabbed.x, 0, page.width);
    const targetY = clamp(grabbed.y + scrollY, 0, page.height);
    return {
      x: (targetX - body.x - arm.x) * 170 - speedX * 17,
      y: (targetY - body.y - arm.y) * 170 - speedY * 17
    };
  }

  // One screw left: the plaque turns around that screw.
  function swing(screw, seconds) {
    const pivot = homeHole(screw.index);
    const hole = holes[screw.index];
    const pivotToCenter = () => rotate({ x: -hole.x, y: -hole.y }, body.angle);

    const center = pivotToCenter();
    const inertia = rotationalInertia() + center.x ** 2 + center.y ** 2;
    let turningForce = center.x * gravity;

    if (grabbed) {
      const arm = rotate(grabbed.offset, body.angle);
      const fromPivot = { x: center.x + arm.x, y: center.y + arm.y };
      const pull = getPull(arm, -body.spin * fromPivot.y, body.spin * fromPivot.x);
      turningForce += torque(fromPivot, pull);
    }

    body.spin += (turningForce / inertia) * seconds;
    body.spin *= Math.exp(-0.75 * seconds);
    body.angle += body.spin * seconds;

    for (let pass = 0; pass < 3; pass++) {
      for (const wall of getWalls()) {
        for (const corner of getCorners()) {
          keepSwingInside(wall, corner, pivot, pivotToCenter());
        }
      }
    }

    const newCenter = pivotToCenter();
    body.x = pivot.x + newCenter.x;
    body.y = pivot.y + newCenter.y;
    body.speedX = -body.spin * newCenter.y;
    body.speedY = body.spin * newCenter.x;
  }

  function keepSwingInside(wall, corner, pivot, center) {
    const arm = { x: center.x + corner.x, y: center.y + corner.y };
    const point = { x: pivot.x + arm.x, y: pivot.y + arm.y };
    const depth = wall.depth(point);
    const lever = torque(arm, wall);
    if (depth <= 0 || Math.abs(lever) < 20) return;

    const speed = body.spin * lever;
    if (speed < 0) {
      hitWall(-speed, point.x, point.y);
      body.spin *= speed > -70 ? 0 : -bounce * 1.9;
    }
    body.angle += clamp(Math.max(0, depth - 0.3) / lever, -0.02, 0.02);
  }

  // No screws left: the plaque is a loose slab.
  function fall(seconds) {
    body.speedY += gravity * seconds;

    if (grabbed) {
      const arm = rotate(grabbed.offset, body.angle);
      const pull = getPull(arm, body.speedX - body.spin * arm.y, body.speedY + body.spin * arm.x);
      body.speedX += pull.x * seconds;
      body.speedY += pull.y * seconds;
      body.spin += (torque(arm, pull) / rotationalInertia()) * seconds;
    }

    body.speedX *= Math.exp(-0.15 * seconds);
    body.spin = clamp(body.spin * Math.exp(-0.5 * seconds), -14, 14);
    body.x += body.speedX * seconds;
    body.y += body.speedY * seconds;
    body.angle += body.spin * seconds;

    let isTouching = false;
    for (let pass = 0; pass < 4; pass++) {
      for (const wall of getWalls()) {
        for (const corner of getCorners()) {
          if (collide(wall, corner, pass === 0)) isTouching = true;
        }
      }
    }

    // Slow down faster when it's almost still, so it comes to rest
    const isSlow = Math.hypot(body.speedX, body.speedY) < 45 && Math.abs(body.spin) < 0.06;
    if (isTouching && isSlow && !grabbed) {
      body.speedX *= 0.9;
      body.speedY *= 0.9;
      body.spin *= 0.9;
    }
  }

  function pushBody(arm, direction, strength) {
    body.speedX += direction.x * strength;
    body.speedY += direction.y * strength;
    body.spin += (torque(arm, direction) * strength) / rotationalInertia();
  }

  function speedAlong(arm, direction) {
    const speedX = body.speedX - body.spin * arm.y;
    const speedY = body.speedY + body.spin * arm.x;
    return speedX * direction.x + speedY * direction.y;
  }

  function collide(wall, corner, isFirstPass) {
    const depth = wall.depth({ x: body.x + corner.x, y: body.y + corner.y });
    if (depth <= 0) return false;

    const speed = speedAlong(corner, wall);
    const correction = Math.max(0, depth - 0.4) * 0.4;
    body.x += wall.x * correction;
    body.y += wall.y * correction;
    if (speed >= 0) return true; // already moving away

    if (isFirstPass) hitWall(-speed, body.x + corner.x, body.y + corner.y);

    const inertia = rotationalInertia();
    const bounciness = speed > -90 ? 0 : bounce;
    const push = (-(1 + bounciness) * speed) / (1 + torque(corner, wall) ** 2 / inertia);
    pushBody(corner, wall, push);

    const alongWall = { x: -wall.y, y: wall.x };
    const stop = -speedAlong(corner, alongWall) / (1 + torque(corner, alongWall) ** 2 / inertia);
    pushBody(corner, alongWall, clamp(stop, -FRICTION * push, FRICTION * push));
    return true;
  }

  function movePlaque(seconds) {
    if (liftingScrews) return;
    const holding = holdingScrews();
    if (holding.length > 1) {
      resetBody();
      return;
    }

    // Small steps keep the physics stable
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      if (holding.length) swing(holding[0], seconds / steps);
      else fall(seconds / steps);
    }
  }

  /* ---------- Animation ---------- */

  let animationFrame = 0;
  let lastTime = 0;
  let stillFrames = 0;
  let lastPositions = [];

  function moveEverything(seconds) {
    movePlaque(seconds);
    for (const screw of screws) moveScrew[screw.state](screw, seconds);
  }

  function drawEverything() {
    for (const screw of screws) {
      const [head, slot] = screw.button.children;
      const angle = screw.angle + screw.hoverAngle;
      screw.button.style.transform = `translate(${screw.x}px, ${screw.y}px)`;
      head.style.transform = `scale(${screw.size})`;
      slot.style.transform = `rotate(${angle}rad) scale(${screw.size})`;
    }

    Slab.view.plaquePose = { x: body.x, y: body.y, angle: body.angle };
    Slab.view.screws = screws.map(screw => ({
      x: screw.x,
      y: screw.y,
      angle: screw.angle + screw.hoverAngle,
      size: screw.size
    }));

    // The real text and links follow along, so they can still be clicked
    const moveX = body.x - home.x;
    const moveY = body.y - home.y;
    const isHome = !moveX && !moveY && !body.angle;
    board.style.transform = isHome
      ? ""
      : `translate(${moveX}px, ${moveY}px) rotate(${body.angle}rad)`;
  }

  function scrollWhileDragging() {
    const margin = 70;
    let distance = 0;
    if (grabbed.y < margin) distance = grabbed.y - margin;
    if (grabbed.y > innerHeight - margin) distance = grabbed.y - innerHeight + margin;
    if (distance) scrollBy({ top: distance * 0.22, behavior: "instant" });
  }

  function isStandingStill() {
    const positions = [body.x, body.y, body.angle * 400];
    for (const screw of screws) positions.push(screw.x, screw.y, screw.hoverAngle * 20);

    const hasMoved = positions.some((value, i) => !(Math.abs(value - lastPositions[i]) < 0.12));
    lastPositions = positions;

    const screwsAreBusy = screws.some(
      screw => screw.state === "turningOut" || screw.state === "returning"
    );
    return !hasMoved && !screwsAreBusy && !grabbed;
  }

  function animate(now) {
    const seconds = clamp((now - lastTime) / 1000, 0.001, 0.034);
    lastTime = now;
    animationFrame = 0;

    if (grabbed) scrollWhileDragging();
    moveEverything(seconds);
    drawEverything();

    stillFrames = isStandingStill() ? stillFrames + 1 : 0;
    if (stillFrames < 20) {
      animationFrame = requestAnimationFrame(animate);
    } else {
      Object.assign(body, { speedX: 0, speedY: 0, spin: 0 });
    }
  }

  function startAnimation() {
    stillFrames = 0;
    if (!holes.length || animationFrame) return;

    // With reduced motion, skip straight to the result
    if (prefersReducedMotion && !grabbed) {
      for (let i = 0; i < 900; i++) moveEverything(0.016);
      drawEverything();
      return;
    }
    lastTime = performance.now();
    animationFrame = requestAnimationFrame(animate);
  }

  /* ---------- Dragging ---------- */

  let pointer = null;
  let wasDragged = false;

  board.addEventListener("pointerdown", event => {
    if (!board.classList.contains("loose") || event.button !== 0) return;
    const fromCenter = {
      x: event.clientX - body.x,
      y: event.clientY + scrollY - body.y
    };
    pointer = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offset: rotate(fromCenter, -body.angle)
    };
    wasDragged = false;
  });

  board.addEventListener("pointermove", event => {
    if (!pointer || event.pointerId !== pointer.id) return;

    if (!grabbed) {
      // Small movements still count as a click, so the links keep working
      const distance = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
      if (distance < 5) return;
      grabbed = { offset: pointer.offset };
      wasDragged = true;
      board.setPointerCapture(event.pointerId);
      board.classList.add("held");
    }
    grabbed.x = event.clientX;
    grabbed.y = event.clientY;
    startAnimation();
  });

  function letGo() {
    pointer = null;
    if (!grabbed) return;
    grabbed = null;
    board.classList.remove("held");
    startAnimation();
  }

  board.addEventListener("pointerup", letGo);
  board.addEventListener("pointercancel", letGo);
  board.addEventListener("lostpointercapture", letGo);
  board.addEventListener("dragstart", event => event.preventDefault());

  // Letting go after a throw shouldn't open the link under the pointer.
  board.addEventListener(
    "click",
    event => {
      if (!wasDragged) return;
      wasDragged = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );

  hangButton.addEventListener("click", hangPlaque);

  /* ---------- Start ---------- */

  function reset() {
    const measured = Slab.view.plaqueHome;
    if (!measured) return;

    size.width = measured.width;
    size.height = measured.height;
    home.x = measured.x + measured.width / 2;
    home.y = measured.y + measured.height / 2;
    page.width = face.offsetWidth;
    page.height = face.offsetHeight;

    const isNarrow = size.width < 600;
    screwInset = Slab.view.screwInset;
    screwRadius = isNarrow ? 5.5 : 10;

    const holeX = size.width / 2 - screwInset;
    const holeY = size.height / 2 - screwInset;
    holes = [
      { x: -holeX, y: -holeY },
      { x: holeX, y: -holeY },
      { x: -holeX, y: holeY },
      { x: holeX, y: holeY }
    ];

    grabbed = null;
    liftingScrews = 0;
    hasExtraWall = false;
    extraWall.style.height = "0";
    resetBody();
    for (const screw of screws) {
      Object.assign(screw, homeHole(screw.index), { state: "in", size: 1, isLifting: false });
    }

    updateButtons();
    drawEverything();
  }

  addEventListener("slabbuilt", reset);
  reset(); // in case the slab was ready before this file loaded
}