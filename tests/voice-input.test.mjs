import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

import {
  VOICE_MAX_SECONDS,
  VOICE_TARGET_SAMPLE_RATE,
  encodeWav,
  floatChunksToPcm16,
  formatVoiceTime,
  startVoiceRecording,
} from "../public/assets/js/voice-input.js";

function readAscii(bytes, offset, length) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

test("voice constants match the DeepSeek ASR target format", () => {
  assert.equal(VOICE_MAX_SECONDS, 120);
  assert.equal(VOICE_TARGET_SAMPLE_RATE, 16000);
});

test("encodeWav writes every standard 44-byte RIFF/WAVE field", () => {
  const pcm16 = Int16Array.from([0, 1, -1, 32767, -32768]);
  const wav = encodeWav(pcm16, 16000);
  assert.ok(wav instanceof Uint8Array);
  assert.equal(wav.byteLength, 44 + pcm16.byteLength);

  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(readAscii(wav, 0, 4), "RIFF");
  assert.equal(view.getUint32(4, true), wav.byteLength - 8);
  assert.equal(readAscii(wav, 8, 4), "WAVE");
  assert.equal(readAscii(wav, 12, 4), "fmt ");
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint32(28, true), 32000);
  assert.equal(view.getUint16(32, true), 2);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(readAscii(wav, 36, 4), "data");
  assert.equal(view.getUint32(40, true), pcm16.byteLength);

  for (let i = 0; i < pcm16.length; i += 1) {
    assert.equal(view.getInt16(44 + i * 2, true), pcm16[i]);
  }
});

test("encodeWav handles an empty recording", () => {
  const wav = encodeWav(new Int16Array(0), 16000);
  assert.equal(wav.byteLength, 44);
  const view = new DataView(wav.buffer);
  assert.equal(view.getUint32(4, true), 36);
  assert.equal(view.getUint32(40, true), 0);
});

test("downsampling merges chunks, averages anti-aliasing windows, and returns Int16Array", () => {
  const chunks = [
    Float32Array.from([1, -1, 1, -1, 0, 0]),
    Float32Array.from([0.5, 0.5, 0.5, -1, -1, -1]),
  ];
  const pcm16 = floatChunksToPcm16(chunks, 48000, 16000);

  assert.ok(pcm16 instanceof Int16Array);
  assert.equal(pcm16.length, 4);
  assert.deepEqual(Array.from(pcm16), [10923, -10923, 16384, -32768]);
});

test("downsampling preserves DC and converts full-scale samples without wraparound", () => {
  const input = new Float32Array(48000).fill(1);
  const pcm16 = floatChunksToPcm16([input], 48000, 16000);
  assert.equal(pcm16.length, 16000);
  assert.ok(pcm16.every((sample) => sample === 32767));

  const negative = floatChunksToPcm16([new Float32Array(300).fill(-1)], 48000, 16000);
  assert.ok(negative.every((sample) => sample === -32768));
});

test("16 kHz input keeps sample count and applies int16 clamping at the end", () => {
  const input = Float32Array.from([-2, -1, -0.5, 0, 0.5, 1, 2, Number.NaN]);
  const pcm16 = floatChunksToPcm16([input], 16000, 16000);
  assert.equal(pcm16.length, input.length);
  assert.deepEqual(Array.from(pcm16), [-32768, -32768, -16384, 0, 16384, 32767, 32767, 0]);
});

test("8 kHz upsampling linearly interpolates and reaches the requested duration", () => {
  const input = Float32Array.from([0, 0.25, 0.75, 1]);
  const pcm16 = floatChunksToPcm16([input], 8000, 16000);
  assert.equal(pcm16.length, 8);
  assert.equal(input.length / 8000, pcm16.length / 16000);
  assert.deepEqual(
    Array.from(pcm16),
    [0, 4096, 8192, 16384, 24576, 28672, 32767, 32767],
  );
});

test("resampling produces the expected end-to-end PCM duration", () => {
  const seconds = 2.5;
  const inputRate = 48000;
  const input = new Float32Array(Math.round(inputRate * seconds));
  const pcm16 = floatChunksToPcm16([input], inputRate, 16000);
  const durationMs = (pcm16.length * 1000) / 16000;
  assert.equal(durationMs, 2500);
  assert.equal(encodeWav(pcm16, 16000).byteLength, 44 + pcm16.byteLength);
});

test("downsampling stays within the 120-second service limit when truncated", () => {
  const pcm16 = new Int16Array(16000 * (120 + 5));
  const limited = pcm16.slice(0, 16000 * VOICE_MAX_SECONDS);
  const wav = encodeWav(limited, 16000);
  const view = new DataView(wav.buffer);
  assert.equal(limited.length, 1920000);
  assert.equal(view.getUint32(40, true), 3840000);
  assert.equal(view.getUint32(4, true), wav.byteLength - 8);
});

