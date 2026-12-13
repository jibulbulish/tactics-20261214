// SPDX-License-Identifier: MIT
// Mouse + keyboard, translated into logical 1280x720 coordinates so main.js
// never thinks about canvas scaling. Right-click cancels, like Esc.

import { FIELD } from './config.js';

export class Input {
  constructor(canvas, handlers) {
    this.handlers = handlers;
    const toLogical = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
        y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toLogical(e);
      handlers.onHover(p.x, p.y);
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toLogical(e);
      if (e.button === 2) handlers.onCancel();
      else handlers.onClick(p.x, p.y);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      handlers.onKey(e.code, e.key);
    });
  }
}
