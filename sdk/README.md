# Human-Like DOM Interaction SDK

A Tampermonkey userscript that provides realistic, human-like DOM interactions for automated testing and QA workflows. Unlike traditional automation tools that directly manipulate the DOM, this SDK simulates actual human behavior including mouse movements, typing patterns, and realistic timing variations.

## 🎯 Purpose

This SDK was designed for QA teams who need to test web applications with sophisticated cheat detection and anti-automation systems. By simulating genuine human interaction patterns, it helps:

- Test UX flows as real users would experience them
- Validate form validation and error handling
- Assess cheat detection systems and identify gaps
- Perform risk assessment for investor due diligence
- Automate repetitive testing tasks while maintaining realistic behavior

## ✨ Features

### 🖱️ Realistic Mouse Movement
- **Bezier curve paths** with randomized control points
- **Variable speed** with ease-in-out timing functions
- **Visual cursor indicator** for debugging
- **Random targeting** within element boundaries (not just center)
- **Natural jitter** at movement completion

### 🖱️ Human-Like Clicking
- Proper event sequence: `mousemove` → `mousedown` → `mouseup` → `click`
- Random delays between events (50-150ms)
- Auto-scrolls elements into view when needed
- Natural focus management

### ⌨️ Realistic Typing
- **Variable keystroke delays** (80-200ms base, configurable)
- **5% typo rate** with automatic corrections (backspace + retype)
- **Thinking pauses** (300-800ms) occur randomly during typing
- Proper keyboard event sequence: `keydown` → `keypress` → input update → `keyup`
- Natural input value updates with cursor position management

### ⇥ Tab Navigation
- Navigate between focusable elements using Tab key
- **30% chance to overshoot** target element and correct with Shift+Tab
- Random delays between tab presses (100-300ms)
- Fallback to click if tab navigation fails

### 📜 Smooth Scrolling
- Human-like scroll animations with easing
- Configurable duration with randomization
- Centers elements in viewport naturally

## 📦 Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Click on the Tampermonkey icon → "Create a new script"
3. Copy and paste the entire script from `human-like-dom-sdk.user.js`
4. Save the script (Ctrl+S / Cmd+S)
5. The SDK will now load on all web pages

## 🚀 Usage

The SDK is exposed globally as `window.HumanSimulator`. Access it in your automation scripts:

```javascript
const HS = window.HumanSimulator;
```

### Basic Examples

#### Click an Element
```javascript
// Click a button
await HS.clickElement(document.getElementById('submitBtn'));

// Or using the jQuery-style helper
await HS.clickElement(HS.$('#submitBtn'));
```

#### Type Into Input Fields
```javascript
// Type with default settings (includes random typos and delays)
await HS.typeText(HS.$('#username'), 'testuser@example.com');

// Customize typing speed
await HS.typeText(HS.$('#password'), 'SecurePass123', {
  baseDelay: 60,      // Faster typing
  randomDelay: 80
});
```

#### Navigate Using Tab
```javascript
// Tab to the next focusable element
await HS.tabToElement(HS.$('#emailField'));

// The SDK may randomly overshoot and correct itself
```

#### Scroll to Element
```javascript
// Scroll with default timing
await HS.scrollToElement(HS.$('#bottomSection'));

// Custom scroll duration
await HS.scrollToElement(HS.$('#bottomSection'), { duration: 800 });
```

#### Add Human Delays
```javascript
// Random delay between 500-1500ms
await HS.humanDelay(500, 1500);

// Simulate "reading" time
await HS.humanDelay(2000, 4000);
```

### Complete Form Example

```javascript
(async function() {
  const HS = window.HumanSimulator;
  
  // Show the visual cursor for debugging
  HS.showCursor();
  
  // Fill out a registration form
  await HS.clickElement(HS.$('#firstName'));
  await HS.typeText(HS.$('#firstName'), 'John');
  
  await HS.humanDelay(300, 600); // Thinking time
  
  await HS.tabToElement(HS.$('#lastName'));
  await HS.typeText(HS.$('#lastName'), 'Doe');
  
  await HS.humanDelay(500, 1000);
  
  await HS.clickElement(HS.$('#email'));
  await HS.typeText(HS.$('#email'), 'john.doe@example.com');
  
  await HS.humanDelay(200, 400);
  
  // Scroll to terms checkbox if needed
  await HS.scrollToElement(HS.$('#termsCheckbox'));
  await HS.clickElement(HS.$('#termsCheckbox'));
  
  await HS.humanDelay(1000, 2000); // "Reading" the terms
  
  await HS.clickElement(HS.$('#submitButton'));
  
  // Hide cursor when done
  HS.hideCursor();
})();
```

## 📚 API Reference

### Core Methods

#### `moveCursorTo(element, options)`
Moves the cursor to an element using a randomized Bezier curve.

**Parameters:**
- `element` (HTMLElement): Target element
- `options` (Object): Optional configuration
    - `duration` (Number): Movement duration in ms (default: 300-700ms random)

**Returns:** Promise

---

#### `clickElement(element, options)`
Moves cursor to element and performs a realistic click sequence.

**Parameters:**
- `element` (HTMLElement): Element to click
- `options` (Object): Optional configuration (passed to moveCursorTo)

**Returns:** Promise

---

#### `typeText(element, text, options)`
Clicks element and types text with human-like characteristics.

