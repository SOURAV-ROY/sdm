import { beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import CodePlayground from "../../.vitepress/theme/components/CodePlayground.vue";

describe("<CodePlayground /> Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders with default empty state", () => {
    const wrapper = mount(CodePlayground);

    expect(wrapper.find(".sdm-playground").exists()).toBe(true);
    expect(wrapper.find(".sdm-playground__title").text()).toContain(
      "Code Playground"
    );
    expect(wrapper.find(".sdm-playground__editor").exists()).toBe(true);
    expect(wrapper.find(".sdm-playground__output").exists()).toBe(true);
    expect(wrapper.find(".sdm-playground__run-btn").exists()).toBe(true);
  });

  it("renders with custom title and description", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        title: "My Custom Playground",
        description: "Test custom props",
      },
    });

    expect(wrapper.find(".sdm-playground__title").text()).toContain(
      "My Custom Playground"
    );
    expect(wrapper.find(".sdm-playground__desc").text()).toBe(
      "Test custom props"
    );
  });

  it("loads preset example by name", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "base62",
      },
    });

    expect(wrapper.find(".sdm-playground__title").text()).toContain(
      "Base62 Encoder/Decoder"
    );
    expect(wrapper.find(".sdm-playground__desc").text()).toContain(
      "Base62 strings"
    );

    const editor = wrapper.find(".sdm-playground__editor");
    expect(editor.element).toBeTruthy();
    const textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toContain("encodeBase62");
  });

  it("loads token-bucket preset", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "token-bucket",
      },
    });

    expect(wrapper.find(".sdm-playground__title").text()).toContain(
      "Token Bucket Algorithm"
    );

    const editor = wrapper.find(".sdm-playground__editor");
    const textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toContain("TokenBucket");
    expect(textarea.value).toContain("consume");
  });

  it("loads rate-limiter preset", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "rate-limiter",
      },
    });

    expect(wrapper.find(".sdm-playground__title").text()).toContain(
      "Sliding Window Rate Limiter"
    );

    const editor = wrapper.find(".sdm-playground__editor");
    const textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toContain("RateLimiter");
    expect(textarea.value).toContain("allow");
  });

  it("uses custom code prop instead of preset", () => {
    const customCode = "log('Custom code');";
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "base62",
        code: customCode,
      },
    });

    const editor = wrapper.find(".sdm-playground__editor");
    const textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toBe(customCode);
  });

  it("displays all preset buttons", () => {
    const wrapper = mount(CodePlayground);

    const presetBtns = wrapper.findAll(".sdm-playground__preset-btn");
    expect(presetBtns).toHaveLength(3);
    expect(presetBtns[0].text()).toContain("Base62");
    expect(presetBtns[1].text()).toContain("Token Bucket");
    expect(presetBtns[2].text()).toContain("Rate Limiter");
  });

  it("shows active preset button state", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "base62",
      },
    });

    const presetBtns = wrapper.findAll(".sdm-playground__preset-btn");
    expect(presetBtns[0].classes()).toContain("is-active");
  });

  it("displays action buttons (Format, Copy, Reset)", () => {
    const wrapper = mount(CodePlayground);

    const actionBtns = wrapper.findAll(".sdm-playground__action-btn");
    expect(actionBtns).toHaveLength(3);
    expect(actionBtns[0].text()).toContain("Format");
    expect(actionBtns[1].text().trim()).toBe("");
    expect(actionBtns[1].find("svg").exists()).toBe(true);
    expect(actionBtns[1].attributes("aria-label")).toBe("Copy code");
    expect(actionBtns[1].attributes("title")).toBe("Copy code");
    expect(actionBtns[2].text()).toContain("Reset");
  });

  it("runs code and displays output", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "log('Hello, World!');",
      },
    });

    // Trigger run via the exposed method
    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-playground__output").text()).toContain(
      "Hello, World!"
    );
  });

  it("runs code with object output", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "log({ name: 'test', value: 42 });",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-playground__output").text()).toContain(
      '"name": "test"'
    );
  });

  it("handles runtime errors gracefully", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "log('start'); throw new Error('Test error');",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    const outputText = wrapper.find(".sdm-playground__output").text();
    expect(outputText).toContain("start");
    expect(outputText).toContain("Test error");
    expect(wrapper.find(".sdm-playground__error-badge").exists()).toBe(true);
  });

  it("handles syntax errors gracefully", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "function { invalid syntax }",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-playground__error-badge").exists()).toBe(true);
    expect(wrapper.find(".sdm-playground__output").classes()).toContain(
      "has-error"
    );
  });

  it("resets code to initial value", async () => {
    const initialCode = "log('Initial code');";
    const wrapper = mount(CodePlayground, {
      props: {
        code: initialCode,
      },
    });

    // Modify the code
    const editor = wrapper.find(".sdm-playground__editor");
    await editor.setValue("log('Modified code');");
    await wrapper.vm.$nextTick();

    // Reset
    const vm = wrapper.vm as any;
    vm.resetCode();
    await wrapper.vm.$nextTick();

    const textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toBe(initialCode);
  });

  it("formats code by trimming and normalizing line endings", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "  log('test');  \r\n",
      },
    });

    const vm = wrapper.vm as any;
    vm.formatCode();
    await wrapper.vm.$nextTick();

    const editor = wrapper.find(".sdm-playground__editor");
    const textarea = editor.element as HTMLTextAreaElement;
    // Should normalize CRLF to LF and add trailing newline
    expect(textarea.value).not.toContain("\r\n");
  });

  it("switches between presets", async () => {
    const wrapper = mount(CodePlayground);

    const vm = wrapper.vm as any;

    // Load base62 preset
    vm.loadPreset("base62");
    await wrapper.vm.$nextTick();

    const editor = wrapper.find(".sdm-playground__editor");
    let textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toContain("encodeBase62");

    // Switch to token-bucket
    vm.loadPreset("token-bucket");
    await wrapper.vm.$nextTick();

    textarea = editor.element as HTMLTextAreaElement;
    expect(textarea.value).toContain("TokenBucket");
  });

  it("disables run button when code is empty", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "   ",
      },
    });

    const runBtn = wrapper.find(".sdm-playground__run-btn");
    expect(runBtn.attributes("disabled")).toBeDefined();
  });

  it("shows default placeholder when no code is provided", () => {
    const wrapper = mount(CodePlayground);

    const editor = wrapper.find(".sdm-playground__editor");
    expect(editor.attributes("placeholder")).toBe(
      "Enter your JavaScript code here..."
    );
  });

  it("applies editor height style", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        editorHeight: "400px",
      },
    });

    const editor = wrapper.find(".sdm-playground__editor");
    expect(editor.attributes("style")).toContain("400px");
  });

  it("has proper ARIA attributes for accessibility", () => {
    const wrapper = mount(CodePlayground, {
      props: {
        title: "Accessibility Test",
      },
    });

    const playground = wrapper.find(".sdm-playground");
    expect(playground.attributes("role")).toBe("region");
    expect(playground.attributes("aria-label")).toContain("Accessibility Test");

    const editor = wrapper.find(".sdm-playground__editor");
    expect(editor.attributes("aria-label")).toBe("Code editor");

    const output = wrapper.find(".sdm-playground__output");
    expect(output.attributes("aria-label")).toBe("Code output");
  });

  it("runs Base62 encoder example successfully", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "base62",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    const outputText = wrapper.find(".sdm-playground__output").text();
    expect(outputText).toContain("Base62 Encoder/Decoder");
    expect(outputText).toContain("0"); // encode(0) => 0
    expect(outputText).not.toContain("Error");
  });

  it("runs Token Bucket example successfully", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "token-bucket",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    const outputText = wrapper.find(".sdm-playground__output").text();
    expect(outputText).toContain("Token Bucket Algorithm");
    expect(outputText).not.toContain("Error");
  });

  it("runs Rate Limiter example successfully", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        preset: "rate-limiter",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    const outputText = wrapper.find(".sdm-playground__output").text();
    expect(outputText).toContain("Sliding Window Rate Limiter");
    expect(outputText).not.toContain("Error");
  });

  it("exposes methods via defineExpose", () => {
    const wrapper = mount(CodePlayground);
    const vm = wrapper.vm as any;

    expect(typeof vm.runCode).toBe("function");
    expect(typeof vm.resetCode).toBe("function");
    expect(typeof vm.formatCode).toBe("function");
    expect(typeof vm.copyCode).toBe("function");
    expect(typeof vm.loadPreset).toBe("function");
  });

  it("handles code with multiple log calls", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: `
          log('First');
          log('Second');
          log('Third');
        `,
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    const outputText = wrapper.find(".sdm-playground__output").text();
    expect(outputText).toContain("First");
    expect(outputText).toContain("Second");
    expect(outputText).toContain("Third");
  });

  it("handles code with no output", async () => {
    const wrapper = mount(CodePlayground, {
      props: {
        code: "const x = 42;",
      },
    });

    const vm = wrapper.vm as any;
    await vm.runCode();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-playground__output").text()).toContain(
      "No output"
    );
  });
});