test("formatVoiceTime renders MM:SS safely", () => {
  assert.equal(formatVoiceTime(-1), "00:00");
  assert.equal(formatVoiceTime(0), "00:00");
  assert.equal(formatVoiceTime(9.99), "00:09");
  assert.equal(formatVoiceTime(60), "01:00");
  assert.equal(formatVoiceTime(120), "02:00");
  assert.equal(formatVoiceTime(3599), "59:59");
  assert.equal(formatVoiceTime(Number.NaN), "00:00");
});

test("AudioWorklet batches 4096-sample frames, flushes the tail, and acknowledges flush", () => {
  let registered = null;
  const sandbox = {
    AudioWorkletProcessor: class {
      constructor() {
        this.port = {
          posted: [],
          onmessage: null,
          postMessage(message, transfer) {
            this.posted.push({ message, transfer });
          },
        };
      }
    },
    registerProcessor(name, processorClass) {
      registered = { name, processorClass };
    },
  };

  const source = readFileSync(
    new URL("../public/assets/js/pcm-capture-worklet.js", import.meta.url),
    "utf8",
  );
  vm.runInNewContext(source, sandbox, { filename: "pcm-capture-worklet.js" });

  assert.equal(registered?.name, "class-lab-pcm-capture");
  const processor = new registered.processorClass();
  const input = Float32Array.from({ length: 4100 }, (_, index) => index / 4100);
  assert.equal(processor.process([[input]], [[new Float32Array(128)]]), true);

  assert.equal(processor.port.posted.length, 1);
  assert.equal(processor.port.posted[0].message.type, "chunk");
  assert.equal(processor.port.posted[0].message.samples.length, 4096);
  assert.equal(processor.port.posted[0].transfer.length, 1);

  processor.port.onmessage({ data: { type: "flush" } });
  assert.equal(processor.port.posted.length, 3);
  assert.equal(processor.port.posted[1].message.samples.length, 4);
  assert.deepEqual(
    Array.from(processor.port.posted[1].message.samples),
    Array.from(input.subarray(4096)),
  );
  assert.equal(processor.port.posted[2].message.type, "ack");
  assert.equal(processor.port.posted[2].message.event, "flushed");
});

test("startVoiceRecording captures chunks, flushes, releases hardware, and is idempotent", async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const calls = {
    constraints: [],
    moduleUrls: [],
    trackStops: 0,
    trackEndedEvents: 0,
    closeCount: 0,
    resumeCount: 0,
  };
  const nodes = [];

  class MockNode {
    constructor(kind) {
      this.kind = kind;
      this.connections = [];
      this.disconnectCalls = 0;
      nodes.push(this);
    }

    connect(destination) {
      this.connections.push(destination);
      return destination;
    }

    disconnect() {
      this.disconnectCalls += 1;
    }
  }

  class MockWorkletNode extends MockNode {
    constructor() {
      super("worklet");
      this.port = {
        onmessage: null,
        postMessage: (message) => {
          if (message.type !== "flush") return;
          this.port.onmessage({
            data: { type: "chunk", samples: new Float32Array(480).fill(0.25) },
          });
          this.port.onmessage({
            data: { type: "ack", event: "flushed", status: "flushed" },
          });
        },
      };
    }
  }

  class MockAudioContext {
    constructor(options) {
      this.requestedSampleRate = options?.sampleRate;
      this.sampleRate = 48000;
      this.state = "suspended";
      this.destination = { kind: "destination" };
      this.audioWorklet = {
        addModule: async (url) => {
          calls.moduleUrls.push(url);
        },
      };
      this.closed = false;
    }

    async resume() {
      calls.resumeCount += 1;
      this.state = "running";
    }

    createMediaStreamSource() {
      return new MockNode("source");
    }

    createGain() {
      const node = new MockNode("gain");
      node.gain = { value: 1 };
      return node;
    }

    async close() {
      calls.closeCount += 1;
      this.closed = true;
    }
  }

  const track = {
    listeners: new Map(),
    addEventListener(type, listener, options = {}) {
      this.listeners.set(type, { listener, once: Boolean(options.once) });
    },
    stop() {
      calls.trackStops += 1;
    },
    emitEnded() {
      const entry = this.listeners.get("ended");
      if (!entry) return;
      entry.listener();
      if (entry.once) this.listeners.delete("ended");
    },
  };
  const stream = {
    getAudioTracks: () => [track],
    getTracks: () => [track],
  };

  globalThis.window = {
    isSecureContext: true,
    AudioContext: MockAudioContext,
    AudioWorkletNode: MockWorkletNode,
    navigator: {
      mediaDevices: {
        getUserMedia: async (constraints) => {
          calls.constraints.push(constraints);
          return stream;
        },
      },
    },
  };

  try {
    const recorder = await startVoiceRecording({
      onEnded: () => {
        calls.trackEndedEvents += 1;
      },
    });
    assert.equal(calls.constraints.length, 1);
    assert.deepEqual(calls.constraints[0], {
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    assert.deepEqual(calls.moduleUrls, ["/assets/js/pcm-capture-worklet.js"]);
    assert.equal(calls.resumeCount, 1);
    track.emitEnded();
    track.emitEnded();
    assert.equal(calls.trackEndedEvents, 1);
    const gainNode = nodes.find((node) => node.kind === "gain");
    assert.equal(gainNode.gain.value, 0);
    assert.equal(nodes.find((node) => node.kind === "source").connections[0].kind, "worklet");
    assert.equal(gainNode.connections[0].kind, "destination");
    assert.ok(recorder.getElapsedSeconds() >= 0);

    const firstStop = recorder.stop();
    const secondStop = recorder.stop();
    assert.strictEqual(firstStop, secondStop);
    const result = await firstStop;

    assert.equal(result.sampleRate, 16000);
    assert.ok(result.pcm16 instanceof Int16Array);
    assert.equal(result.pcm16.length, 160);
    assert.equal(result.durationMs, 10);
    assert.equal(result.wav.byteLength, 44 + result.pcm16.byteLength);
    assert.equal(calls.trackStops, 1);
    assert.equal(calls.closeCount, 1);
    for (const node of nodes) {
      assert.ok(node.disconnectCalls >= 1);
    }

    await recorder.cancel();
    assert.equal(calls.trackStops, 1);
    assert.equal(calls.closeCount, 1);
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      delete globalThis.window;
    }
  }
});

