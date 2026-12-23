async page => {
  const currentOrigin = /^https?:\/\//.test(page.url()) ? new URL(page.url()).origin : "";
  const baseUrl = (
    globalThis.process?.env?.CLASS_LAB_BASE_URL
    || currentOrigin
    || "http://127.0.0.1:18765"
  ).replace(/\/+$/, "");
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const browserErrors = [];
  const expectedHttpErrorPattern = /Failed to load resource: the server responded with a status of (413|429|504)/;
  page.on("pageerror", error => browserErrors.push(`pageerror: ${error.message}`));
  page.on("console", message => {
    if (
      message.type() === "error"
      && !expectedHttpErrorPattern.test(message.text())
    ) {
      browserErrors.push(`console: ${message.text()}`);
    }
  });

  let healthAsrConfigured = true;
  let transcribeMode = "success";
  const transcribeRequests = [];
  const askRequests = [];

  await page.route("**/api/health", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        aiConfigured: true,
        asrConfigured: healthAsrConfigured,
        asrMaxSeconds: 120,
      }),
    });
  });
  await page.route("**/api/ai/transcribe", async route => {
    const request = route.request();
    const body = request.postDataBuffer();
    transcribeRequests.push({
      contentType: request.headers()["content-type"] || "",
      size: body?.length || 0,
      magic: body?.length
        ? `${body.subarray(0, 4).toString("ascii")}-${body.subarray(8, 12).toString("ascii")}`
        : "",
      depth: body?.length ? body.length : 0,
    });
    if (transcribeMode === "too-large") {
      await route.fulfill({
        status: 413,
        contentType: "application/json",
        body: JSON.stringify({ error: "录音文件不能超过 8 MB" }),
      });
      return;
    }
    if (transcribeMode === "busy") {
      await route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({ error: "语音识别服务当前繁忙，请稍后再试" }),
      });
      return;
    }
    if (transcribeMode === "timeout") {
      await route.fulfill({
        status: 504,
        contentType: "application/json",
        body: JSON.stringify({ error: "语音识别超时，请缩短录音后重试" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        text: "请解释 PCA 主成分与方差解释率",
        durationMs: 800,
      }),
    });
  });
  await page.route("**/api/ai/ask", async route => {
    askRequests.push(JSON.parse(route.request().postData() || "{}"));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        answer: "PCA 通过正交变换把相关特征转为少数主成分。",
        model: "mock-deepseek",
      }),
    });
  });

  await page.addInitScript(() => {
    const mock = window.__voiceMock = {
      calls: 0,
      trackStops: 0,
      audioContexts: 0,
      audioCloses: 0,
      deny: false,
      track: null,
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        async getUserMedia() {
          mock.calls += 1;
          if (mock.deny) {
            throw new DOMException("Permission denied", "NotAllowedError");
          }
          const track = {
            stopped: false,
            stop() {
              if (this.stopped) return;
              this.stopped = true;
              mock.trackStops += 1;
            },
          };
          mock.track = track;
          return {
            getAudioTracks: () => [track],
            getTracks: () => [track],
          };
        },
      },
    });

    class MockAudioNode {
      constructor(kind) {
        this.kind = kind;
        this.gain = { value: 1 };
      }

      connect() {}

      disconnect() {}
    }

    class MockAudioWorkletNode {
      constructor() {
        this.port = {
          onmessage: null,
          postMessage: message => {
            if (message?.type !== "flush") return;
            const samples = new Float32Array(1600);
            for (let i = 0; i < samples.length; i += 1) {
              samples[i] = Math.sin((2 * Math.PI * 220 * i) / 16000) * 0.16;
            }
            this.port.onmessage?.({ data: { type: "chunk", samples } });
            this.port.onmessage?.({
              data: { type: "ack", event: "flushed", status: "flushed" },
            });
          },
        };
      }

      connect() {}

      disconnect() {}
    }

    class MockAudioContext {
      constructor() {
        mock.audioContexts += 1;
        this.sampleRate = 16000;
        this.state = "suspended";
        this.destination = {};
        this.audioWorklet = { addModule: async () => {} };
      }

      async resume() {
        this.state = "running";
      }

      createMediaStreamSource() {
        return new MockAudioNode("source");
      }

      createGain() {
        return new MockAudioNode("gain");
      }

      async close() {
        mock.audioCloses += 1;
        this.state = "closed";
      }
    }

    window.AudioContext = MockAudioContext;
    window.webkitAudioContext = MockAudioContext;
    window.AudioWorkletNode = MockAudioWorkletNode;
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("#open-ai-button").click();
  await page.locator("#ai-drawer.is-open").waitFor();
  await page.waitForFunction(() =>
    document.querySelector("#ai-config-status")?.textContent.includes("在线")
  );

  const initial = await page.evaluate(() => {
    const button = document.querySelector("#ai-voice-button");
    const submit = document.querySelector("#ai-submit-button");
    const status = document.querySelector("#ai-voice-status");
    return {
      buttonDisabled: button.disabled,
      submitDisabled: submit.disabled,
      pressed: button.getAttribute("aria-pressed"),
      statusState: status.dataset.state,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  assert(!initial.buttonDisabled, "Configured ASR should leave the voice button enabled");
  assert(!initial.submitDisabled, "Text submission should be enabled before recording");
  assert(initial.pressed === "false", "Voice button should start unpressed");
  assert(initial.statusState === "idle", `Unexpected initial voice state: ${initial.statusState}`);
  assert(!initial.overflow, "The 390px drawer overflowed before recording");

  await page.locator("#ai-voice-button").click();
  await page.waitForFunction(() =>
    document.querySelector("#ai-voice-status")?.dataset.state === "recording"
  );
  const recording = await page.evaluate(() => {
    const button = document.querySelector("#ai-voice-button");
    const submit = document.querySelector("#ai-submit-button");
    const status = document.querySelector("#ai-voice-status");
    return {
      pressed: button.getAttribute("aria-pressed"),
      buttonLabel: button.getAttribute("aria-label"),
      buttonDisabled: button.disabled,
      submitDisabled: submit.disabled,
      status: status.textContent,
    };
  });
  assert(recording.pressed === "true", "Recording state did not set aria-pressed");
  assert(recording.buttonLabel.includes("停止录音"), "Recording button label did not change");
  assert(!recording.buttonDisabled, "Users must be able to stop an active recording");
  assert(recording.submitDisabled, "Question submission should be disabled while recording");
  assert(recording.status.includes("正在录音"), "Recording status was not announced");

  await page.waitForTimeout(300);
  await page.locator("#ai-voice-button").click();
  await page.waitForFunction(() =>
    document.querySelector("#ai-voice-status")?.dataset.state === "success"
  );

  const transcribed = await page.evaluate(() => {
    const status = document.querySelector("#ai-voice-status");
    const button = document.querySelector("#ai-voice-button");
    const submit = document.querySelector("#ai-submit-button");
    return {
      text: document.querySelector("#ai-question").value,
      statusState: status.dataset.state,
      statusText: status.textContent,
      buttonDisabled: button.disabled,
      submitDisabled: submit.disabled,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      focused: document.activeElement === document.querySelector("#ai-question"),
    };
  });

  assert(transcribed.text === "请解释 PCA 主成分与方差解释率", `Unexpected transcript: ${transcribed.text}`);
  assert(transcribed.statusState === "success", "Transcription success state was not shown");
  assert(transcribed.statusText.includes("请检查"), "Success message did not ask the user to review the transcript");
  assert(!transcribed.buttonDisabled, "Voice button should be reusable after transcription");
  assert(!transcribed.submitDisabled, "Edited transcript should be submittable");
  assert(!transcribed.overflow, "Voice status caused horizontal overflow at 390px");
  assert(transcribed.focused, "Transcription did not focus the editable field");
  assert(transcribeRequests.length === 1, "Stopping should upload exactly one recording");
  assert(transcribeRequests[0].contentType === "audio/wav", `Unexpected upload type: ${transcribeRequests[0].contentType}`);
  assert(transcribeRequests[0].magic === "RIFF-WAVE", "Upload body is not a WAV file");
  assert(transcribeRequests[0].size > 3200, "Uploaded WAV did not contain captured PCM samples");
  assert(askRequests.length === 0, "Transcription must not automatically submit a question");

  const editedQuestion = "请用两个生活例子解释 PCA，并说明方差解释率。";
  await page.locator("#ai-question").fill(editedQuestion);
  await page.locator("#ai-submit-button").click();
  await page.locator(".ai-message:not(.is-user) .ai-message-content").waitFor({ timeout: 5000 });
  assert(askRequests.length === 1, "Edited transcript was not submitted once");
  assert(askRequests[0].question === editedQuestion, "Submitted question did not use the user's edit");

  await page.waitForFunction(() => !document.querySelector("#ai-submit-button").disabled);
  const beforeCloseRecording = await page.evaluate(() => ({
    calls: window.__voiceMock.calls,
    closes: window.__voiceMock.audioCloses,
  }));
  await page.locator("#ai-voice-button").click();
  await page.waitForFunction(() =>
    document.querySelector("#ai-voice-status")?.dataset.state === "recording"
  );
  await page.locator("#close-ai-button").click();
  await page.waitForFunction(() =>
    !document.querySelector("#ai-drawer").classList.contains("is-open")
  );
  await page.waitForFunction(({ calls, closes }) =>
    window.__voiceMock.calls > calls && window.__voiceMock.audioCloses > closes,
  beforeCloseRecording);
  const closedWhileRecording = await page.evaluate(() => ({
    trackStopped: Boolean(window.__voiceMock.track?.stopped),
    trackStops: window.__voiceMock.trackStops,
    state: document.querySelector("#ai-voice-status")?.dataset.state,
  }));
  assert(closedWhileRecording.trackStopped, "Closing the drawer did not stop the microphone track");
  assert(closedWhileRecording.state === "idle", "Closing the drawer did not reset voice state");

  await page.locator("#open-ai-button").click();
  await page.locator("#ai-drawer.is-open").waitFor();
  await page.evaluate(() => {
    window.__voiceMock.deny = true;
  });
  await page.locator("#ai-voice-button").click();
  await page.waitForFunction(() =>
    document.querySelector("#ai-voice-status")?.dataset.state === "error"
  );
  const denied = await page.evaluate(() => ({
    text: document.querySelector("#ai-voice-status").textContent,
    buttonDisabled: document.querySelector("#ai-voice-button").disabled,
    submitDisabled: document.querySelector("#ai-submit-button").disabled,
    micCalls: window.__voiceMock.calls,
  }));
  assert(denied.text.includes("麦克风权限"), `Permission error was unclear: ${denied.text}`);
  assert(!denied.buttonDisabled, "Permission error should allow retrying the microphone");
  assert(!denied.submitDisabled, "Permission error should not block text questions");
  assert(denied.micCalls === beforeCloseRecording.calls + 2, "Permission attempt did not reach getUserMedia");

  await page.evaluate(() => {
    window.__voiceMock.deny = false;
  });
  const failureCases = [
    ["too-large", "413", "8 MB"],
    ["busy", "429", "繁忙"],
    ["timeout", "504", "超时"],
  ];
  const inputBeforeFailures = await page.locator("#ai-question").inputValue();
  for (const [mode, statusCode, expectedMessage] of failureCases) {
    transcribeMode = mode;
    await page.locator("#ai-voice-button").click();
    await page.waitForFunction(() =>
      document.querySelector("#ai-voice-status")?.dataset.state === "recording"
    );
    await page.locator("#ai-voice-button").click();
    await page.waitForFunction(() =>
      document.querySelector("#ai-voice-status")?.dataset.state === "error"
    );
    const failure = await page.evaluate(() => ({
      text: document.querySelector("#ai-voice-status").textContent,
      buttonDisabled: document.querySelector("#ai-voice-button").disabled,
      submitDisabled: document.querySelector("#ai-submit-button").disabled,
      field: document.querySelector("#ai-question").value,
    }));
    assert(failure.text.includes(expectedMessage), `HTTP ${statusCode} message was unclear: ${failure.text}`);
    assert(!failure.buttonDisabled, `HTTP ${statusCode} should allow recording again`);
    assert(!failure.submitDisabled, `HTTP ${statusCode} should allow text questions`);
    assert(failure.field === inputBeforeFailures, `HTTP ${statusCode} altered the existing input`);
  }

  const finalState = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    drawerOverflow: document.querySelector("#ai-drawer").scrollWidth > document.querySelector("#ai-drawer").clientWidth,
    trackStopped: Boolean(window.__voiceMock.track?.stopped),
  }));
  assert(!finalState.overflow && !finalState.drawerOverflow, "Voice controls overflowed the 390px viewport");
  assert(finalState.trackStopped, "Microphone track remained active after failed transcriptions");

  healthAsrConfigured = false;
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#open-ai-button").click();
  await page.locator("#ai-drawer.is-open").waitFor();
  await page.waitForFunction(() =>
    document.querySelector("#ai-voice-button")?.disabled
  );
  const unconfigured = await page.evaluate(() => ({
    text: document.querySelector("#ai-voice-status").textContent,
    disabled: document.querySelector("#ai-voice-button").disabled,
    submitDisabled: document.querySelector("#ai-submit-button").disabled,
  }));
  assert(unconfigured.disabled, "Unconfigured ASR should disable the voice button");
  assert(unconfigured.text.includes("尚未配置"), "Unconfigured ASR did not explain the limitation");
  assert(!unconfigured.submitDisabled, "Unconfigured ASR should leave text questions available");

  assert(
    browserErrors.length === 0,
    `Browser errors: ${browserErrors.join(" | ")}`,
  );
  return {
    ok: true,
    transcriptionUploads: transcribeRequests.length,
    successText: transcribed.text,
    submittedQuestion: askRequests[0]?.question,
    permissionDeniedMessage: denied.text,
    failureStatesChecked: failureCases.map(item => item[1]),
    unconfiguredState: unconfigured.text,
    browserErrors,
  };
}
