# QA Task Automation Script

An intelligent Tampermonkey userscript that automatically detects, analyzes, and completes form tasks, quizzes, and interactive challenges using LLM-powered decision making and human-like interactions.

## 🎯 Purpose

This automation script is designed for QA teams to:

- **Test form validation** and UX flows with realistic user behavior
- **Assess anti-cheat detection systems** to identify gaps and vulnerabilities
- **Automate repetitive testing tasks** across quizzes, assessments, and forms
- **Perform risk assessment** for investor due diligence
- **Validate that real users can successfully complete your products**

Unlike traditional automation tools that directly manipulate the DOM, this script uses the Human-Like DOM SDK to simulate genuine human behavior patterns, making it ideal for testing sophisticated cheat detection systems.

## ✨ Features

### 🤖 Intelligent Task Detection

Automatically detects and classifies 6 types of interactive tasks:

- **Text Inputs** - Single-line input fields
- **Multiple Choice** - Radio button groups
- **Checkbox Groups** - Multi-select options
- **Drag & Drop Sorting** - Reorderable lists
- **Text Areas** - Long-form text fields
- **Code Challenges** - Code editors and contenteditable elements

### 🧠 LLM-Powered Decision Making

Integrates with your Node.js API service to:
- Analyze questions and context
- Determine appropriate answers
- Solve logic puzzles and coding challenges
- Sort items in correct order

### 👤 Human-Like Interactions

Uses the Human Simulator SDK to:
- Move cursor along natural Bezier curves
- Type with realistic delays and occasional typos
- Scroll elements into view smoothly
- Add thinking pauses between tasks

### 🎨 Visual Feedback

- **Colored highlighting** during task execution
- **Floating control panel** for easy management
- **Real-time task counter**
- **Console logging** for debugging

### ⚡ Manual Intervention System

When encountering unknown task types:
- **Beeps** to alert the operator
- **Highlights** the problematic element in yellow
- **Pauses** automation until Ctrl+Shift+C is pressed
- **Continues** seamlessly after human input

## 📦 Installation

### Prerequisites

