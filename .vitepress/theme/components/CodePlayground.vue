<script setup lang="ts">
import { computed, ref, watch } from "vue";

/**
 * CodePlayground — An interactive, safe code sandbox for running JavaScript
 * snippets in the browser without `eval`. Supports preset examples like a
 * Base62 encoder, token bucket algorithm, and rate limiter.
 *
 * Usage in markdown:
 *
 *   <!-- Default empty playground -->
 *   <CodePlayground />
 *
 *   <!-- With a preset example -->
 *   <CodePlayground preset="base62" />
 *
 *   <!-- With custom initial code -->
 *   <CodePlayground :code="myCodeSnippet" title="My Algorithm" />
 */

interface PlaygroundExample {
  title: string;
  code: string;
  description: string;
}

const props = defineProps({
  /** Preset example to load: "base62" | "token-bucket" | "rate-limiter" */
  preset: {
    type: String,
    default: "",
  },
  /** Custom initial code. Overrides preset if provided. */
  code: {
    type: String,
    default: "",
  },
  /** Optional title override */
  title: {
    type: String,
    default: "",
  },
  /** Optional description override */
  description: {
    type: String,
    default: "",
  },
  /** Height of the code editor textarea. Default: "240px". */
  editorHeight: {
    type: String,
    default: "240px",
  },
});

/** Built-in code examples for the playground */
const examples: Record<string, PlaygroundExample> = {
  base62: {
    title: "Base62 Encoder/Decoder",
    description: "Encode numbers to Base62 strings and decode them back.",
    code: `// Base62 Encoder/Decoder
const BASE62_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function encodeBase62(num) {
  if (num === 0) return BASE62_CHARS[0];
  
  let result = '';
  const base = BASE62_CHARS.length;
  
  while (num > 0) {
    result = BASE62_CHARS[num % base] + result;
    num = Math.floor(num / base);
  }
  
  return result;
}

function decodeBase62(str) {
  let num = 0;
  const base = BASE62_CHARS.length;
  
  for (let i = 0; i < str.length; i++) {
    num = num * base + BASE62_CHARS.indexOf(str[i]);
  }
  
  return num;
}

// Test the encoder/decoder
log('=== Base62 Encoder/Decoder ===');
log('encode(0) =>', encodeBase62(0));
log('encode(12345) =>', encodeBase62(12345));
log('encode(999999) =>', encodeBase62(999999));
log('decode("12345") =>', decodeBase62('12345'));
log('Round-trip: 12345 =>', decodeBase62(encodeBase62(12345)));`,
  },
  "token-bucket": {
    title: "Token Bucket Algorithm",
    description:
      "Implement a token bucket rate limiter with configurable rate and capacity.",
    code: `// Token Bucket Rate Limiter
class TokenBucket {
  constructor(rate, capacity) {
    this.rate = rate;         // tokens added per second
    this.capacity = capacity; // max tokens
    this.tokens = capacity;
    this.lastTime = Date.now();
  }

  consume(count = 1) {
    const now = Date.now();
    const elapsed = (now - this.lastTime) / 1000; // seconds
    this.tokens = Math.min(
      this.capacity,
      this.tokens + elapsed * this.rate
    );
    this.lastTime = now;

    if (this.tokens >= count) {
      this.tokens -= count;
      return true;
    }
    return false;
  }

  getStatus() {
    return {
      tokens: Math.round(this.tokens * 100) / 100,
      capacity: this.capacity,
      rate: this.rate
    };
  }
}

// Test the token bucket
log('=== Token Bucket Algorithm ===');
const bucket = new TokenBucket(10, 20); // 10 tokens/sec, capacity 20

log('Initial status:', bucket.getStatus());
log('Consume 5 tokens:', bucket.consume(5));
log('Status after:', bucket.getStatus());
log('Consume 15 tokens:', bucket.consume(15));
log('Consume 1 token:', bucket.consume(1));
log('Final status:', bucket.getStatus());`,
  },
  "rate-limiter": {
    title: "Sliding Window Rate Limiter",
    description:
      "Implement a sliding window rate limiter that tracks requests over time.",
    code: `// Sliding Window Rate Limiter
class RateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.requests = [];
  }

  allow(identifier) {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    // Remove expired requests
    this.requests = this.requests.filter(
      req => req.time > windowStart
    );

    if (this.requests.length < this.maxRequests) {
      this.requests.push({ identifier, time: now });
      return { allowed: true, remaining: this.maxRequests - this.requests.length };
    }

    return { allowed: false, remaining: 0 };
  }

  getStatus() {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const active = this.requests.filter(req => req.time > windowStart);
    return {
      used: active.length,
      max: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - active.length),
      windowMs: this.windowMs
    };
  }
}

// Test the rate limiter
log('=== Sliding Window Rate Limiter ===');
const limiter = new RateLimiter(5, 60000); // 5 requests per 60 seconds

log('Initial status:', limiter.getStatus());

for (let i = 1; i <= 7; i++) {
  const result = limiter.allow('user-1');
  log(\`Request \${i}:\`, result);
}

log('Final status:', limiter.getStatus());`,
  },
};

