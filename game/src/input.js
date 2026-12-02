// Keyboard and mouse, read fresh every frame. Movement is WASD or the arrow
// keys; Space or a held mouse button fires toward the pointer; Shift or a
// right click dashes; P pauses; M mutes; Enter or Space confirms a screen.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseDown = false;
  let rightDown = false;
  let dashQueued = false;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'm') actions |= ACTION_MUTE;
    if (key === 'shift') dashQueued = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    if (event.button === 2) { rightDown = true; dashQueued = true; }
    else { mouseDown = true; actions |= ACTION_CONFIRM; }
    event.preventDefault();
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 2) rightDown = false;
    else mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x, y };
  }

  return {
    /** -1..1 movement each axis, aim angle toward the pointer, firing, dash. */
    read(shipX, shipY) {
      const dir = direction();
      const aimAngle = Math.atan2(mouseY - shipY, mouseX - shipX);
      const firing = keys.has(' ') || mouseDown;
      const dash = dashQueued;
      dashQueued = false;
      return { mx: dir.x, my: dir.y, aimAngle, firing, dash };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    get mouse() {
      return { x: mouseX, y: mouseY };
    },
  };
}
