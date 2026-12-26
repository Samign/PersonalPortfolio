/*
  Fills the page with the content from projects.js, opens and closes the
  projects, and switches between black and white marble.
*/

{
  const crack = Crack.state;

  const face = document.getElementById("face");
  const inside = document.getElementById("inside");
  const slab = document.getElementById("slab");
  const halves = document.getElementById("halves");
  const glow = document.getElementById("glow");
  const closeArea = document.getElementById("lid");
  const stoneSwitch = document.getElementById("stone");

  // Where a title breaks: 0 is the top of the line, 1 is the bottom.
  const BREAK_POSITION = 0.92;

  /* ---------- Small helpers ---------- */

  const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

  function createElement(tag, properties = {}, ...children) {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
  }

  function createButton(text, className, onClick) {
    const button = createElement("button", { type: "button", textContent: text, className });
    button.addEventListener("click", onClick);
    return button;
  }

  function createLink(text, href, className = "") {
    return createElement("a", {
      textContent: text,
      href,
      className,
      target: "_blank",
      rel: "noopener"
    });
  }

  // marble.js carves every element that has a data-cut attribute.
  function carve(element, size) {
    element.dataset.cut = size;
    return element;
  }

  /* ---------- Page content ---------- */

  function createTitle(project) {
    const button = createElement("button", {
      type: "button",
      className: "title",
      textContent: project.title
    });
    button.dataset.project = project.id;
    return createElement("li", {}, carve(button, "deep"));
  }

  // A short line carved between two projects.
  function createDivider() {
    const line = carve(createElement("div", { className: "divider" }), "deep");
    const item = createElement("li", {}, line);
    item.setAttribute("aria-hidden", "true");
    return item;
  }

  function createFact([label, value]) {
    return createElement(
      "div",
      {},
      carve(createElement("dt", { textContent: label }), "small"),
      carve(createElement("dd", { textContent: value }), "small")
    );
  }

  function fillPage() {
    document.title = SITE.name;
    document.getElementById("name").textContent = SITE.name;
    document.getElementById("intro").textContent = SITE.intro;

    const titles = document.getElementById("titles");
    titles.style.setProperty("--count", PROJECTS.length);
    PROJECTS.forEach((project, index) => {
      if (index > 0) titles.append(createDivider());
      titles.append(createTitle(project));
    });

    const paragraphs = SITE.about.map(text =>
      carve(createElement("p", { textContent: text }), "small")
    );
    document.getElementById("about-text").append(...paragraphs);
    document.getElementById("facts").append(...SITE.facts.map(createFact));

    const links = SITE.links.map(([name, url]) => carve(createLink(name, url), "small"));
    document.getElementById("links").append(...links);

    const mail = document.getElementById("mail");
    mail.textContent = SITE.email;
    mail.href = `mailto:${SITE.email}`;
    mail.hidden = !SITE.email;
    document.getElementById("copy").hidden = !SITE.email;
  }

  async function copyEmail() {
    const message = document.getElementById("copied");
    try {
      await navigator.clipboard.writeText(SITE.email);
      message.textContent = "Email copied";
    } catch {
      getSelection().selectAllChildren(document.getElementById("mail"));
      message.textContent = "Address selected, now press copy";
    }
    await wait(2400);
    message.textContent = "";
  }

  fillPage();
  document.getElementById("copy").addEventListener("click", copyEmail);

  const titleButtons = [...document.querySelectorAll(".title")];
  const getTitle = id => titleButtons.find(button => button.dataset.project === id);

  /* ---------- Animation ---------- */

  const easeInOut = t => (t < 0.4 ? 2.5 * t * t : 1 - 0.6 * ((1 - t) / 0.6) ** 3);
  const easeIn = t => t * t;
  const linear = t => t;

  // Calls update with a value from 0 to 1, once per frame.
  function animate(duration, update, easing = linear) {
    if (prefersReducedMotion) {
      update(1);
      Crack.draw();
      return Promise.resolve();
    }

    return new Promise(resolve => {
      const startTime = performance.now();
      const totalTime = duration * SETTINGS.speed;

      function frame(now) {
        const progress = clamp((now - startTime) / totalTime, 0, 1);
        update(easing(progress));
        Crack.draw();
        if (progress < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  async function shake(strength, duration) {
    if (prefersReducedMotion) return;
    const start = performance.now();
    while (performance.now() - start < duration) {
      const amount = strength * (1 - (performance.now() - start) / duration);
      const x = (Math.random() - 0.5) * amount;
      const y = (Math.random() - 0.5) * amount * 1.6;
      slab.style.transform = halves.style.transform = `translate(${x}px, ${y}px)`;
      await new Promise(requestAnimationFrame);
    }
    slab.style.transform = halves.style.transform = "";
  }

  /* ---------- The crack ---------- */

  let openProject = null; // the project that is open right now
  let requestedProject = null; // the project that should be open
  let hoveredProject = null;
  let crackedProject = null; // the title the crack is placed under
  let isMoving = false;
  let isHoverAnimating = false;

  // Every project always breaks in the same way.
  function seedFrom(id) {
    let hash = 11;
    for (const character of id) {
      hash = (Math.imul(hash, 31) + character.charCodeAt(0)) | 0;
    }
    return 5 + ((hash >>> 0) % 900);
  }

  function placeCrack(id) {
    const title = getTitle(id).getBoundingClientRect();
    const y = title.top + title.height * BREAK_POSITION;

    // How much stone stays visible. minStone is the same as --min-stone in styles.css.
    const minStone = clamp(innerHeight * 0.08, 44, 76);
    const spaceForTitle = Math.min(title.height * BREAK_POSITION + 10, innerHeight * 0.17);
    const stoneAbove = Math.max(minStone, spaceForTitle);
    inside.style.setProperty("--stone-above", `${stoneAbove}px`);

    crackedProject = id;
    Object.assign(crack, {
      x: title.left + title.width / 2,
      y: y + scrollY,
      angle: 0,
      seed: seedFrom(id),
      roughness: clamp(Math.min(innerWidth / 1100, innerHeight / 760), 0.34, 1),
      titleWidth: title.width / 2,
      moveUp: y - stoneAbove,
      moveDown: innerHeight - minStone - y,
      black: isBlackStone(),
      showsPage: false
    });
  }

  const hoverReach = id => getTitle(id).offsetWidth / 2 + 230;
  const hoverWidth = () => (innerWidth > 760 ? SETTINGS.hoverCrack : SETTINGS.hoverCrack * 0.6);

  // Begins partly open, so it reacts the moment the pointer arrives.
  function startCrack(id) {
    if (crackedProject !== id) {
      Crack.release();
      placeCrack(id);
      crack.reach = 0;
      crack.width = 0;
    }
    crack.reach = Math.max(crack.reach, hoverReach(id) * 0.35);
    crack.width = Math.max(crack.width, hoverWidth() * 0.3);
  }

  // Moves the crack towards its hover size, or closes it.
  function animateHover() {
    if (isHoverAnimating) return;
    isHoverAnimating = true;
    let lastTime = performance.now();

    function frame(now) {
      if (isMoving || openProject) {
        isHoverAnimating = false;
        return;
      }

      const elapsed = clamp(now - lastTime, 1, 50);
      const amount = prefersReducedMotion ? 1 : 1 - Math.exp(-elapsed / (hoveredProject ? 42 : 55));
      lastTime = now;

      const targetReach = hoveredProject ? hoverReach(hoveredProject) : 0;
      const targetWidth = hoveredProject ? hoverWidth() : 0;
      crack.reach += (targetReach - crack.reach) * amount;
      crack.width += (targetWidth - crack.width) * amount;

      const isDone =
        Math.abs(targetReach - crack.reach) < 2 && Math.abs(targetWidth - crack.width) < 0.2;
      if (isDone) {
        crack.reach = targetReach;
        crack.width = targetWidth;
        isHoverAnimating = false;
      } else {
        requestAnimationFrame(frame);
      }
      Crack.draw();
    }
    requestAnimationFrame(frame);
  }

  function setHovered(id) {
    if (id === hoveredProject) return;
    hoveredProject = id;
    if (isMoving || openProject || !Slab.isReady) return;

    if (id) {
      startCrack(id);
      throwChips({
        x: crack.x,
        y: crack.y - scrollY,
        halfWidth: getTitle(id).offsetWidth / 2,
        amount: 10
      });
    }
    animateHover();
  }

  /* ---------- Project details ---------- */

  function getNextProject(id) {
    const index = PROJECTS.findIndex(project => project.id === id);
    return PROJECTS[(index + 1) % PROJECTS.length];
  }

  function createDetails(project) {
    const details = [
      ["Kind", project.kind],
      ["Made with", (project.tools || []).join(", ")],
      ["Year", project.year]
    ].filter(([, value]) => value);

    const rows = details.map(([label, value]) =>
      createElement(
        "div",
        {},
        createElement("dt", { textContent: label }),
        createElement("dd", { textContent: value })
      )
    );
    return createElement("dl", {}, ...rows);
  }

  function createProjectLinks(project) {
    const links = createElement("div", { className: "project-links" });
    const website = project.link || project.live; // "live" is the older name
    if (website) links.append(createLink("Visit the website", website, "gold"));
    if (project.code) links.append(createLink("Read the code", project.code, "gold"));
    return links;
  }

  function createNavigation(project) {
    const navigation = createElement("div", { className: "navigation" });
    navigation.append(createButton("Close", "outlined", () => show(null)));

    const nextProject = getNextProject(project.id);
    if (nextProject !== project) {
      navigation.append(
        createButton(`Next: ${nextProject.title}`, "outlined", () => show(nextProject.id))
      );
    }
    return navigation;
  }

  function fillProject(id) {
    const project = PROJECTS.find(item => item.id === id);
    const heading = createButton(project.title, "", () => show(null));
    heading.title = "Close";

    const info = createElement(
      "div",
      { className: "info" },
      createElement("h2", { id: "project-title" }, heading),
      createElement("p", { className: "lead", textContent: project.line }),
      createElement("p", { textContent: project.about }),
      createDetails(project)
    );
    if (project.link || project.live || project.code) info.append(createProjectLinks(project));
    info.append(createNavigation(project));

    inside.classList.toggle("text-only", !project.image);
    inside.replaceChildren(info);
    if (project.image) {
      const image = createElement("img", { src: project.image, alt: project.title });
      inside.prepend(createElement("div", { className: "picture" }, image));
    }
  }

  /* ---------- Opening and closing ---------- */

  function setAddress(hash) {
    try {
      history.replaceState(null, "", hash || location.pathname + location.search);
    } catch {
      // Not allowed everywhere, and the page works fine without it.
    }
  }

  // Opens a project, or closes the open one when id is null. A click during
  // an animation is remembered and handled when the animation is done.
  async function show(id) {
    requestedProject = id;
    if (isMoving) return;

    isMoving = true;
    while (openProject !== requestedProject) {
      if (openProject) await closeStone();
      else await openStone(requestedProject);
    }
    isMoving = false;

    if (openProject) {
      placeCloseArea();
      return;
    }
    document.documentElement.style.overflow = "";
    if (hoveredProject && Slab.isReady) startCrack(hoveredProject);
    animateHover();
  }

  async function openStone(id) {
    openProject = id;
    document.documentElement.style.overflow = "hidden";
    if (crackedProject !== id) startCrack(id);
    placeCrack(id);
    crack.opening = 0;
    inside.hidden = false;
    fillProject(id);
    document.body.classList.add("open");
    Crack.split();

    // The crack runs out to both edges of the screen
    const startReach = crack.reach;
    const startWidth = crack.width;
    const fullReach = Math.max(crack.x, innerWidth - crack.x) * 1.5 + 200;
    const fullWidth = Math.max(startWidth, 8);
    await animate(190, progress => {
      crack.reach = startReach + (fullReach - startReach) * progress;
      crack.width = startWidth + (fullWidth - startWidth) * progress;
    });

    // Then the two halves slide apart
    face.inert = true;
    throwChips({ x: crack.x, y: crack.y - scrollY, halfWidth: innerWidth / 2, amount: 150 });
    shake(9, 200);
    await animate(
      720,
      progress => {
        crack.opening = progress;
      },
      easeInOut
    );

    if (requestedProject === id) inside.focus({ preventScroll: true });
    setAddress(`#${id}`);
  }

  async function closeStone() {
    const id = openProject;
    const startOpening = crack.opening;
    closeArea.hidden = true;
    face.inert = false;

    await animate(
      360,
      progress => {
        crack.opening = startOpening * (1 - progress);
      },
      easeIn
    );
    throwChips({ x: crack.x, y: crack.y - scrollY, halfWidth: innerWidth / 2, amount: 50 });
    shake(10, 180);

    document.body.classList.remove("open");
    inside.hidden = true;
    inside.replaceChildren();
    Crack.clear();
    openProject = null;
    if (!requestedProject) getTitle(id).focus({ preventScroll: true });
    setAddress("");
  }

  /* ---------- Ways to close a project ---------- */

  // The title moves up with the stone, so put an invisible button on top of it.
  function placeCloseArea() {
    const title = getTitle(openProject);
    const box = title.getBoundingClientRect();
    const top = Math.max(0, box.top - crack.moveUp);
    const bottom = box.bottom - crack.moveUp;

    closeArea.style.left = `${box.left}px`;
    closeArea.style.width = `${box.width}px`;
    closeArea.style.top = `${top}px`;
    closeArea.style.height = `${bottom - top}px`;
    closeArea.title = "Close";
    closeArea.setAttribute("aria-label", `Close ${title.textContent}`);
    closeArea.hidden = false;
  }

  // The halves move slightly together while the pointer is on the title.
  let targetOpening = 1;
  let isLeaning = false;

  function leanTowards(opening) {
    targetOpening = opening;
    if (isLeaning || prefersReducedMotion) return;
    isLeaning = true;

    function frame() {
      if (isMoving || !openProject) {
        isLeaning = false;
        return;
      }
      crack.opening += (targetOpening - crack.opening) * 0.16;
      if (Math.abs(targetOpening - crack.opening) < 0.0008) {
        crack.opening = targetOpening;
        isLeaning = false;
      } else {
        requestAnimationFrame(frame);
      }
      Crack.draw();
    }
    requestAnimationFrame(frame);
  }

  function isOnStone(event) {
    const crackY = crack.y - scrollY;
    return event.clientY < crackY - crack.moveUp || event.clientY > crackY + crack.moveDown;
  }

  function keepFocusInside(event) {
    const buttons = [closeArea, ...inside.querySelectorAll("a, button"), stoneSwitch];
    const visible = buttons.filter(
      button => !button.hidden && getComputedStyle(button).visibility === "visible"
    );
    const step = event.shiftKey ? -1 : 1;
    const index = visible.indexOf(document.activeElement);
    visible[(index + step + visible.length) % visible.length].focus();
    event.preventDefault();
  }

  closeArea.addEventListener("click", () => show(null));
  closeArea.addEventListener("pointerenter", () => leanTowards(0.95));
  closeArea.addEventListener("pointerleave", () => leanTowards(1));

  inside.addEventListener("click", event => {
    if (isOnStone(event) && !event.target.closest("a, button")) show(null);
  });
  inside.addEventListener("pointermove", event => {
    inside.style.cursor = isOnStone(event) ? "pointer" : "";
  });

  addEventListener("keydown", event => {
    if (!openProject) return;
    if (event.key === "Escape") show(null);
    if (event.key === "Tab") keepFocusInside(event);
    if (event.key === "ArrowRight" && event.target === inside) show(getNextProject(openProject).id);
  });

  /* ---------- Titles and pointer ---------- */

  for (const title of titleButtons) {
    const id = title.dataset.project;

    title.addEventListener("click", () => show(requestedProject === id ? null : id));
    title.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") setHovered(id);
    });
    title.addEventListener("pointerleave", () => {
      if (hoveredProject === id) setHovered(null);
    });

    // The keyboard gets the same crack and light as the mouse
    title.addEventListener("focus", () => {
      if (!title.matches(":focus-visible")) return;
      const box = title.getBoundingClientRect();
      moveGlow(box.left + box.width / 2, box.top);
      setHovered(id);
    });
    title.addEventListener("blur", () => {
      if (hoveredProject === id) setHovered(null);
    });
  }

  // A soft light that follows the pointer
  function moveGlow(x, y) {
    glow.style.transform = `translate(${x}px, ${y}px)`;
  }

  const followPointer = event => moveGlow(event.clientX, event.clientY);
  addEventListener("pointermove", followPointer);
  addEventListener("pointerdown", followPointer);

  addEventListener(
    "scroll",
    () => {
      if (hoveredProject && !isMoving && !openProject) placeCrack(hoveredProject);
    },
    { passive: true }
  );

  /* ---------- Black and white marble ---------- */

  function updateSwitch() {
    const black = isBlackStone();
    stoneSwitch.setAttribute("aria-checked", black);
    // The colour of the browser's own bar on phones
    document.querySelector("meta[name=theme-color]").content = black ? "#0c0b0b" : "#f1efea";
  }

  function rememberStone(stone) {
    try {
      localStorage.setItem("stone", stone);
    } catch {
      // Private windows can block this. The switch still works.
    }
  }

  // Cuts the page from the switch down to the opposite corner. The old stone
  // slides away and the new one is already behind it.
  async function sliceToStone(black) {
    const box = stoneSwitch.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const angle = Math.atan2(innerHeight - y, -x);
    const directionX = Math.cos(angle);
    const directionY = Math.sin(angle);

    // Far enough for both halves to leave the screen
    const corners = [
      [0, 0],
      [innerWidth, 0],
      [0, innerHeight],
      [innerWidth, innerHeight]
    ];
    const distances = corners.map(([cornerX, cornerY]) =>
      Math.abs((cornerY - y) * directionX - (cornerX - x) * directionY)
    );
    const travel = Math.max(...distances) + 170;
    const length = Math.hypot(innerWidth, innerHeight) + 260;

    crackedProject = null;
    Object.assign(crack, {
      x,
      y: y + scrollY,
      angle,
      reach: 1,
      width: 0,
      opening: 0,
      moveUp: travel,
      moveDown: travel,
      seed: 40 + Math.random() * 800,
      roughness: clamp(innerWidth / 1400, 0.45, 0.8),
      titleWidth: 0,
      black: !black,
      showsPage: true
    });
    crack.width = 6;
    Crack.split();
    crack.width = 0;

    await animate(210, progress => {
      crack.reach = 1 + length * progress ** 1.7;
      crack.width = 6 * progress ** 1.7;
    });

    throwChips({
      x: x + (directionX * length) / 2,
      y: y + (directionY * length) / 2,
      halfWidth: length / 2,
      angle,
      amount: 90,
      black: !black // chips from the stone that is leaving
    });
    crack.opening = 0.0001;
    Crack.draw();
    Slab.showStone(black);
    shake(8, 180);
    await animate(
      680,
      progress => {
        crack.opening = progress;
      },
      easeInOut
    );

    Object.assign(crack, { reach: 0, width: 0, opening: 0, showsPage: false });
    Crack.draw();
    Crack.clear();
  }

  async function switchStone() {
    if (isMoving) return;
    const stone = isBlackStone() ? "white" : "black";
    const black = stone === "black";
    isMoving = true;
    await Slab.prepareStone(black);
    document.documentElement.dataset.stone = stone;
    rememberStone(stone);
    updateSwitch();

    if (!Slab.hasStone(black)) {
      // The marble isn't there, but the plain colours have changed
    } else if (openProject) {
      Slab.showStone(black);
      crack.black = black;
      Crack.split();
      Crack.draw();
    } else if (prefersReducedMotion) {
      Slab.showStone(black);
    } else {
      await sliceToStone(black);
    }
    isMoving = false;

    // Catch up with anything that happened during the animation
    if (requestedProject !== openProject) {
      show(requestedProject);
    } else if (hoveredProject && !openProject) {
      startCrack(hoveredProject);
      animateHover();
    }
  }

  updateSwitch();
  stoneSwitch.addEventListener("click", switchStone);

  /* ---------- Start ---------- */

  // Makes the titles smaller until the longest one fits on a single line. If
  // that would make them hard to read, the longest ones use two lines instead.
  function fitTitles() {
    const titles = document.getElementById("titles");
    titles.style.removeProperty("--title-size");
    if (!titleButtons.length) return;

    titles.classList.add("measuring");
    const { width, paddingLeft, paddingRight } = getComputedStyle(titles);
    const available = parseFloat(width) - parseFloat(paddingLeft) - parseFloat(paddingRight);
    const longest = Math.max(...titleButtons.map(button => button.offsetWidth));
    const normalSize = parseFloat(getComputedStyle(titleButtons[0]).fontSize);
    titles.classList.remove("measuring");

    if (longest > available) {
      const smallest = Math.min(normalSize, Math.max(26, normalSize * 0.6));
      const fitting = Math.floor((normalSize * available) / longest);
      titles.style.setProperty("--title-size", `${Math.max(smallest, fitting)}px`);
    }
  }

  let measuredSize = "";
  let measuredWidth = 0;
  let resizeTimer = 0;

  async function measurePage() {
    // The height of the page itself doesn't change when a phone hides its
    // address bar, so that won't trigger a rebuild.
    if (innerWidth !== measuredWidth) fitTitles();
    measuredWidth = innerWidth;
    const size = `${innerWidth}x${face.offsetHeight}`;
    if (size === measuredSize) return;
    measuredSize = size;

    const building = Slab.build();
    dispatchEvent(new Event("slabbuilt"));
    await building;
    Crack.prepare();

    if (openProject && !isMoving) {
      placeCrack(openProject);
      crack.reach = innerWidth * 1.7;
      Crack.split();
      Crack.draw();
      placeCloseArea();
    }
  }

  function openFromAddress() {
    const id = location.hash.slice(1);
    if (getTitle(id)) show(id);
  }

  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measurePage, 120);
  });
  addEventListener("hashchange", openFromAddress);

  async function start() {
    // The letters can't be carved until the fonts are ready, but don't wait forever
    const fonts = Promise.all([
      document.fonts.load("40px Marcellus"),
      document.fonts.load("17px 'Hanken Grotesk'")
    ]).catch(() => {});
    await Promise.race([fonts, wait(2500)]);

    await measurePage();
    openFromAddress();
  }

  start();
}