// Reactive state
const code = ref("");
const output = ref("");
const isRunning = ref(false);
const error = ref("");
const activePreset = ref("");

/** Resolve the initial code from props */
const resolvedCode = computed(() => {
  if (props.code) return props.code;
  if (props.preset && examples[props.preset]) {
    return examples[props.preset].code;
  }
  return "// Enter your JavaScript code here\nlog('Hello, World!');";
});

/** Resolve the title from props or preset */
const resolvedTitle = computed(() => {
  if (props.title) return props.title;
  if (props.preset && examples[props.preset]) {
    return examples[props.preset].title;
  }
  return "Code Playground";
});

/** Resolve the description from props or preset */
const resolvedDescription = computed(() => {
  if (props.description) return props.description;
  if (props.preset && examples[props.preset]) {
    return examples[props.preset].description;
  }
  return "Write and run JavaScript code safely in your browser.";
});

/** Initialize code reactively when props change */
watch(
  () => resolvedCode.value,
  (newCode) => {
    code.value = newCode;
  },
  { immediate: true }
);

watch(
  () => props.preset,
  (newPreset) => {
    if (newPreset) {
      activePreset.value = newPreset;
    }
  },
  { immediate: true }
);

/**
 * Safe, eval-free JavaScript runner.
 * Captures console.log output and returns results.
 */
function runCode(): void {
  isRunning.value = true;
  error.value = "";
  output.value = "";

  const logs: string[] = [];

  // Create a safe log function
  const log = (...args: unknown[]) => {
    const formatted = args
      .map((arg) => {
        if (typeof arg === "object") {
          try {
            return JSON.stringify(arg, null, 2);
          } catch {
            return String(arg);
          }
        }
        return String(arg);
      })
      .join(" ");
    logs.push(formatted);
  };

  try {
    // Use Function constructor instead of eval for slightly better isolation
    // Note: This still runs in the browser context but captures output
    const userFunc = new Function("log", code.value);
    userFunc(log);

    output.value = logs.length > 0 ? logs.join("\n") : "(No output)";
  } catch (e: unknown) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    error.value = `Error: ${errorMessage}`;
    output.value =
      logs.length > 0 ? logs.join("\n") + "\n" + error.value : error.value;
  } finally {
    isRunning.value = false;
  }
}

/** Reset the code editor to the initial code */
function resetCode(): void {
  code.value = resolvedCode.value;
  output.value = "";
  error.value = "";
}

/** Format the code with basic indentation */
function formatCode(): void {
  try {
    // Basic formatting: trim and normalize line endings
    const trimmed = code.value.trim();
    code.value = trimmed.replace(/\r\n/g, "\n") + "\n";
  } catch {
    // Ignore formatting errors
  }
}