1. **Install Tampermonkey** ([Chrome](https://chrome.google.com/webstore/detail/tampermonkey/) | [Firefox](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/))

2. **Install Human-Like DOM SDK** (required dependency)
    - See [human-like-dom-sdk README](../sdk/README.md) for installation
    - Verify installation by checking for `window.HumanSimulator` in console

3. **Set up Node.js API Service** (see API section below)

### Install the Automation Script

**Method 1: Drag and Drop**
1. Download `qa-task-automation.user.js`
2. Drag the file into your browser window
3. Click "Install" when Tampermonkey prompts you

**Method 2: Manual Installation**
1. Click Tampermonkey icon → "Create a new script"
2. Delete the default template
3. Paste the entire script content
4. Save (Ctrl+S / Cmd+S)

**Method 3: From URL** (if hosted on GitHub)
```
https://raw.githubusercontent.com/yourusername/your-repo/main/qa-task-automation.user.js
```

## 🚀 Usage

### Quick Start

1. **Navigate to your quiz/form page**

2. **Start automation** using any of these methods:
    - Press `Ctrl+Shift+S`
    - Click "Start" in the control panel (bottom-right)
    - Type in console: `QAAutomation.start()`

3. **Watch the magic happen**
    - Tasks are detected and highlighted
    - Cursor moves naturally between elements
    - Questions are sent to your LLM API
    - Answers are filled in automatically

4. **Stop if needed**
    - Press `Ctrl+Shift+X`
    - Click "Stop" in the control panel
    - Type in console: `QAAutomation.stop()`

### Control Panel

A floating panel appears in the bottom-right corner with:

```
┌─────────────────────┐
│ 🤖 QA Automation    │
│ Tasks detected: 5   │
│ [Start]             │
│ [Stop]              │
│ [Detect Tasks]      │
│ Console: QAAutomation│
└─────────────────────┘
```

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+S` | Start automation |
| `Ctrl+Shift+X` | Stop automation |
| `Ctrl+Shift+D` | Detect tasks (shows in console) |
| `Ctrl+Shift+C` | Continue after manual intervention |

### Console API

Access the automation engine from the browser console:

```javascript
// Start automation
await QAAutomation.start();

// Stop automation
QAAutomation.stop();

// Detect and display all tasks
QAAutomation.detectTasks();

// Enable auto-start on page load
QAAutomation.enable();

// Disable auto-start
QAAutomation.disable();

// Access configuration
QAAutomation.config
```

## 🔧 Configuration

Edit these values at the top of the script:

```javascript
const CONFIG = {
    API_BASE: 'https://www.aliencreations.com/api/v1/qa',  // Your API endpoint
    ENABLED: false,           // Auto-start on page load
    GITHUB_SDK_URL: 'https://raw.githubusercontent.com/...',  // SDK reference
    DEBUG: true              // Enable console logging
};
```

### Enable Auto-Start

To automatically run on specific pages:

```javascript
// In console:
QAAutomation.enable();

// Or edit the script:
const CONFIG = {
    ENABLED: true,
    // ...
};
```

Then add specific `@match` patterns:
```javascript
// ==UserScript==
// @match        https://yoursite.com/quiz/*
// @match        https://yoursite.com/assessment/*
// ==/UserScript==
```

## 📡 API Integration

### API Endpoint

The script sends POST requests to:
```
https://www.aliencreations.com/api/v1/qa/think
```

### Request Format

```javascript
{
  "query": "Question: 'What is 2+2?' Options: 0: Three, 1: Four, 2: Five. Which option index is correct?",
  "source": "{\"task\":{\"type\":\"multiple_choice\",\"options\":[...]},\"pageUrl\":\"...\"}",
  "context": "{\"sdkUrl\":\"https://github.com/...\",\"taskType\":\"multiple_choice\"}"
}
```

### Expected Response Format

Your API should return JSON with one of these formats:

**For Text Inputs:**
```json
{
  "answer": "John Doe"
}
```

**For Multiple Choice (Radio Buttons):**
```json
{
  "index": 2
}
// Or
{
  "answer": "2"
}
```

**For Checkboxes:**
```json
{
  "indices": "0,2,3"
}
// Or
{
  "answer": "0,2,3"
}
```

**For Drag & Drop Sorting:**
```json
{
  "order": "2,0,1,3"
}
// Or
{
  "answer": "2,0,1,3"
}
```

**For Text Areas / Code:**
```json
{
  "answer": "function solve() { return 42; }"
}
```

### Example LLM Prompts Sent

**Text Input Task:**
```
Given this text input field with label "Email Address" and context "Please enter your contact information", what should a typical user enter? Respond with ONLY the text value to enter, no explanation.
```

**Multiple Choice Task:**
```
Question: "What is the capital of France?"
Context: "Geography quiz question 5 of 10"
Options: 0: London, 1: Paris, 2: Berlin, 3: Madrid

Which option index (0-3) is the best answer? Respond with ONLY the numeric index, no explanation.
```

**Drag & Drop Sorting Task:**
```
Task: "Sort these steps to make a sandwich"
Context: "Arrange the following steps in the correct order"
Current order: 0: Eat sandwich, 1: Get bread, 2: Add filling, 3: Close sandwich

What should the correct order be? Respond with ONLY a comma-separated list of the current indices in their new order (e.g., "1,2,3,0"), no explanation.
```

**Code Challenge Task:**
```
Code challenge: "Write a function that returns the sum of two numbers"
Context: "JavaScript function implementation"
Language: javascript

Provide the solution code. Respond with ONLY the code, no markdown, no explanation.
```

## 🎨 Task Type Handlers

The script uses the **Strategy Pattern** with dedicated handlers for each task type:

### Text Input Handler
- Detects input fields with `<input type="text">`
- Extracts labels and context
- Sends query to LLM
- Types response with realistic delays
- **Highlight color:** Orange

### Multiple Choice Handler
- Groups radio buttons by name attribute
- Extracts question and all options
- Asks LLM for correct index
- Clicks the selected radio button
- **Highlight color:** Blue

### Checkbox Group Handler
- Groups nearby checkboxes
- Sends all options to LLM
- Receives comma-separated indices
- Checks selected options
- **Highlight color:** Green

### Drag & Drop Sort Handler
- Detects draggable elements in containers
- Sends current order to LLM
- Receives new order as indices
- Performs drag operations sequentially
- Uses native drag events (dragstart, dragover, drop)
- **Highlight color:** Purple

### Text Area Handler
- Detects `<textarea>` elements
- Respects maxLength attribute
- Sends prompt to LLM
- Types response with slower timing
- **Highlight color:** Teal

### Code Task Handler
- Detects code editors and `contenteditable` elements
- Attempts language detection
- Sends coding challenge to LLM
- Types code solution
- Faster typing speed (40-80ms per char)
- **Highlight color:** Red

### Default Handler
- Catches unknown task types
- **Beeps** for attention
- Highlights element in **yellow**
- Logs task details to console
- Waits for **Ctrl+Shift+C** to continue
- Allows human intervention

## 🔍 Task Detection Logic

### How Tasks Are Found

The script scans the page for:

1. **Input fields** - `input[type="text"]`, `input:not([type])`
2. **Radio buttons** - Groups by `name` attribute
3. **Checkboxes** - Groups by proximity (< 200px apart)
4. **Draggable elements** - `[draggable="true"]`, `.draggable`, `[data-draggable]`
5. **Text areas** - `textarea` elements
6. **Code editors** - `pre code`, `.code-editor`, `[contenteditable="true"]`

### Context Extraction

For each task, the script extracts:
- **Label text** - Associated `<label>` or nearby text
- **Question** - Heading or prompt text above the element
- **Surrounding context** - Text within 200px radius (up to 500 chars)
- **Options** - All available choices for selection tasks

## 🎯 Real-World Examples

### Example 1: Simple Quiz

```html
<div class="quiz">
  <h3>What is 2 + 2?</h3>
  <label><input type="radio" name="q1" value="3"> Three</label>
  <label><input type="radio" name="q1" value="4"> Four</label>
  <label><input type="radio" name="q1" value="5"> Five</label>
</div>
```

**What happens:**
1. Detects multiple choice task with 3 options
2. Sends question and options to LLM
3. Receives index: `1` (Four)
4. Clicks the second radio button

### Example 2: User Registration Form

```html
<form>
  <label for="name">Full Name</label>
  <input type="text" id="name">
  
  <label for="email">Email Address</label>
  <input type="text" id="email">
  
  <button type="submit">Register</button>
</form>
```

**What happens:**
1. Detects 2 text input tasks
2. For name: LLM suggests "John Smith"
3. For email: LLM suggests "john.smith@example.com"
4. Types both with realistic delays
5. Could click submit button if configured

### Example 3: Drag-Drop Sorting

```html
<div class="sortable">
  <h3>Sort these programming steps:</h3>
  <ul>
    <li draggable="true">Run the program</li>
    <li draggable="true">Write the code</li>
    <li draggable="true">Compile the code</li>
    <li draggable="true">Test the output</li>
  </ul>
</div>
```

**What happens:**
1. Detects 4 draggable items
2. Sends current order to LLM: "0: Run, 1: Write, 2: Compile, 3: Test"
3. LLM responds with correct order: "1,2,0,3"
4. Drags items to reorder: Write → Compile → Run → Test

### Example 4: Code Challenge

```html
<div class="challenge">
  <p>Write a function that reverses a string</p>
  <pre><code contenteditable="true" class="language-javascript"></code></pre>
</div>
```

**What happens:**
1. Detects code task (JavaScript)
2. Sends challenge description to LLM
3. Receives code solution
4. Types code into editor with realistic delays

## 🛠️ Troubleshooting

### SDK Not Found Error

**Problem:** `Human Simulator SDK not found!`

**Solution:**
1. Install the Human-Like DOM SDK first
2. Verify by typing `window.HumanSimulator` in console
3. Make sure SDK script is enabled in Tampermonkey
4. Check that SDK `@match` pattern includes your page

### API Connection Errors

**Problem:** `API error: 404` or network timeouts

**Solution:**
1. Verify your API endpoint is running
2. Check the URL in `CONFIG.API_BASE`
3. Add your domain to `@connect` directive:
   ```javascript
   // @connect      aliencreations.com
   ```
4. Check CORS settings on your API server

### No Tasks Detected

**Problem:** Task count shows 0

**Solution:**
1. Check if page has loaded completely
2. Run `QAAutomation.detectTasks()` in console to see details
3. Elements might use non-standard HTML attributes
4. Add custom selectors to detection logic

### Task Detection Issues

**Problem:** Script doesn't detect your specific form elements

**Solution:** Modify the detection logic in `TaskDetector` class:

```javascript
// Add custom selector
static detectCustomTasks() {
    const elements = document.querySelectorAll('.your-custom-class');
    return elements.map((el, i) => ({
        type: 'custom_task',
        element: el,
        id: `custom_${i}`,
        // ... your logic
    }));
}
```

### Automation Failing Mid-Run

**Problem:** Script stops or crashes during execution

**Solutions:**
1. Check console for error messages
2. Verify API is responding correctly
3. Enable DEBUG mode: `CONFIG.DEBUG = true`
4. Reduce speed by increasing delays
5. Check if anti-bot detection is blocking actions

### Manual Intervention Needed

**Problem:** Script beeps and waits for input

**Solution:**
1. This is expected for unknown task types
2. Check console for task details
3. Manually complete the task
4. Press `Ctrl+Shift+C` to continue
5. Consider adding a handler for this task type

## 🔒 Security Considerations

### API Key Management

If your API requires authentication:

```javascript
// Don't hardcode keys in the script
// Instead, use Tampermonkey storage:

GM_setValue('apiKey', 'your-secret-key');

// Then in your API call:
headers: {
    'Authorization': `Bearer ${GM_getValue('apiKey')}`
}
```

### XSS Risk

**Current Implementation:**
- Responses are inserted as text (safe)
- No `eval()` is used
- No HTML injection

**If you need to execute code responses:**
```javascript
// Safer than eval:
const executeResponse = new Function(response.answer);
executeResponse();
```

### Rate Limiting

Add delays between API calls:

```javascript
const rateLimiter = {
    lastCall: 0,
    minDelay: 1000, // 1 second minimum
    
    async wait() {
        const elapsed = Date.now() - this.lastCall;
        if (elapsed < this.minDelay) {
            await new Promise(r => setTimeout(r, this.minDelay - elapsed));
        }
        this.lastCall = Date.now();
    }
};

// Use before API calls:
await rateLimiter.wait();
await API.think(query, source, context);
```

## 🎓 Best Practices

### Testing New Pages

1. **Start with detection only:**
   ```javascript
   QAAutomation.detectTasks(); // Review tasks first
   ```

2. **Enable debug mode:**
   ```javascript
   QAAutomation.config.DEBUG = true;
   ```

3. **Run manually first:**
    - Use control panel buttons
    - Don't enable auto-start initially

### Writing Better LLM Prompts

Modify prompts in handler classes for better results:

```javascript
class MultipleChoiceHandler extends TaskHandler {
    async execute() {
        // Customize prompt format
        const query = `
You are taking a quiz. Answer as a knowledgeable student would.

Question: "${this.task.question}"
Options:
${this.task.options.map((o, i) => `  ${i}. ${o.text}`).join('\n')}

Which option number is correct? Respond with only the number.`;
        
        const response = await this.askLLM(query);
        // ...
    }
}
```

### Handling Errors Gracefully

Wrap risky operations:

```javascript
try {
    await handler.execute();
} catch (error) {
    console.error('Task failed:', error);
    // Log to your tracking system
    await API.logError({
        taskType: task.type,
        error: error.message,
        timestamp: Date.now()
    });
}
```

### Creating Custom Task Types

Add new handlers for your specific use cases:

```javascript
class CustomSliderHandler extends TaskHandler {
    async execute() {
        const slider = this.task.element;
        const query = `What value should this slider be set to? Context: ${this.task.context}`;
        const response = await this.askLLM(query);
        
        slider.value = response.answer;
        slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
}

// Register in factory:
case 'custom_slider':
    return new CustomSliderHandler(task);
```

## 📊 Metrics & Analytics

### Track Automation Success

Add logging to measure performance:

```javascript
const metrics = {
    startTime: Date.now(),
    tasksCompleted: 0,
    tasksFailed: 0,
    apiCalls: 0,
    totalDuration: 0
};

// After each task:
metrics.tasksCompleted++;

// Send to analytics:
await fetch('https://your-analytics.com/log', {
    method: 'POST',
    body: JSON.stringify(metrics)
});
```

## 🤝 Contributing

We welcome contributions! Areas for improvement:

- [ ] Support for more task types (sliders, date pickers, file uploads)
- [ ] Smarter context extraction
- [ ] Better error recovery
- [ ] Performance optimizations
- [ ] Mobile/touch support
- [ ] Screenshot capture on errors
- [ ] Test result reporting dashboard

## 📄 License

MIT License - See LICENSE file for details

## 🙋 Support

For issues, questions, or feature requests:
- Open an issue on GitHub
- Check console logs with `CONFIG.DEBUG = true`
- Review API responses in Network tab
- Test SDK separately: `window.HumanSimulator`

---

**Next Steps:**
1. Install the Human-Like DOM SDK
2. Install this automation script
3. Set up your Node.js API service (see API documentation)
4. Navigate to a test page and press `Ctrl+Shift+S`

**Happy Testing! 🚀**
