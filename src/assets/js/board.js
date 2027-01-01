// Makes the home page work like a board: menu highlight, arrows, calm animations, stamps on click, and dragging with a mouse
const board = document.querySelector('.board');

// ---------- Menu ----------
// Highlights the section you are reading
const menuLinks = [...document.querySelectorAll('.menu a')];

const markMenu = () => {
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const reached = menuLinks.filter((link) => document.querySelector(link.hash).getBoundingClientRect().top < innerHeight * 0.4);
  const current = atEnd ? menuLinks.at(-1) : reached.at(-1);
  menuLinks.forEach((link) => {
    if (link === current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
};

// On phones, choosing a section closes the menu
document.querySelector('.menu').addEventListener('click', (event) => {
  if (event.target.closest('a')) event.currentTarget.hidePopover?.();
});

addEventListener('scroll', markMenu, { passive: true });
markMenu();

// ---------- Arrows ----------
// Steps and journey notes point to the next one. Anything with data-to="..." points to that element.
const links = [];
board.querySelectorAll('.steps > *, .path > *').forEach((item) => {
  if (item.nextElementSibling) links.push([item, item.nextElementSibling]);
});
board.querySelectorAll('[data-to]').forEach((item) => {
  const target = board.querySelector(item.dataset.to);
  if (target) links.push([item, target]);
});

const svg = board.querySelector('.arrows');
const paths = links.map(() => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('pathLength', 1); // lets the CSS draw every arrow the same way, long or short
  return svg.appendChild(path);
});

const drawArrows = () => {
  const origin = board.getBoundingClientRect();
  const gap = 9; // space between an arrow and its note

  links.forEach(([from, to], i) => {
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const ax = a.left + a.width / 2 - origin.left;
    const ay = a.top + a.height / 2 - origin.top;
    const bx = b.left + b.width / 2 - origin.left;

    // Arrows with the same target land next to each other, not on top of each other
    const same = links.filter((link) => link[1] === to);
    const shift = (same.findIndex((link) => link[0] === from) - (same.length - 1) / 2) * 26;
    const by = b.top + b.height / 2 - origin.top + shift;

    if (b.left > a.right || a.left > b.right) {
      // Side by side
      const d = bx > ax ? 1 : -1;
      const start = ax + d * (a.width / 2 + gap);
      const end = bx - d * (b.width / 2 + gap);
      const bend = end - d * 10;
      const mid = (start + bend) / 2;
      paths[i].setAttribute('d', `M${start} ${ay} C${mid} ${ay} ${mid} ${by} ${bend} ${by} L${end} ${by} L${end - d * 6} ${by - 5} L${end} ${by} L${end - d * 6} ${by + 5}`);
    } else {
      // Above each other
      const d = by > ay ? 1 : -1;
      const start = ay + d * (a.height / 2 + gap);
      const end = by - d * (b.height / 2 + gap);
      const mid = (start + end) / 2;
      paths[i].setAttribute('d', `M${ax} ${start} C${ax} ${mid} ${bx} ${mid} ${bx} ${end} L${bx - 5} ${end - d * 6} L${bx} ${end} L${bx + 5} ${end - d * 6}`);
    }
  });
};

new ResizeObserver(drawArrows).observe(board);
document.fonts.ready.then(drawArrows);

// ---------- Calm animations ----------
// Things fade in once when you scroll to them, then their arrows are drawn one after another.
// Skipped for visitors who turned off animations on their device.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const pause = () => new Promise((done) => setTimeout(done, 600)); // time for a fade or an arrow to finish
  const isReached = (element) => element.getBoundingClientRect().top < innerHeight * 0.9;

  // What is already on screen stays visible, so the page never flashes
  const hidden = new Set([...board.querySelectorAll('.item, .contact')].filter((element) => !isReached(element)));
  hidden.forEach((element) => element.classList.add('waiting'));
  paths.forEach((path) => path.classList.add('waiting'));

  const queues = new Map(); // each group draws one arrow at a time
  const started = new Set();

  const drawReachedArrows = () => {
    const blocked = new Set();
    links.forEach(([from, to], i) => {
      const group = to.parentElement;
      if (started.has(i) || blocked.has(group)) return;
      if (hidden.has(from) || hidden.has(to)) {
        blocked.add(group); // keeps the arrows of a group in order
        return;
      }
      started.add(i);
      const previous = queues.get(group) ?? Promise.resolve();
      queues.set(
        group,
        previous.then(pause).then(() => {
          drawArrows();
          paths[i].classList.remove('waiting');
        }),
      );
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = new Set(entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target));
      if (!visible.size) return;
      hidden.forEach((element) => {
        if (!visible.has(element) && !isReached(element)) return;
        element.classList.remove('waiting');
        hidden.delete(element);
        observer.unobserve(element);
      });
      drawReachedArrows();
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  hidden.forEach((element) => observer.observe(element));
  drawReachedArrows();
}

// ---------- Stamps ----------
// Every click leaves a flower, then a heart, then a flower... Each one fades away by itself.
const stamps = document.querySelector('#stamps').content.children;
let count = 0;

board.addEventListener('click', (event) => {
  if (!event.detail) return; // pressing Enter on a link has no position
  const origin = board.getBoundingClientRect();
  const stamp = stamps[count++ % stamps.length].cloneNode(true);
  stamp.classList.add('stamp');
  stamp.style.left = `${event.clientX - origin.left}px`;
  stamp.style.top = `${event.clientY - origin.top}px`;
  stamp.style.rotate = `${Math.random() * 30 - 15}deg`;
  board.append(stamp);
  setTimeout(() => stamp.remove(), 3600); // the CSS fades it out just before this
});

// ---------- Dragging ----------
// Pictures and links should not follow the mouse as a ghost copy
document.addEventListener('dragstart', (event) => {
  if (event.target.closest?.('img, a')) event.preventDefault();
});

// Only loose notes and circles can be moved. Cards, websites and photos stay in place.
// Mouse only, so scrolling on phones keeps working
board.querySelectorAll('.note, .circle').forEach((item) => {
  let x = 0;
  let y = 0;

  item.addEventListener('pointerdown', (down) => {
    if (down.pointerType === 'touch' || down.button) return;
    const startX = x;
    const startY = y;
    let moved = false;

    const move = (event) => {
      const dx = event.clientX - down.clientX;
      const dy = event.clientY - down.clientY;
      if (!moved && Math.hypot(dx, dy) < 5) return; // still a normal click
      moved = true;
      x = startX + dx;
      y = startY + dy;
      item.classList.add('held');
      item.style.translate = `${x}px ${y}px`;
      getSelection().removeAllRanges();
      drawArrows();
    };

    const stop = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', stop);
      removeEventListener('pointercancel', stop);
      item.classList.remove('held');
      if (!moved) return;
      // Letting go should not open a link or leave a stamp
      const ignore = (event) => {
        event.preventDefault();
        event.stopPropagation();
      };
      addEventListener('click', ignore, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', ignore, true), 50);
    };

    addEventListener('pointermove', move);
    addEventListener('pointerup', stop);
    addEventListener('pointercancel', stop);
  });
});
