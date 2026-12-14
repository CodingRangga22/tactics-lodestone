// Mouse and keyboard in, logical commands out: canvas-space pointer positions, clicks and the key bindings.

/** Keys the game listens to, by the command they give. */
export const KEYMAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'confirm',
  ' ': 'confirm',
  Tab: 'cycle',
  Escape: 'cancel',
  z: 'undo',
  Z: 'undo',
  e: 'end',
  E: 'end',
  l: 'legend',
  L: 'legend',
  m: 'mute',
  M: 'mute',
  d: 'difficulty',
  D: 'difficulty',
  1: 'ability1',
  2: 'ability2',
  3: 'ability3',
  4: 'ability4',
  5: 'ability5',
};

/**
 * Wire `canvas` to `handlers` {pointer(x, y), click(x, y), command(name)}. Positions are in the
 * game's 1280 x 800 space whatever size the canvas is shown at.
 */
export function attachInput(canvas, size, handlers) {
  const toGame = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * size.width, y: ((ev.clientY - r.top) / r.height) * size.height };
  };
  canvas.addEventListener('pointermove', (ev) => {
    const p = toGame(ev);
    handlers.pointer(p.x, p.y);
  });
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const p = toGame(ev);
    handlers.click(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    handlers.command('cancel');
  });
  window.addEventListener('keydown', (ev) => {
    const name = KEYMAP[ev.key];
    if (!name) return;
    ev.preventDefault();
    handlers.command(name);
  });
}
