// ==UserScript==
// @name         QA Task Automation Script
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Automated quiz/form solver using LLM and Human Simulator SDK
// @author       QA Team
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      aliencreations.com
// @run-at       document-idle
// ==/UserScript==

(async function() {
  'use strict';

  // ==========================================
  // Configuration
  // ==========================================

  const CONFIG = {
    API_BASE: 'https://www.aliencreations.com/api/v1/qa',
    ENABLED: GM_getValue('qaAutoEnabled', false),
    GITHUB_SDK_URL: 'https://raw.githubusercontent.com/seancannon/humansimulator/main/human-like-dom-sdk.user.js',
    DEBUG: true
  };

  // ==========================================
  // Wait for SDK
  // ==========================================

  let HS;
  async function waitForSDK() {
    let attempts = 0;
    while (!window.HumanSimulator && attempts < 50) {
      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }

    if (!window.HumanSimulator) {
      console.error('Human Simulator SDK not found! Please install it first.');
      return false;
    }

    HS = window.HumanSimulator;
    log('Human Simulator SDK loaded successfully');
    return true;
  }

  // ==========================================
  // API Client
  // ==========================================

  const API = {
    think: async (query, source, context) => {
      log('Sending to LLM:', { query: query.substring(0, 100) + '...' });

      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: 'POST',
          url: `${CONFIG.API_BASE}/think`,
          headers: {
            'Content-Type': 'application/json'
          },
          data: JSON.stringify({ query, source, context }),
          timeout: 30000,
          onload: function(response) {
            if (response.status >= 200 && response.status < 300) {
              try {
                const result = JSON.parse(response.responseText);
                log('LLM response received');
                resolve(result);
              } catch (e) {
                reject(new Error('Invalid JSON response: ' + e.message));
              }
            } else {
              reject(new Error(`API error: ${response.status} - ${response.responseText}`));
            }
          },
          onerror: function(error) {
            reject(new Error('Network error: ' + error));
          },
          ontimeout: function() {
            reject(new Error('Request timeout'));
          }
        });
      });
    }
  };

  // ==========================================
  // Logging
  // ==========================================

  function log(...args) {
    if (CONFIG.DEBUG) {
      console.log('[QA Auto]', ...args);
    }
  }

  // ==========================================
  // Page Source Extraction
  // ==========================================

  function extractPageSource() {
    return {
      html: document.documentElement.outerHTML,
      text: document.body.innerText,
      url: window.location.href,
      title: document.title
    };
  }

  // ==========================================
  // Task Detection & Classification
  // ==========================================

  class TaskDetector {
    static detectTasks() {
      const tasks = [];

      // Detect various task types
      tasks.push(...this.detectTextInputTasks());
      tasks.push(...this.detectMultipleChoiceTasks());
      tasks.push(...this.detectCheckboxTasks());
      tasks.push(...this.detectDragDropTasks());
      tasks.push(...this.detectTextAreaTasks());
      tasks.push(...this.detectCodeTasks());

      log(`Detected ${tasks.length} tasks`);
      return tasks;
    }

    static detectTextInputTasks() {
      const inputs = Array.from(document.querySelectorAll('input[type="text"], input:not([type])'));
      return inputs.map((input, index) => ({
        type: 'text_input',
        element: input,
        id: input.id || `text_input_${index}`,
        label: this.findLabel(input),
        placeholder: input.placeholder,
        context: this.getContext(input)
      }));
    }

    static detectMultipleChoiceTasks() {
      const tasks = [];

      // Find radio button groups
      const radioGroups = new Map();
      document.querySelectorAll('input[type="radio"]').forEach(radio => {
        const name = radio.name || 'ungrouped';
        if (!radioGroups.has(name)) {
          radioGroups.set(name, []);
        }
        radioGroups.get(name).push(radio);
      });

      radioGroups.forEach((radios, name) => {
        tasks.push({
          type: 'multiple_choice',
          element: radios[0].closest('form, fieldset, div') || radios[0].parentElement,
          id: name,
          options: radios.map((r, i) => ({
            element: r,
            index: i,
            value: r.value,
            label: this.findLabel(r),
            text: r.nextSibling?.textContent?.trim() || this.findLabel(r)
          })),
          question: this.findQuestion(radios[0]),
          context: this.getContext(radios[0])
        });
      });

      return tasks;
    }

    static detectCheckboxTasks() {
      const checkboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'));

      // Group checkboxes that are near each other
      const groups = this.groupNearbyElements(checkboxes);

      return groups.map((group, index) => ({
        type: 'checkbox_group',
        element: group[0].closest('form, fieldset, div') || group[0].parentElement,
        id: `checkbox_group_${index}`,
        options: group.map((cb, i) => ({
          element: cb,
          index: i,
          label: this.findLabel(cb),
          value: cb.value
        })),
        question: this.findQuestion(group[0]),
        context: this.getContext(group[0])
      }));
    }

    static detectDragDropTasks() {
      const tasks = [];

      // Look for draggable elements
      const draggables = document.querySelectorAll('[draggable="true"], .draggable, [data-draggable]');

      if (draggables.length > 0) {
        // Group by parent container
        const containers = new Map();
        draggables.forEach(elem => {
          const container = elem.closest('ul, ol, .sortable, [data-sortable]') || elem.parentElement;
          if (!containers.has(container)) {
            containers.set(container, []);
          }
          containers.get(container).push(elem);
        });

        containers.forEach((items, container) => {
          tasks.push({
            type: 'drag_drop_sort',
            element: container,
            id: container.id || `sortable_${tasks.length}`,
            items: items.map((item, i) => ({
              element: item,
              index: i,
              text: item.textContent.trim(),
              id: item.id || `item_${i}`
            })),
            question: this.findQuestion(container),
            context: this.getContext(container)
          });
        });
      }

      return tasks;
    }

    static detectTextAreaTasks() {
      const textareas = Array.from(document.querySelectorAll('textarea'));
      return textareas.map((textarea, index) => ({
        type: 'text_area',
        element: textarea,
        id: textarea.id || `textarea_${index}`,
        label: this.findLabel(textarea),
        placeholder: textarea.placeholder,
        context: this.getContext(textarea),
        maxLength: textarea.maxLength
      }));
    }

    static detectCodeTasks() {
      const tasks = [];
      const codeElements = document.querySelectorAll('pre code, .code-editor, [contenteditable="true"]');

      codeElements.forEach((elem, index) => {
        if (elem.textContent.trim().length > 0 || elem.isContentEditable) {
          tasks.push({
            type: 'code_task',
            element: elem,
            id: elem.id || `code_${index}`,
            language: this.detectLanguage(elem),
            context: this.getContext(elem),
            question: this.findQuestion(elem)
          });
        }
      });

      return tasks;
    }

    // Helper methods
    static findLabel(element) {
      // Check for associated label
      if (element.id) {
        const label = document.querySelector(`label[for="${element.id}"]`);
        if (label) return label.textContent.trim();
      }

      // Check for parent label
      const parentLabel = element.closest('label');
      if (parentLabel) return parentLabel.textContent.trim();

      // Check previous sibling
      let sibling = element.previousElementSibling;
      if (sibling && (sibling.tagName === 'LABEL' || sibling.tagName === 'SPAN')) {
        return sibling.textContent.trim();
      }

      return '';
    }

    static findQuestion(element) {
      // Look for question text in various locations
      const container = element.closest('.question, .form-group, fieldset, [role="group"]');
      if (container) {
        const questionElem = container.querySelector('.question-text, .prompt, h3, h4, legend, p');
        if (questionElem) return questionElem.textContent.trim();
      }

      // Check previous headings
      let current = element;
      while (current && current !== document.body) {
        const prev = current.previousElementSibling;
        if (prev && /^H[1-6]$/.test(prev.tagName)) {
          return prev.textContent.trim();
        }
        if (prev && prev.classList.contains('question')) {
          return prev.textContent.trim();
        }
        current = current.parentElement;
      }

      return '';
    }

    static getContext(element, radius = 200) {
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;

      // Get surrounding text
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );

      let contextText = [];
      let node;
      while (node = walker.nextNode()) {
        const range = document.createRange();
        range.selectNode(node);
        const nodeRect = range.getBoundingClientRect();
        const distance = Math.sqrt(
          Math.pow(nodeRect.left - x, 2) + Math.pow(nodeRect.top - y, 2)
        );

        if (distance < radius && node.textContent.trim()) {
          contextText.push(node.textContent.trim());
        }
      }

      return contextText.join(' ').substring(0, 500);
    }

    static detectLanguage(element) {
      const classes = Array.from(element.classList);
      for (const cls of classes) {
        if (cls.startsWith('language-')) {
          return cls.replace('language-', '');
        }
      }

      // Try to detect from content
      const content = element.textContent;
      if (content.includes('function') && content.includes('{')) return 'javascript';
      if (content.includes('def ') && content.includes(':')) return 'python';
      if (content.includes('public class')) return 'java';

      return 'unknown';
    }

    static groupNearbyElements(elements, threshold = 200) {
      if (elements.length === 0) return [];

      const groups = [];
      let currentGroup = [elements[0]];

      for (let i = 1; i < elements.length; i++) {
        const prev = elements[i - 1].getBoundingClientRect();
        const curr = elements[i].getBoundingClientRect();
        const distance = Math.abs(curr.top - prev.top);

        if (distance < threshold) {
          currentGroup.push(elements[i]);
        } else {
          groups.push(currentGroup);
          currentGroup = [elements[i]];
        }
      }
      groups.push(currentGroup);

      return groups;
    }
  }

  // ==========================================
  // Task Handlers (Strategy Pattern)
  // ==========================================

  class TaskHandler {
    constructor(task) {
      this.task = task;
    }

    async execute() {
      throw new Error('Must implement execute method');
    }

    async askLLM(query) {
      const pageSource = extractPageSource();
      const response = await API.think(
        query,
        JSON.stringify({
          task: this.task,
          pageUrl: pageSource.url,
          pageTitle: pageSource.title
        }),
        JSON.stringify({
          sdkUrl: CONFIG.GITHUB_SDK_URL,
          taskType: this.task.type
        })
      );
      return response;
    }
  }

  class TextInputHandler extends TaskHandler {
    async execute() {
      log(`Handling text input: ${this.task.label || this.task.id}`);

      await HS.scrollToElement(this.task.element);
      await HS.humanDelay(300, 600);

      // Highlight the task
      this.highlightElement(this.task.element);

      const query = `Given this text input field with label "${this.task.label}" and context "${this.task.context}", what should a typical user enter? Respond with ONLY the text value to enter, no explanation.`;

      const response = await this.askLLM(query);
      const textToEnter = response.answer || response.text || response.value || '';

      await HS.clickElement(this.task.element);
      await HS.humanDelay(200, 400);
      await HS.typeText(this.task.element, textToEnter);

      this.unhighlightElement(this.task.element);
    }

    highlightElement(element) {
      element.style.outline = '3px solid orange';
      element.style.backgroundColor = 'rgba(255, 165, 0, 0.1)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  class MultipleChoiceHandler extends TaskHandler {
    async execute() {
      log(`Handling multiple choice: ${this.task.question || this.task.id}`);

      await HS.scrollToElement(this.task.element);
      await HS.humanDelay(500, 1000);

      this.highlightElement(this.task.element);

      const query = `Question: "${this.task.question}"
Context: "${this.task.context}"
Options: ${this.task.options.map((o, i) => `${i}: ${o.text || o.label}`).join(', ')}

Which option index (0-${this.task.options.length - 1}) is the best answer? Respond with ONLY the numeric index, no explanation.`;

      const response = await this.askLLM(query);
      const selectedIndex = parseInt(response.answer || response.index || response.choice || '0');

      if (selectedIndex >= 0 && selectedIndex < this.task.options.length) {
        const option = this.task.options[selectedIndex];
        log(`Selecting option ${selectedIndex}: ${option.text || option.label}`);

        await HS.clickElement(option.element);
        await HS.humanDelay(300, 600);
      }

      this.unhighlightElement(this.task.element);
    }

    highlightElement(element) {
      element.style.outline = '3px solid blue';
      element.style.backgroundColor = 'rgba(0, 0, 255, 0.05)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  class CheckboxGroupHandler extends TaskHandler {
    async execute() {
      log(`Handling checkbox group: ${this.task.question || this.task.id}`);

      await HS.scrollToElement(this.task.element);
      await HS.humanDelay(500, 1000);

      this.highlightElement(this.task.element);

      const query = `Question: "${this.task.question}"
Context: "${this.task.context}"
Options: ${this.task.options.map((o, i) => `${i}: ${o.label}`).join(', ')}

Which options should be selected? Respond with ONLY a comma-separated list of indices (e.g., "0,2,3"), no explanation.`;

      const response = await this.askLLM(query);
      const selectedIndices = (response.answer || response.indices || '').split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));

      for (const index of selectedIndices) {
        if (index >= 0 && index < this.task.options.length) {
          const option = this.task.options[index];
          log(`Checking option ${index}: ${option.label}`);

          if (!option.element.checked) {
            await HS.clickElement(option.element);
            await HS.humanDelay(200, 400);
          }
        }
      }

      this.unhighlightElement(this.task.element);
    }

    highlightElement(element) {
      element.style.outline = '3px solid green';
      element.style.backgroundColor = 'rgba(0, 255, 0, 0.05)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  class DragDropSortHandler extends TaskHandler {
    async execute() {
      log(`Handling drag-drop sort: ${this.task.question || this.task.id}`);

      await HS.scrollToElement(this.task.element);
      await HS.humanDelay(800, 1500);

      this.highlightElement(this.task.element);

      const query = `Task: "${this.task.question}"
Context: "${this.task.context}"
Current order: ${this.task.items.map((item, i) => `${i}: ${item.text}`).join(', ')}

What should the correct order be? Respond with ONLY a comma-separated list of the current indices in their new order (e.g., "2,0,1,3"), no explanation.`;

      const response = await this.askLLM(query);
      const newOrder = (response.answer || response.order || '').split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));

      log(`Reordering to: ${newOrder.join(',')}`);

      // Perform drag-drop operations
      for (let targetIndex = 0; targetIndex < newOrder.length; targetIndex++) {
        const sourceIndex = newOrder[targetIndex];

        if (sourceIndex !== targetIndex) {
          const sourceItem = this.task.items[sourceIndex].element;
          const targetItem = this.task.items[targetIndex].element;

          await this.dragElement(sourceItem, targetItem);
          await HS.humanDelay(500, 1000);
        }
      }

      this.unhighlightElement(this.task.element);
    }

    async dragElement(source, target) {
      const sourceRect = source.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();

      // Move to source
      await HS.moveCursorTo(source);
      await HS.humanDelay(100, 200);

      // Mouse down
      const mouseDownEvent = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: sourceRect.left + sourceRect.width / 2,
        clientY: sourceRect.top + sourceRect.height / 2
      });
      source.dispatchEvent(mouseDownEvent);

      // Drag start
      const dragStartEvent = new DragEvent('dragstart', {
        bubbles: true,
        cancelable: true,
        dataTransfer: new DataTransfer()
      });
      source.dispatchEvent(dragStartEvent);

      await HS.humanDelay(200, 400);

      // Move to target
      await HS.moveCursorTo(target, { duration: 600 + Math.random() * 400 });

      // Drag over
      const dragOverEvent = new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer: new DataTransfer()
      });
      target.dispatchEvent(dragOverEvent);

      // Drop
      const dropEvent = new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: new DataTransfer()
      });
      target.dispatchEvent(dropEvent);

      // Mouse up
      const mouseUpEvent = new MouseEvent('mouseup', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: targetRect.left + targetRect.width / 2,
        clientY: targetRect.top + targetRect.height / 2
      });
      target.dispatchEvent(mouseUpEvent);

      log(`Dragged element to new position`);
    }

    highlightElement(element) {
      element.style.outline = '3px solid purple';
      element.style.backgroundColor = 'rgba(128, 0, 128, 0.05)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  class TextAreaHandler extends TaskHandler {
    async execute() {
      log(`Handling textarea: ${this.task.label || this.task.id}`);

      await HS.scrollToElement(this.task.element);
      await HS.humanDelay(500, 1000);

      this.highlightElement(this.task.element);

      const query = `Given this textarea field with label "${this.task.label}" and context "${this.task.context}", provide an appropriate response. ${this.task.maxLength > 0 ? `Maximum length: ${this.task.maxLength} characters.` : ''} Respond with ONLY the text to enter, no explanation.`;

      const response = await this.askLLM(query);
      let textToEnter = response.answer || response.text || '';

      // Respect max length
      if (this.task.maxLength > 0 && textToEnter.length > this.task.maxLength) {
        textToEnter = textToEnter.substring(0, this.task.maxLength);
      }

      await HS.clickElement(this.task.element);
      await HS.humanDelay(300, 600);
      await HS.typeText(this.task.element, textToEnter, { baseDelay: 60, randomDelay: 100 });

      this.unhighlightElement(this.task.element);
    }

    highlightElement(element) {
      element.style.outline = '3px solid teal';
      element.style.backgroundColor = 'rgba(0, 128, 128, 0.05)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  class CodeTaskHandler extends TaskHandler {
    async execute() {
      log(`Handling code task: ${this.task.question || this.task.id}`);

      await HS.scrollToElement(this.task.element);
      await HS.humanDelay(800, 1500);

      this.highlightElement(this.task.element);

      const query = `Code challenge: "${this.task.question}"
Context: "${this.task.context}"
Language: ${this.task.language}

Provide the solution code. Respond with ONLY the code, no markdown, no explanation.`;

      const response = await this.askLLM(query);
      const code = response.answer || response.code || response.solution || '';

      await HS.clickElement(this.task.element);
      await HS.humanDelay(400, 800);

      // Clear existing content if any
      if (this.task.element.isContentEditable) {
        this.task.element.textContent = '';
      } else {
        this.task.element.value = '';
      }

      await HS.typeText(this.task.element, code, { baseDelay: 40, randomDelay: 80 });

      this.unhighlightElement(this.task.element);
    }

    highlightElement(element) {
      element.style.outline = '3px solid red';
      element.style.backgroundColor = 'rgba(255, 0, 0, 0.05)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  class DefaultTaskHandler extends TaskHandler {
    async execute() {
      log(`Unknown task type: ${this.task.type}`);
      log('Task details:', this.task);

      await HS.scrollToElement(this.task.element);
      this.highlightElement(this.task.element);

      // Beep for attention
      this.beep();

      // Wait for human intervention
      log('⚠️ MANUAL INTERVENTION REQUIRED ⚠️');
      log('Press Ctrl+Shift+C to continue...');

      await this.waitForContinue();

      this.unhighlightElement(this.task.element);
    }

    beep() {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    }

    async waitForContinue() {
      return new Promise(resolve => {
        const handler = (e) => {
          if (e.ctrlKey && e.shiftKey && e.key === 'C') {
            document.removeEventListener('keydown', handler);
            log('Continuing automation...');
            resolve();
          }
        };
        document.addEventListener('keydown', handler);
      });
    }

    highlightElement(element) {
      element.style.outline = '3px solid yellow';
      element.style.backgroundColor = 'rgba(255, 255, 0, 0.2)';
    }

    unhighlightElement(element) {
      element.style.outline = '';
      element.style.backgroundColor = '';
    }
  }

  // ==========================================
  // Task Handler Factory
  // ==========================================

  class TaskHandlerFactory {
    static create(task) {
      switch (task.type) {
        case 'text_input':
          return new TextInputHandler(task);
        case 'multiple_choice':
          return new MultipleChoiceHandler(task);
        case 'checkbox_group':
          return new CheckboxGroupHandler(task);
        case 'drag_drop_sort':
          return new DragDropSortHandler(task);
        case 'text_area':
          return new TextAreaHandler(task);
        case 'code_task':
          return new CodeTaskHandler(task);
        default:
          return new DefaultTaskHandler(task);
      }
    }
  }

  // ==========================================
  // Main Automation Engine
  // ==========================================

  class AutomationEngine {
    constructor() {
      this.tasks = [];
      this.currentTaskIndex = 0;
      this.isRunning = false;
    }

    async initialize() {
      const sdkReady = await waitForSDK();
      if (!sdkReady) {
        alert('Human Simulator SDK not found! Please install it first.');
        return false;
      }

      return true;
    }

    async detectAndRunTasks() {
      log('Detecting tasks on page...');
      this.tasks = TaskDetector.detectTasks();

      if (this.tasks.length === 0) {
        log('No tasks detected on this page.');
        return;
      }

      log(`Found ${this.tasks.length} tasks. Starting automation...`);

      this.isRunning = true;
      HS.showCursor();

      try {
        for (let i = 0; i < this.tasks.length; i++) {
          if (!this.isRunning) break;

          this.currentTaskIndex = i;
          const task = this.tasks[i];

          log(`\n=== Task ${i + 1}/${this.tasks.length}: ${task.type} ===`);

          const handler = TaskHandlerFactory.create(task);

          try {
            await handler.execute();
            await HS.humanDelay(500, 1500); // Pause between tasks
          } catch (error) {
            console.error(`Error handling task ${i + 1}:`, error);

            // Ask user if they want to continue
            const shouldContinue = confirm(`Error on task ${i + 1}: ${error.message}\n\nContinue with remaining tasks?`);
            if (!shouldContinue) {
              this.isRunning = false;
              break;
            }
          }
        }

        log('\n✅ Automation complete!');
        HS.hideCursor();

      } catch (error) {
        console.error('Fatal error in automation:', error);
        HS.hideCursor();
      }

      this.isRunning = false;
    }

    stop() {
      this.isRunning = false;
      HS.hideCursor();
      log('Automation stopped by user');
    }
  }

  // ==========================================
  // Global Instance & Controls
  // ==========================================

  const engine = new AutomationEngine();

  // Expose controls to console
  window.QAAutomation = {
    start: async () => {
      const initialized = await engine.initialize();
      if (initialized) {
        await engine.detectAndRunTasks();
      }
    },

    stop: () => {
      engine.stop();
    },

    enable: () => {
      GM_setValue('qaAutoEnabled', true);
      CONFIG.ENABLED = true;
      log('Auto-start enabled. Reload page to run automatically.');
    },

    disable: () => {
      GM_setValue('qaAutoEnabled', false);
      CONFIG.ENABLED = false;
      log('Auto-start disabled.');
    },

    detectTasks: () => {
      const tasks = TaskDetector.detectTasks();
      console.table(tasks.map(t => ({
        type: t.type,
        id: t.id,
        label: t.label || t.question || 'N/A'
      })));
      return tasks;
    },

    config: CONFIG
  };

  // ==========================================
  // UI Controls
  // ==========================================

  function createControlPanel() {
    const panel = document.createElement('div');
    panel.id = 'qa-automation-panel';
    panel.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px 20px;
            border-radius: 10px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
            z-index: 999998;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 14px;
            min-width: 200px;
        `;

    panel.innerHTML = `
            <div style="font-weight: bold; margin-bottom: 10px; font-size: 16px;">
                🤖 QA Automation
            </div>
            <div style="margin-bottom: 10px; font-size: 12px; opacity: 0.9;">
                Tasks detected: <span id="qa-task-count">0</span>
            </div>
            <button id="qa-start-btn" style="
                width: 100%;
                padding: 8px;
                margin-bottom: 5px;
                background: white;
                color: #667eea;
                border: none;
                border-radius: 5px;
                cursor: pointer;
                font-weight: bold;
                font-size: 14px;
            ">Start</button>
            <button id="qa-stop-btn" style="
                width: 100%;
                padding: 8px;
                margin-bottom: 5px;
                background: rgba(255,255,255,0.2);
                color: white;
                border: 1px solid white;
                border-radius: 5px;
                cursor: pointer;
                font-size: 14px;
            " disabled>Stop</button>
            <button id="qa-detect-btn" style="
                width: 100%;
                padding: 8px;
                background: rgba(255,255,255,0.2);
                color: white;
                border: 1px solid white;
                border-radius: 5px;
                cursor: pointer;
                font-size: 14px;
            ">Detect Tasks</button>
            <div style="margin-top: 10px; font-size: 11px; opacity: 0.8; text-align: center;">
                Console: <code style="background: rgba(0,0,0,0.2); padding: 2px 4px; border-radius: 3px;">QAAutomation</code>
            </div>
        `;

    document.body.appendChild(panel);

    // Event listeners
    document.getElementById('qa-start-btn').addEventListener('click', async () => {
      document.getElementById('qa-start-btn').disabled = true;
      document.getElementById('qa-stop-btn').disabled = false;
      await window.QAAutomation.start();
      document.getElementById('qa-start-btn').disabled = false;
      document.getElementById('qa-stop-btn').disabled = true;
    });

    document.getElementById('qa-stop-btn').addEventListener('click', () => {
      window.QAAutomation.stop();
      document.getElementById('qa-start-btn').disabled = false;
      document.getElementById('qa-stop-btn').disabled = true;
    });

    document.getElementById('qa-detect-btn').addEventListener('click', () => {
      const tasks = window.QAAutomation.detectTasks();
      document.getElementById('qa-task-count').textContent = tasks.length;
      alert(`Detected ${tasks.length} tasks. Check console for details.`);
    });

    // Initial task count
    setTimeout(() => {
      const tasks = TaskDetector.detectTasks();
      document.getElementById('qa-task-count').textContent = tasks.length;
    }, 1000);
  }

  // ==========================================
  // Keyboard Shortcuts
  // ==========================================

  document.addEventListener('keydown', (e) => {
    // Ctrl+Shift+S = Start automation
    if (e.ctrlKey && e.shiftKey && e.key === 'S') {
      e.preventDefault();
      window.QAAutomation.start();
    }

    // Ctrl+Shift+X = Stop automation
    if (e.ctrlKey && e.shiftKey && e.key === 'X') {
      e.preventDefault();
      window.QAAutomation.stop();
    }

    // Ctrl+Shift+D = Detect tasks
    if (e.ctrlKey && e.shiftKey && e.key === 'D') {
      e.preventDefault();
      window.QAAutomation.detectTasks();
    }
  });

  // ==========================================
  // Initialize
  // ==========================================

  async function init() {
    log('QA Automation Script loaded');
    log('Controls available at: window.QAAutomation');
    log('Keyboard shortcuts:');
    log('  Ctrl+Shift+S = Start');
    log('  Ctrl+Shift+X = Stop');
    log('  Ctrl+Shift+D = Detect Tasks');
    log('  Ctrl+Shift+C = Continue (during manual intervention)');

    // Create control panel
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', createControlPanel);
    } else {
      createControlPanel();
    }

    // Auto-start if enabled
    if (CONFIG.ENABLED) {
      log('Auto-start enabled, waiting 3 seconds...');
      setTimeout(async () => {
        await window.QAAutomation.start();
      }, 3000);
    }
  }

  await init();

})();