test("startVoiceRecording reports recognizable setup errors without leaking access", async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let permissionRequests = 0;
  globalThis.window = {
    isSecureContext: true,
    AudioContext: class {},
    navigator: {
      mediaDevices: {
        getUserMedia: async () => {
          permissionRequests += 1;
          const error = new Error("denied");
          error.name = "NotAllowedError";
          throw error;
        },
      },
    },
  };

  try {
    await assert.rejects(startVoiceRecording(), (error) => {
      assert.equal(error.name, "NotAllowedError");
      assert.equal(error.code, "PERMISSION_DENIED");
      assert.match(error.message, /麦克风权限/);
      return true;
    });
    assert.equal(permissionRequests, 1);
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      delete globalThis.window;
    }
  }
});

test("startVoiceRecording retries constraints and falls back to ScriptProcessorNode", async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const constraintsCalls = [];
  const moduleUrls = [];
  let scriptProcessor = null;
  let trackStops = 0;
  let closeCount = 0;

  class MockNode {
    constructor(kind) {
      this.kind = kind;
      this.disconnectCalls = 0;
    }

    connect() {}

    disconnect() {
      this.disconnectCalls += 1;
    }
  }

  class MockAudioContext {
    constructor() {
      this.sampleRate = 48000;
      this.state = "running";
      this.destination = {};
      this.audioWorklet = {
        addModule: async (url) => {
          moduleUrls.push(url);
          throw new Error("worklet unavailable");
        },
      };
    }

    createMediaStreamSource() {
      return new MockNode("source");
    }

    createScriptProcessor(bufferSize, inputChannels, outputChannels) {
      scriptProcessor = new MockNode("script-processor");
      scriptProcessor.args = [bufferSize, inputChannels, outputChannels];
      scriptProcessor.onaudioprocess = null;
      return scriptProcessor;
    }

    createGain() {
      const gain = new MockNode("gain");
      gain.gain = { value: 1 };
      return gain;
    }

    async close() {
      closeCount += 1;
    }
  }

  const track = {
    stop() {
      trackStops += 1;
    },
  };
  const stream = {
    getAudioTracks: () => [track],
    getTracks: () => [track],
  };

  globalThis.window = {
    isSecureContext: true,
    AudioContext: MockAudioContext,
    AudioWorkletNode: class {},
    navigator: {
      mediaDevices: {
        getUserMedia: async (constraints) => {
          constraintsCalls.push(constraints);
          if (constraintsCalls.length === 1) {
            const error = new Error("constraint unsupported");
            error.name = "OverconstrainedError";
            throw error;
          }
          return stream;
        },
      },
    },
  };

  try {
    const recorder = await startVoiceRecording();
    assert.equal(constraintsCalls.length, 2);
    assert.deepEqual(constraintsCalls[1], { audio: true });
    assert.deepEqual(moduleUrls, ["/assets/js/pcm-capture-worklet.js"]);
    assert.deepEqual(scriptProcessor.args, [4096, 1, 1]);
    assert.equal(typeof scriptProcessor.onaudioprocess, "function");

    scriptProcessor.onaudioprocess({
      inputBuffer: {
        getChannelData: () => new Float32Array(480).fill(0.25),
      },
    });

    const firstCancel = recorder.cancel();
    const secondCancel = recorder.cancel();
    assert.strictEqual(firstCancel, secondCancel);
    await firstCancel;

    assert.equal(scriptProcessor.onaudioprocess, null);
    assert.equal(scriptProcessor.disconnectCalls, 1);
    assert.equal(trackStops, 1);
    assert.equal(closeCount, 1);

    const resultAfterCancel = await recorder.stop();
    assert.equal(resultAfterCancel.pcm16.length, 0);
    assert.equal(resultAfterCancel.wav.byteLength, 44);
    assert.equal(trackStops, 1);
    assert.equal(closeCount, 1);
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      delete globalThis.window;
    }
  }
});
