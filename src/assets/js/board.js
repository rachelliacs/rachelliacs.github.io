// Makes the home page work like a board: arrows, stamps on click, and dragging with a mouse
const board = document.querySelector('.board');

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
const paths = links.map(() => svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));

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
      paths[i].setAttribute('d', `M${start} ${ay} C${mid} ${ay} ${mid} ${by} ${bend} ${by} L${end} ${by} M${end - d * 6} ${by - 5} L${end} ${by} L${end - d * 6} ${by + 5}`);
    } else {
      // Above each other
      const d = by > ay ? 1 : -1;
      const start = ay + d * (a.height / 2 + gap);
      const end = by - d * (b.height / 2 + gap);
      const mid = (start + end) / 2;
      paths[i].setAttribute('d', `M${ax} ${start} C${ax} ${mid} ${bx} ${mid} ${bx} ${end} M${bx - 5} ${end - d * 6} L${bx} ${end} L${bx + 5} ${end - d * 6}`);
    }
  });
};

new ResizeObserver(drawArrows).observe(board);
document.fonts.ready.then(drawArrows);

// ---------- Stamps ----------
// Every click leaves a flower, then a heart, then a flower...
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
});

// ---------- Dragging ----------
// Mouse only, so scrolling on phones keeps working
board.querySelectorAll('.item').forEach((item) => {
  let x = 0;
  let y = 0;

  item.addEventListener('dragstart', (event) => event.preventDefault());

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