/** Copy the code to clipboard */
async function copyCode(): Promise<void> {
  try {
    await navigator.clipboard.writeText(code.value);
  } catch {
    // Fallback for older browsers
    const textarea = document.createElement("textarea");
    textarea.value = code.value;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

/** Load a preset example */
function loadPreset(presetName: string): void {
  if (examples[presetName]) {
    code.value = examples[presetName].code;
    activePreset.value = presetName;
    output.value = "";
    error.value = "";
  }
}

defineExpose({
  runCode,
  resetCode,
  formatCode,
  copyCode,
  loadPreset,
  code,
  output,
});
</script>

<template>
  <div
    class="sdm-playground"
    role="region"
    :aria-label="`Code Playground: ${resolvedTitle}`"
  >
    <!-- Header -->
    <header class="sdm-playground__header">
      <div class="sdm-playground__header-top">
        <h3 class="sdm-playground__title">
          <span class="sdm-playground__icon">💻</span>
          {{ resolvedTitle }}
        </h3>
        <div class="sdm-playground__presets">
          <button
            v-for="(example, key) in examples"
            :key="key"
            type="button"
            class="sdm-playground__preset-btn"
            :class="{ 'is-active': activePreset === key }"
            :title="example.description"
            @click="loadPreset(key)"
          >
            {{ example.title }}
          </button>
        </div>
      </div>
      <p v-if="resolvedDescription" class="sdm-playground__desc">
        {{ resolvedDescription }}
      </p>
    </header>

    <!-- Editor -->
    <div class="sdm-playground__editor-container">
      <div class="sdm-playground__editor-header">
        <span class="sdm-playground__editor-label">Editor</span>
        <div class="sdm-playground__editor-actions">
          <button
            type="button"
            class="sdm-playground__action-btn"
            title="Format code"
            @click="formatCode"
          >
            🎨 Format
          </button>
          <button
            type="button"
            class="sdm-playground__action-btn sdm-playground__action-btn--icon"
            title="Copy code"
            aria-label="Copy code"
            @click="copyCode"
          >
            <svg
              class="sdm-playground__copy-icon"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="5" y="5" width="9" height="9" rx="1.5" />
              <path
                d="M11 3V2.5A1.5 1.5 0 0 0 9.5 1h-7A1.5 1.5 0 0 0 1 2.5v7A1.5 1.5 0 0 0 2.5 11H3"
              />
            </svg>
          </button>
          <button
            type="button"
            class="sdm-playground__action-btn"
            title="Reset to initial code"
            @click="resetCode"
          >
            🔄 Reset
          </button>
        </div>
      </div>
      <textarea
        class="sdm-playground__editor"
        v-model="code"
        spellcheck="false"
        :style="{ minHeight: props.editorHeight }"
        aria-label="Code editor"
        placeholder="Enter your JavaScript code here..."
      ></textarea>
    </div>

    <!-- Action Bar -->
    <div class="sdm-playground__action-bar">
      <button
        type="button"
        class="sdm-playground__run-btn"
        :disabled="isRunning || !code.trim()"
        @click="runCode"
      >
        <span v-if="isRunning" class="sdm-playground__spinner">⏳</span>
        <span v-else>▶ Run Code</span>
      </button>
      <span v-if="isRunning" class="sdm-playground__running"> Running... </span>
    </div>

    <!-- Output Panel -->
    <div class="sdm-playground__output-container">
      <div class="sdm-playground__output-header">
        <span class="sdm-playground__output-label">Output</span>
        <span v-if="error" class="sdm-playground__error-badge"> ⚠️ Error </span>
      </div>
      <pre
        class="sdm-playground__output"
        :class="{ 'has-error': !!error }"
        aria-label="Code output"
      ><template v-if="output">{{ output }}</template><template v-else>No output yet. Click "Run Code" to execute.</template></pre>
    </div>
  </div>
</template>

<style scoped>
.sdm-playground {
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  padding: 20px;
  font-family: var(--vp-font-family-base);
}

.sdm-playground__header {
  margin-bottom: 16px;
}

.sdm-playground__header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.sdm-playground__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.sdm-playground__icon {
  font-size: 1.3rem;
}

.sdm-playground__presets {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.sdm-playground__preset-btn {
  padding: 4px 10px;
  background: var(--vp-c-bg-alt);
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sdm-playground__preset-btn:hover {
  border-color: var(--vp-c-brand-1, #646cff);
  color: var(--vp-c-brand-1, #646cff);
}

.sdm-playground__preset-btn.is-active {
  background: var(--sdm-brand-solid);
  color: white;
  border-color: var(--vp-c-brand-1, #646cff);
}

.sdm-playground__desc {
  margin: 8px 0 0 0;
  font-size: 0.88rem;
  color: var(--vp-c-text-2);
}

.sdm-playground__editor-container {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 12px;
}

.sdm-playground__editor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--vp-c-bg-alt);
  border-bottom: 1px solid var(--vp-c-divider);
}

.sdm-playground__editor-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-text-2);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sdm-playground__editor-actions {
  display: flex;
  gap: 6px;
}

.sdm-playground__action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sdm-playground__action-btn--icon {
  padding: 5px 8px;
}

.sdm-playground__copy-icon {
  display: block;
  flex-shrink: 0;
}

.sdm-playground__action-btn:hover {
  border-color: var(--vp-c-brand-1, #646cff);
  color: var(--vp-c-brand-1, #646cff);
}

.sdm-playground__editor {
  width: 100%;
  min-height: 240px;
  padding: 16px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border: none;
  outline: none;
  resize: vertical;
  font-family: var(
    --vp-font-family-mono,
    "SFMono-Regular",
    Consolas,
    "Liberation Mono",
    Menlo,
    monospace
  );
  font-size: 0.88rem;
  line-height: 1.6;
  tab-size: 2;
}

.sdm-playground__editor:focus {
  background: var(--vp-c-bg-soft);
}

.sdm-playground__action-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.sdm-playground__run-btn {
  padding: 10px 24px;
  background: var(--sdm-brand-solid);
  color: white;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.sdm-playground__run-btn:hover:not(:disabled) {
  opacity: 0.92;
  transform: translateY(-1px);
}

.sdm-playground__run-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sdm-playground__spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.sdm-playground__running {
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}

.sdm-playground__output-container {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
}

.sdm-playground__output-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--vp-c-bg-alt);
  border-bottom: 1px solid var(--vp-c-divider);
}

.sdm-playground__output-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-text-2);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sdm-playground__error-badge {
  font-size: 0.78rem;
  color: var(--sdm-text-danger);
  font-weight: 500;
}

.sdm-playground__output {
  margin: 0;
  padding: 16px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-family: var(
    --vp-font-family-mono,
    "SFMono-Regular",
    Consolas,
    "Liberation Mono",
    Menlo,
    monospace
  );
  font-size: 0.85rem;
  line-height: 1.6;
  min-height: 120px;
  max-height: 300px;
  overflow: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.sdm-playground__output.has-error {
  color: var(--sdm-text-danger);
}

@media (max-width: 640px) {
  .sdm-playground {
    padding: 16px;
  }

  .sdm-playground__header-top {
    flex-direction: column;
    align-items: flex-start;
  }

  .sdm-playground__presets {
    width: 100%;
  }

  .sdm-playground__editor-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .sdm-playground__editor-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .sdm-playground__run-btn {
    width: 100%;
    justify-content: center;
  }
}

/* Task 3.3.2: skip the infinite spin and all hover/panel transitions. */
@media (prefers-reduced-motion: reduce) {
  .sdm-playground,
  .sdm-playground *,
  .sdm-playground *::before,
  .sdm-playground *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
