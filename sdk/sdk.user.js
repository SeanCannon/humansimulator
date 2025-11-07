// ==UserScript==
// @name         Human-Like DOM Interaction SDK
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  SDK for simulating human-like mouse and keyboard interactions
// @author       Your QA Team
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function() {
  'use strict';

  // Create a visible cursor element
  const cursor = document.createElement('div');
  cursor.id = 'human-sim-cursor';
  cursor.style.cssText = `
        position: fixed;
        width: 20px;
        height: 20px;
        border: 2px solid red;
        border-radius: 50%;
        pointer-events: none;
        z-index: 999999;
        transition: none;
        display: none;
    `;
  document.body.appendChild(cursor);

  // Current cursor position
  let currentX = window.innerWidth / 2;
  let currentY = window.innerHeight / 2;

  /**
   * Generate a random bezier curve for mouse movement
   */
  function generateBezierCurve(startX, startY, endX, endY) {
    const distX = endX - startX;
    const distY = endY - startY;
    const distance = Math.sqrt(distX * distX + distY * distY);

    // Add some randomness to control points
    const cp1X = startX + distX * (0.25 + Math.random() * 0.25) + (Math.random() - 0.5) * distance * 0.3;
    const cp1Y = startY + distY * (0.25 + Math.random() * 0.25) + (Math.random() - 0.5) * distance * 0.3;
    const cp2X = startX + distX * (0.75 + Math.random() * 0.25) + (Math.random() - 0.5) * distance * 0.3;
    const cp2Y = startY + distY * (0.75 + Math.random() * 0.25) + (Math.random() - 0.5) * distance * 0.3;

    return { cp1X, cp1Y, cp2X, cp2Y };
  }

  /**
   * Calculate point on cubic bezier curve
   */
  function bezierPoint(t, start, cp1, cp2, end) {
    const t2 = t * t;
    const t3 = t2 * t;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;

    return mt3 * start + 3 * mt2 * t * cp1 + 3 * mt * t2 * cp2 + t3 * end;
  }

  /**
   * Move cursor to element with human-like bezier curve
   */
  async function moveCursorTo(element, options = {}) {
    const rect = element.getBoundingClientRect();
    const targetX = rect.left + rect.width * (0.3 + Math.random() * 0.4) + window.scrollX;
    const targetY = rect.top + rect.height * (0.3 + Math.random() * 0.4) + window.scrollY;

    // Adjust for viewport
    const viewportTargetX = targetX - window.scrollX;
    const viewportTargetY = targetY - window.scrollY;

    const duration = options.duration || (300 + Math.random() * 400);
    const steps = Math.ceil(duration / 16); // ~60fps

    const curve = generateBezierCurve(currentX, currentY, viewportTargetX, viewportTargetY);

    cursor.style.display = 'block';

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const easeT = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // Ease in-out

      const x = bezierPoint(easeT, currentX, curve.cp1X, curve.cp2X, viewportTargetX);
      const y = bezierPoint(easeT, currentY, curve.cp1Y, curve.cp2Y, viewportTargetY);

      cursor.style.left = x + 'px';
      cursor.style.top = y + 'px';

      currentX = x;
      currentY = y;

      // Fire mousemove events
      const mouseMoveEvent = new MouseEvent('mousemove', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: x,
        clientY: y
      });
      document.elementFromPoint(x, y)?.dispatchEvent(mouseMoveEvent);

      await new Promise(resolve => setTimeout(resolve, 16));
    }

    // Small random jitter at the end
    await new Promise(resolve => setTimeout(resolve, 20 + Math.random() * 50));
  }

  /**
   * Click on element
   */
  async function clickElement(element, options = {}) {
    await moveCursorTo(element, options);

    const rect = element.getBoundingClientRect();
    const x = currentX;
    const y = currentY;

    // Scroll element into view if needed
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 200));
    }

    // Mousedown
    const mouseDownEvent = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    });
    element.dispatchEvent(mouseDownEvent);

    await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));

    // Mouseup
    const mouseUpEvent = new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    });
    element.dispatchEvent(mouseUpEvent);

    // Click
    const clickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    });
    element.dispatchEvent(clickEvent);

    // Focus if focusable
    if (element.focus) {
      element.focus();
    }

    await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));
  }

  /**
   * Type text into element with human-like delays
   */
  async function typeText(element, text, options = {}) {
    await clickElement(element, options);

    const baseDelay = options.baseDelay || 80;
    const randomDelay = options.randomDelay || 120;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];

      // Random chance of typo and correction
      if (Math.random() < 0.05) {
        const wrongChar = String.fromCharCode(char.charCodeAt(0) + (Math.random() > 0.5 ? 1 : -1));
        await typeCharacter(element, wrongChar);
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
        await pressKey(element, 'Backspace');
        await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));
      }

      await typeCharacter(element, char);

      // Variable delay between keystrokes
      const delay = baseDelay + Math.random() * randomDelay;
      await new Promise(resolve => setTimeout(resolve, delay));

      // Occasional longer pause (thinking)
      if (Math.random() < 0.1) {
        await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 500));
      }
    }
  }

  /**
   * Type a single character
   */
  async function typeCharacter(element, char) {
    const keyDownEvent = new KeyboardEvent('keydown', {
      key: char,
      code: `Key${char.toUpperCase()}`,
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(keyDownEvent);

    const keyPressEvent = new KeyboardEvent('keypress', {
      key: char,
      code: `Key${char.toUpperCase()}`,
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(keyPressEvent);

    // Update value
    if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
      const start = element.selectionStart;
      const end = element.selectionEnd;
      const value = element.value;
      element.value = value.substring(0, start) + char + value.substring(end);
      element.selectionStart = element.selectionEnd = start + 1;

      // Trigger input event
      const inputEvent = new Event('input', { bubbles: true });
      element.dispatchEvent(inputEvent);
    } else {
      element.textContent += char;
    }

    const keyUpEvent = new KeyboardEvent('keyup', {
      key: char,
      code: `Key${char.toUpperCase()}`,
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(keyUpEvent);
  }

  /**
   * Press a special key
   */
  async function pressKey(element, key) {
    const keyDownEvent = new KeyboardEvent('keydown', {
      key: key,
      code: key,
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(keyDownEvent);

    await new Promise(resolve => setTimeout(resolve, 20 + Math.random() * 30));

    // Handle special keys
    if (key === 'Backspace' && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA')) {
      const start = element.selectionStart;
      const end = element.selectionEnd;
      const value = element.value;
      if (start !== end) {
        element.value = value.substring(0, start) + value.substring(end);
      } else if (start > 0) {
        element.value = value.substring(0, start - 1) + value.substring(start);
        element.selectionStart = element.selectionEnd = start - 1;
      }
      const inputEvent = new Event('input', { bubbles: true });
      element.dispatchEvent(inputEvent);
    } else if (key === 'Tab') {
      // Let browser handle tab naturally
      const keyEvent = new KeyboardEvent('keydown', {
        key: 'Tab',
        code: 'Tab',
        keyCode: 9,
        which: 9,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(keyEvent);
    }

    const keyUpEvent = new KeyboardEvent('keyup', {
      key: key,
      code: key,
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(keyUpEvent);
  }

  /**
   * Navigate to element using Tab key (with possible overshooting)
   */
  async function tabToElement(targetElement, options = {}) {
    const activeElement = document.activeElement;
    const focusableElements = Array.from(document.querySelectorAll(
      'a[href], button, textarea, input[type="text"], input[type="radio"], input[type="checkbox"], select'
    )).filter(el => !el.disabled && el.offsetParent !== null);

    const currentIndex = focusableElements.indexOf(activeElement);
    const targetIndex = focusableElements.indexOf(targetElement);

    if (currentIndex === -1 || targetIndex === -1) {
      // Fallback to click
      await clickElement(targetElement, options);
      return;
    }

    let tabCount = targetIndex - currentIndex;

    // Randomly overshoot by 1-2 tabs
    if (Math.random() < 0.3 && tabCount > 0) {
      const overshoot = Math.floor(Math.random() * 2) + 1;
      tabCount += overshoot;

      // Tab forward with overshoot
      for (let i = 0; i < tabCount; i++) {
        await pressKey(document.activeElement, 'Tab');
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
      }

      // Tab back with Shift+Tab
      for (let i = 0; i < overshoot; i++) {
        const shiftTabEvent = new KeyboardEvent('keydown', {
          key: 'Tab',
          code: 'Tab',
          shiftKey: true,
          bubbles: true,
          cancelable: true
        });
        document.activeElement.dispatchEvent(shiftTabEvent);
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
      }
    } else {
      // Normal tabbing
      const forward = tabCount > 0;
      tabCount = Math.abs(tabCount);

      for (let i = 0; i < tabCount; i++) {
        if (forward) {
          await pressKey(document.activeElement, 'Tab');
        } else {
          const shiftTabEvent = new KeyboardEvent('keydown', {
            key: 'Tab',
            code: 'Tab',
            shiftKey: true,
            bubbles: true,
            cancelable: true
          });
          document.activeElement.dispatchEvent(shiftTabEvent);
        }
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
      }
    }
  }

  /**
   * Scroll to element with human-like behavior
   */
  async function scrollToElement(element, options = {}) {
    const rect = element.getBoundingClientRect();
    const targetY = rect.top + window.scrollY - window.innerHeight / 2;
    const startY = window.scrollY;
    const distance = targetY - startY;
    const duration = options.duration || (500 + Math.random() * 500);
    const steps = Math.ceil(duration / 16);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const easeT = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const scrollY = startY + distance * easeT;

      window.scrollTo(0, scrollY);
      await new Promise(resolve => setTimeout(resolve, 16));
    }
  }

  /**
   * Wait for a random human-like delay
   */
  async function humanDelay(minMs = 200, maxMs = 800) {
    const delay = minMs + Math.random() * (maxMs - minMs);
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  // Expose SDK globally
  window.HumanSimulator = {
    moveCursorTo,
    clickElement,
    typeText,
    typeCharacter,
    pressKey,
    tabToElement,
    scrollToElement,
    humanDelay,

    // Helper to get current cursor position
    getCursorPosition: () => ({ x: currentX, y: currentY }),

    // Helper to show/hide cursor
    showCursor: () => cursor.style.display = 'block',
    hideCursor: () => cursor.style.display = 'none',

    // Query helpers
    $: (selector) => document.querySelector(selector),
    $$: (selector) => Array.from(document.querySelectorAll(selector))
  };

  console.log('Human-Like DOM Interaction SDK loaded. Access via window.HumanSimulator');
})();