**Parameters:**
- `element` (HTMLElement): Input or textarea element
- `text` (String): Text to type
- `options` (Object): Optional configuration
    - `baseDelay` (Number): Base delay between keystrokes in ms (default: 80)
    - `randomDelay` (Number): Additional random delay range in ms (default: 120)

**Returns:** Promise

---

#### `pressKey(element, key)`
Presses a special key (e.g., 'Enter', 'Backspace', 'Tab').

**Parameters:**
- `element` (HTMLElement): Element to receive key event
- `key` (String): Key name (e.g., 'Enter', 'Backspace', 'Tab')

**Returns:** Promise

---

#### `tabToElement(targetElement, options)`
Navigates to element using Tab key (may overshoot and correct).

**Parameters:**
- `targetElement` (HTMLElement): Target element to focus
- `options` (Object): Optional configuration

**Returns:** Promise

---

#### `scrollToElement(element, options)`
Scrolls element into view with smooth animation.

**Parameters:**
- `element` (HTMLElement): Element to scroll to
- `options` (Object): Optional configuration
    - `duration` (Number): Scroll duration in ms (default: 500-1000ms random)

**Returns:** Promise

---

#### `humanDelay(minMs, maxMs)`
Waits for a random duration (useful for simulating thinking time).

**Parameters:**
- `minMs` (Number): Minimum delay in ms (default: 200)
- `maxMs` (Number): Maximum delay in ms (default: 800)

**Returns:** Promise

---

### Helper Methods

#### `$(selector)`
jQuery-style selector for single element.

**Parameters:**
- `selector` (String): CSS selector

**Returns:** HTMLElement or null

---

#### `$$(selector)`
jQuery-style selector for multiple elements.

**Parameters:**
- `selector` (String): CSS selector

**Returns:** Array of HTMLElements

---

#### `getCursorPosition()`
Gets current cursor coordinates.

**Returns:** Object with `x` and `y` properties

---

#### `showCursor()` / `hideCursor()`
Shows or hides the visual cursor indicator.

**Returns:** void

## 🎨 Visual Cursor

The SDK includes a red circular cursor indicator that follows the simulated mouse movements. This is useful for:
- Debugging automation scripts
- Demonstrating behavior to stakeholders
- Verifying cursor paths and timing

Toggle visibility:
```javascript
HS.showCursor();  // Show the cursor
HS.hideCursor();  // Hide the cursor
```

## 🔧 Advanced Configuration

### Adjusting Realism Levels

You can modify the constants at the top of the script to adjust realism:

```javascript
// Typing typo rate (default 5%)
if (Math.random() < 0.05) { // Change to 0.10 for 10% typo rate

// Tab overshoot chance (default 30%)
if (Math.random() < 0.3 && tabCount > 0) { // Change to 0.5 for 50% chance

// Thinking pause frequency (default 10%)
if (Math.random() < 0.1) { // Change to 0.2 for 20% frequency
```

### Disabling Features

To create faster but less realistic interactions:

```javascript
// Reduce movement duration
await HS.moveCursorTo(element, { duration: 100 }); // Very fast

// Faster typing with no randomness
await HS.typeText(element, text, {
  baseDelay: 10,
  randomDelay: 0
});
```

## 🧪 Testing Best Practices

1. **Always use delays**: Real users don't interact instantly
   ```javascript
   await HS.humanDelay(500, 1500); // Think time between actions
   ```

2. **Vary your patterns**: Don't repeat the exact same sequence
   ```javascript
   // Sometimes click, sometimes tab
   if (Math.random() > 0.5) {
     await HS.clickElement(nextField);
   } else {
     await HS.tabToElement(nextField);
   }
   ```

3. **Handle dynamic content**: Wait for elements to load
   ```javascript
   // Wait for element to appear
   while (!HS.$('#dynamicButton')) {
     await HS.humanDelay(100, 200);
   }
   ```

4. **Test error paths**: Include intentional mistakes
   ```javascript
   // Submit with empty field to test validation
   await HS.clickElement(HS.$('#submit'));
   await HS.humanDelay(1000, 2000);
   // Then correct and resubmit
   ```

## 🤝 Contributing

Contributions are welcome! Areas for improvement:

- [ ] Mobile touch event simulation
- [ ] Mouse wheel scrolling
- [ ] Right-click and context menu interactions
- [ ] Drag and drop support
- [ ] Copy/paste keyboard shortcuts
- [ ] Multi-monitor cursor boundary handling
- [ ] Configurable behavioral profiles (slow/fast user, expert/novice)

## ⚠️ Disclaimer

This tool is designed for **legitimate QA testing and security assessment purposes only**. Use it to:

- ✅ Test your own web applications
- ✅ Assess security measures in controlled environments
- ✅ Automate repetitive testing tasks
- ✅ Perform authorized penetration testing

**Do NOT use this tool to:**
- ❌ Bypass security measures on systems you don't own
- ❌ Automate actions against terms of service
- ❌ Engage in any unauthorized or malicious activity
- ❌ Circumvent anti-cheat systems in online games or competitions

**Users are solely responsible for ensuring their use complies with all applicable laws and terms of service.**

## 📄 License

MIT License - See LICENSE file for details

## 🙋 Support

For issues, questions, or feature requests, please open an issue on GitHub.

---

**Made with ❤️ for QA teams who need realistic automation testing**
