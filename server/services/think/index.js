/**
 * think.js - QA Automation LLM API Service
 *
 * Handles POST requests from the QA automation userscript
 * Routes queries to appropriate LLM providers (Claude, Gemini, etc.)
 * Uses strategy pattern for task-specific prompt engineering
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const Anthropic = require('@anthropic-ai/sdk');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();


// ==========================================
// Configuration
// ==========================================

const CONFIG = {
  PORT: process.env.PORT || 3000,

  // LLM Provider Configuration
  LLM_PROVIDERS: {
    CLAUDE: {
      enabled: !!process.env.ANTHROPIC_API_KEY,
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: 'claude-3-5-sonnet-20241022',
      maxTokens: 500
    },
    GEMINI: {
      enabled: !!process.env.GEMINI_API_KEY,
      apiKey: process.env.GEMINI_API_KEY,
      model: 'gemini-1.5-flash',
      maxTokens: 500
    }
  },

  // Default provider priority
  DEFAULT_PROVIDER: process.env.DEFAULT_LLM_PROVIDER || 'CLAUDE',

  // Rate limiting
  RATE_LIMIT: {
    windowMs: 60000, // 1 minute
    maxRequests: 30
  },

  DEBUG: process.env.DEBUG === 'true'
};

// ==========================================
// Middleware
// ==========================================

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  if (CONFIG.DEBUG) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  }
  next();
});

// Simple rate limiting (in-memory)
const rateLimitMap = new Map();

function rateLimit(req, res, next) {
  const clientId = req.ip || req.connection.remoteAddress;
  const now = Date.now();

  if (!rateLimitMap.has(clientId)) {
    rateLimitMap.set(clientId, []);
  }

  const requests = rateLimitMap.get(clientId);
  const recentRequests = requests.filter(time => now - time < CONFIG.RATE_LIMIT.windowMs);

  if (recentRequests.length >= CONFIG.RATE_LIMIT.maxRequests) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      retryAfter: Math.ceil(CONFIG.RATE_LIMIT.windowMs / 1000)
    });
  }

  recentRequests.push(now);
  rateLimitMap.set(clientId, recentRequests);
  next();
}

app.use('/api/v1/qa/think', rateLimit);

// ==========================================
// LLM Clients
// ==========================================

class LLMClient {
  constructor(provider) {
    this.provider = provider;
  }

  async query(prompt, options = {}) {
    throw new Error('Must implement query method');
  }
}

class ClaudeClient extends LLMClient {
  constructor() {
    super('CLAUDE');
    this.client = new Anthropic({
      apiKey: CONFIG.LLM_PROVIDERS.CLAUDE.apiKey
    });
  }

  async query(prompt, options = {}) {
    try {
      const message = await this.client.messages.create({
        model: CONFIG.LLM_PROVIDERS.CLAUDE.model,
        max_tokens: options.maxTokens || CONFIG.LLM_PROVIDERS.CLAUDE.maxTokens,
        messages: [{
          role: 'user',
          content: prompt
        }],
        temperature: options.temperature || 0.3
      });

      return message.content[0].text.trim();
    } catch (error) {
      console.error('Claude API error:', error.message);
      throw new Error(`Claude API error: ${error.message}`);
    }
  }
}

class GeminiClient extends LLMClient {
  constructor() {
    super('GEMINI');
    this.client = new GoogleGenerativeAI(CONFIG.LLM_PROVIDERS.GEMINI.apiKey);
  }

  async query(prompt, options = {}) {
    try {
      const model = this.client.getGenerativeModel({
        model: CONFIG.LLM_PROVIDERS.GEMINI.model
      });

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: options.maxTokens || CONFIG.LLM_PROVIDERS.GEMINI.maxTokens,
          temperature: options.temperature || 0.3
        }
      });

      return result.response.text().trim();
    } catch (error) {
      console.error('Gemini API error:', error.message);
      throw new Error(`Gemini API error: ${error.message}`);
    }
  }
}

// ==========================================
// LLM Provider Factory
// ==========================================

class LLMProviderFactory {
  static getClient(providerName = null) {
    const provider = providerName || CONFIG.DEFAULT_PROVIDER;

    switch (provider.toUpperCase()) {
      case 'CLAUDE':
        if (!CONFIG.LLM_PROVIDERS.CLAUDE.enabled) {
          throw new Error('Claude API key not configured');
        }
        return new ClaudeClient();

      case 'GEMINI':
        if (!CONFIG.LLM_PROVIDERS.GEMINI.enabled) {
          throw new Error('Gemini API key not configured');
        }
        return new GeminiClient();

      default:
        // Try to find any available provider
        if (CONFIG.LLM_PROVIDERS.CLAUDE.enabled) {
          return new ClaudeClient();
        }
        if (CONFIG.LLM_PROVIDERS.GEMINI.enabled) {
          return new GeminiClient();
        }
        throw new Error('No LLM providers configured');
    }
  }
}

// ==========================================
// Task Strategy Handlers
// ==========================================

class TaskStrategy {
  constructor(taskData) {
    this.taskData = taskData;
  }

  buildPrompt(query, context) {
    throw new Error('Must implement buildPrompt method');
  }

  parseResponse(llmResponse) {
    throw new Error('Must implement parseResponse method');
  }

  extractJSON(text) {
    // Try to extract JSON from response
    const jsonMatch = text.match(/\{[^{}]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (e) {
        // Not valid JSON, continue
      }
    }
    return null;
  }
}

class TextInputStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    const task = this.taskData.task;

    return `You are filling out a form field. Provide a realistic answer.

FIELD LABEL: ${task.label || 'Not provided'}
PLACEHOLDER: ${task.placeholder || 'None'}
CONTEXT: ${task.context || 'None'}

INSTRUCTIONS:
- Provide a realistic value that a typical user would enter
- Keep it concise and appropriate
- If it's an email, use a realistic email format
- If it's a name, use a common name
- If it's a phone number, use a valid format
- Respond with ONLY a JSON object in this exact format: {"answer": "your value here"}
- Do not include any explanation or additional text

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json && json.answer) {
      return { answer: json.answer };
    }

    // Fallback: try to extract plain text
    const cleaned = llmResponse.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '').trim();
    return { answer: cleaned || 'Sample Input' };
  }
}

class MultipleChoiceStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    const task = this.taskData.task;

    const optionsText = task.options
      .map((opt, i) => `  ${i}. ${opt.text || opt.label || opt.value}`)
      .join('\n');

    return `You are taking a quiz or assessment. Select the best answer.

QUESTION: ${task.question || 'Not provided'}
CONTEXT: ${task.context || 'None'}

OPTIONS:
${optionsText}

INSTRUCTIONS:
- Choose the index (0-${task.options.length - 1}) of the best answer
- Use your knowledge to determine the correct answer
- If uncertain, make an educated guess
- Respond with ONLY a JSON object in this exact format: {"index": 0}
- Do not include any explanation or additional text

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json && typeof json.index === 'number') {
      return { index: json.index };
    }

    // Try to extract a number
    const numberMatch = llmResponse.match(/\d+/);
    if (numberMatch) {
      return { index: parseInt(numberMatch[0]) };
    }

    return { index: 0 }; // Default to first option
  }
}

class CheckboxGroupStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    const task = this.taskData.task;

    const optionsText = task.options
      .map((opt, i) => `  ${i}. ${opt.label || opt.value}`)
      .join('\n');

    return `You are selecting checkboxes for a form or quiz.

QUESTION: ${task.question || 'Not provided'}
CONTEXT: ${task.context || 'None'}

OPTIONS:
${optionsText}

INSTRUCTIONS:
- Select ALL indices that should be checked
- Multiple selections are allowed
- Use your knowledge to determine correct answers
- Respond with ONLY a JSON object in this exact format: {"indices": "0,2,3"}
- The indices should be comma-separated numbers (e.g., "1,3" or "0,2,4")
- Do not include any explanation or additional text

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json && json.indices) {
      return { indices: json.indices };
    }

    // Try to extract comma-separated numbers
    const numbers = llmResponse.match(/\d+/g);
    if (numbers && numbers.length > 0) {
      return { indices: numbers.join(',') };
    }

    return { indices: '0' }; // Default to first option
  }
}

class DragDropSortStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    const task = this.taskData.task;

    const itemsText = task.items
      .map((item, i) => `  ${i}. ${item.text || item.id}`)
      .join('\n');

    return `You are sorting items into the correct order.

TASK: ${task.question || 'Sort these items'}
CONTEXT: ${task.context || 'None'}

CURRENT ORDER:
${itemsText}

INSTRUCTIONS:
- Determine the correct logical order for these items
- Respond with the indices in their new order
- For example, if the correct order is items 2, 0, 1, 3, respond: {"order": "2,0,1,3"}
- The response must use the CURRENT indices (0-${task.items.length - 1})
- Respond with ONLY a JSON object in this exact format: {"order": "2,0,1,3"}
- Do not include any explanation or additional text

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json && json.order) {
      return { order: json.order };
    }

    // Try to extract comma-separated numbers
    const numbers = llmResponse.match(/\d+/g);
    if (numbers && numbers.length > 0) {
      return { order: numbers.join(',') };
    }

    // Default: return original order
    const defaultOrder = Array.from(
      { length: this.taskData.task.items.length },
      (_, i) => i
    ).join(',');

    return { order: defaultOrder };
  }
}

class TextAreaStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    const task = this.taskData.task;

    return `You are filling out a long-form text field.

FIELD LABEL: ${task.label || 'Not provided'}
CONTEXT: ${task.context || 'None'}
MAX LENGTH: ${task.maxLength > 0 ? `${task.maxLength} characters` : 'No limit'}

INSTRUCTIONS:
- Provide an appropriate response for this field
- Be concise but thorough
- Match the expected format based on the label and context
- ${task.maxLength > 0 ? `Keep response under ${task.maxLength} characters` : ''}
- Respond with ONLY a JSON object in this exact format: {"answer": "your text here"}
- Do not include any explanation or additional text outside the JSON

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json && json.answer) {
      return { answer: json.answer };
    }

    // Try to clean up the response
    let cleaned = llmResponse
      .replace(/^[{}"':,\s]+/, '')
      .replace(/[{}"':,\s]+$/, '')
      .trim();

    return { answer: cleaned || 'Sample response text.' };
  }
}

class CodeTaskStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    const task = this.taskData.task;

    return `You are solving a coding challenge.

CHALLENGE: ${task.question || 'Not provided'}
CONTEXT: ${task.context || 'None'}
LANGUAGE: ${task.language || 'javascript'}

INSTRUCTIONS:
- Write clean, working code that solves the challenge
- Use best practices for the specified language
- Do not include markdown code fences or formatting
- Respond with ONLY a JSON object in this exact format: {"answer": "your code here"}
- The code should be a single string with \\n for newlines
- Do not include any explanation or additional text

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json && json.answer) {
      return { answer: json.answer };
    }

    // Try to extract code (remove markdown fences if present)
    let code = llmResponse
      .replace(/```[\w]*\n?/g, '')
      .replace(/```$/g, '')
      .trim();

    return { answer: code || '// Code solution here' };
  }
}

class DefaultTaskStrategy extends TaskStrategy {
  buildPrompt(query, context) {
    return `You are helping complete an unknown task type.

QUERY: ${query}
CONTEXT: ${context}

INSTRUCTIONS:
- Provide the most appropriate response based on the query
- Be concise and direct
- Respond with ONLY a JSON object in this exact format: {"answer": "your response"}
- Do not include any explanation or additional text

Response:`;
  }

  parseResponse(llmResponse) {
    const json = this.extractJSON(llmResponse);
    if (json) {
      return json;
    }

    return { answer: llmResponse.trim() };
  }
}

// ==========================================
// Task Strategy Factory
// ==========================================

class TaskStrategyFactory {
  static create(taskData) {
    const taskType = taskData?.task?.type;

    switch (taskType) {
      case 'text_input':
        return new TextInputStrategy(taskData);
      case 'multiple_choice':
        return new MultipleChoiceStrategy(taskData);
      case 'checkbox_group':
        return new CheckboxGroupStrategy(taskData);
      case 'drag_drop_sort':
        return new DragDropSortStrategy(taskData);
      case 'text_area':
        return new TextAreaStrategy(taskData);
      case 'code_task':
        return new CodeTaskStrategy(taskData);
      default:
        return new DefaultTaskStrategy(taskData);
    }
  }
}

// ==========================================
// Main Think API Handler
// ==========================================

async function handleThinkRequest(req, res) {
  try {
    const { query, source, context } = req.body;

    // Validate request
    if (!query) {
      return res.status(400).json({
        error: 'Missing required field: query'
      });
    }

    if (CONFIG.DEBUG) {
      console.log('\n=== Think Request ===');
      console.log('Query:', query.substring(0, 100) + '...');
    }

    // Parse source data
    let taskData;
    try {
      taskData = typeof source === 'string' ? JSON.parse(source) : source;
    } catch (e) {
      taskData = { task: { type: 'unknown' } };
    }

    // Parse context data
    let contextData;
    try {
      contextData = typeof context === 'string' ? JSON.parse(context) : context;
    } catch (e) {
      contextData = {};
    }

    // Get appropriate strategy
    const strategy = TaskStrategyFactory.create(taskData);

    if (CONFIG.DEBUG) {
      console.log('Task Type:', taskData.task?.type || 'unknown');
      console.log('Strategy:', strategy.constructor.name);
    }

    // Build prompt
    const prompt = strategy.buildPrompt(query, contextData);

    if (CONFIG.DEBUG) {
      console.log('\n--- LLM Prompt ---');
      console.log(prompt);
    }

    // Query LLM
    const llmClient = LLMProviderFactory.getClient(req.query.provider);
    const llmResponse = await llmClient.query(prompt, {
      temperature: 0.3,
      maxTokens: 500
    });

    if (CONFIG.DEBUG) {
      console.log('\n--- LLM Response ---');
      console.log(llmResponse);
    }

    // Parse response
    const parsedResponse = strategy.parseResponse(llmResponse);

    if (CONFIG.DEBUG) {
      console.log('\n--- Parsed Response ---');
      console.log(JSON.stringify(parsedResponse, null, 2));
      console.log('===================\n');
    }

    // Return response
    res.json(parsedResponse);

  } catch (error) {
    console.error('Think API error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

// ==========================================
// Routes
// ==========================================

// Main think endpoint
app.post('/api/v1/qa/think', handleThinkRequest);

// Health check
app.get('/api/v1/qa/health', (req, res) => {
  const enabledProviders = Object.entries(CONFIG.LLM_PROVIDERS)
    .filter(([_, config]) => config.enabled)
    .map(([name, _]) => name);

  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    providers: enabledProviders,
    defaultProvider: CONFIG.DEFAULT_PROVIDER
  });
});

// Test endpoint for development
app.post('/api/v1/qa/test', async (req, res) => {
  try {
    const { prompt, provider } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Missing prompt' });
    }

    const llmClient = LLMProviderFactory.getClient(provider);
    const response = await llmClient.query(prompt);

    res.json({
      provider: llmClient.provider,
      response: response
    });
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

// ==========================================
// Error Handling
// ==========================================

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// ==========================================
// Server Startup
// ==========================================

function validateConfiguration() {
  const errors = [];

  // Check if at least one LLM provider is configured
  const hasProvider = Object.values(CONFIG.LLM_PROVIDERS).some(p => p.enabled);
  if (!hasProvider) {
    errors.push('No LLM providers configured. Set ANTHROPIC_API_KEY or GEMINI_API_KEY environment variable.');
  }

  // Check if default provider is available
  if (!CONFIG.LLM_PROVIDERS[CONFIG.DEFAULT_PROVIDER]?.enabled) {
    const available = Object.entries(CONFIG.LLM_PROVIDERS)
      .filter(([_, config]) => config.enabled)
      .map(([name, _]) => name);

    if (available.length > 0) {
      console.warn(`Warning: Default provider ${CONFIG.DEFAULT_PROVIDER} not available. Using ${available[0]} instead.`);
      CONFIG.DEFAULT_PROVIDER = available[0];
    }
  }

  return errors;
}

function startServer() {
  const errors = validateConfiguration();

  if (errors.length > 0) {
    console.error('Configuration errors:');
    errors.forEach(err => console.error(`  - ${err}`));
    process.exit(1);
  }

  app.listen(CONFIG.PORT, () => {
    console.log('\n🤖 QA Automation Think API Server');
    console.log('================================');
    console.log(`Server running on port ${CONFIG.PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Debug mode: ${CONFIG.DEBUG ? 'ON' : 'OFF'}`);
    console.log('\nEnabled LLM Providers:');

    Object.entries(CONFIG.LLM_PROVIDERS).forEach(([name, config]) => {
      if (config.enabled) {
        const isDefault = name === CONFIG.DEFAULT_PROVIDER ? ' (default)' : '';
        console.log(`  ✓ ${name}${isDefault} - ${config.model}`);
      }
    });

    console.log('\nEndpoints:');
    console.log(`  POST http://localhost:${CONFIG.PORT}/api/v1/qa/think`);
    console.log(`  GET  http://localhost:${CONFIG.PORT}/api/v1/qa/health`);
    console.log(`  POST http://localhost:${CONFIG.PORT}/api/v1/qa/test`);
    console.log('\n');
  });
}

// Start the server
if (require.main === module) {
  startServer();
}

module.exports = { app, CONFIG };
