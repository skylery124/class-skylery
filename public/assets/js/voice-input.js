export const VOICE_MAX_SECONDS = 120;
export const VOICE_TARGET_SAMPLE_RATE = 16000;

const WORKLET_PROCESSOR_NAME = "class-lab-pcm-capture";
const WORKLET_MODULE_URL = "/assets/js/pcm-capture-worklet.js";
const PREFERRED_AUDIO_CONSTRAINTS = {
  audio: {
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: false,
};

function createVoiceError(name, code, message, cause) {
  const error = new Error(message);
  error.name = name;
  error.code = code;
  error.userMessage = message;
  if (cause !== undefined) error.cause = cause;
  return error;
}

function normalizeMediaError(error) {
  if (error && typeof error.code === "string" && typeof error.userMessage === "string") {
    return error;
  }

  const originalName =
    error && typeof error.name === "string" && error.name ? error.name : "ConnectionError";
  let code = "CONNECTION_FAILED";
  let message = "无法连接麦克风，请检查浏览器和系统音频设置后重试。";

  if (
    originalName === "NotAllowedError" ||
    originalName === "PermissionDeniedError" ||
    originalName === "SecurityError"
  ) {
    code = "PERMISSION_DENIED";
    message = "麦克风权限被拒绝，请在浏览器地址栏或系统设置中允许访问麦克风。";
  } else if (originalName === "NotFoundError" || originalName === "DevicesNotFoundError") {
    code = "NO_MICROPHONE";
    message = "未检测到可用的麦克风，请连接设备后重试。";
  } else if (
    originalName === "NotReadableError" ||
    originalName === "TrackStartError" ||
    originalName === "DeviceInUseError"
  ) {
    code = "DEVICE_BUSY";
    message = "麦克风无法读取，可能正被其他应用占用，请关闭占用程序后重试。";
  } else if (
    originalName === "OverconstrainedError" ||
    originalName === "ConstraintNotSatisfiedError"
  ) {
    code = "UNSUPPORTED_CONSTRAINTS";
    message = "当前麦克风不支持所需的录音参数，请更换设备或浏览器后重试。";
  } else if (originalName === "AbortError" || originalName === "ConnectionError") {
    code = "CONNECTION_FAILED";
    message = "连接麦克风失败，请检查浏览器和系统音频设置后重试。";
  }

  return createVoiceError(originalName, code, message, error);
}

function isConstraintError(error) {
  const name = error && typeof error.name === "string" ? error.name : "";
  return (
    name === "OverconstrainedError" ||
    name === "ConstraintNotSatisfiedError" ||
    name === "TypeError" ||
    Boolean(error && typeof error.constraint === "string")
  );
}

function isSecureRecordingContext() {
  const runtime =
    typeof window !== "undefined" && window ? window : globalThis;
  const secureValue =
    typeof runtime.isSecureContext === "boolean"
      ? runtime.isSecureContext
      : globalThis.isSecureContext;
  if (secureValue === false) return false;
  if (secureValue === true) return true;

  const location = runtime.location || globalThis.location;
  if (!location || location.protocol !== "http:") return true;
  const hostname = String(location.hostname || "").toLowerCase();
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function clampFloatToInt16(value) {
  if (!Number.isFinite(value)) return 0;
  const scaled = Math.round(value * 32768);
  return Math.max(-32768, Math.min(32767, scaled));
}

export function floatChunksToPcm16(
  chunks,
  inputSampleRate,
  targetSampleRate = VOICE_TARGET_SAMPLE_RATE,
) {
  const inputRate = Number(inputSampleRate);
  const targetRate = Number(targetSampleRate);
  if (!Number.isFinite(inputRate) || inputRate <= 0) {
    throw new RangeError("inputSampleRate must be a positive finite number");
  }
  if (!Number.isFinite(targetRate) || targetRate <= 0) {
    throw new RangeError("targetSampleRate must be a positive finite number");
  }

  const sourceChunks = Array.from(chunks || []);
  let totalLength = 0;
  for (const chunk of sourceChunks) {
    totalLength += chunk?.length || 0;
  }
  if (totalLength === 0) return new Int16Array(0);

  const merged = new Float32Array(totalLength);
  let writeOffset = 0;
  for (const chunk of sourceChunks) {
    if (!chunk || chunk.length === 0) continue;
    merged.set(chunk, writeOffset);
    writeOffset += chunk.length;
  }

  if (inputRate === targetRate) {
    const output = new Int16Array(totalLength);
    for (let i = 0; i < totalLength; i += 1) {
      output[i] = clampFloatToInt16(merged[i]);
    }
    return output;
  }

  const outputLength = Math.max(1, Math.round((totalLength * targetRate) / inputRate));
  const output = new Int16Array(outputLength);

  if (inputRate < targetRate) {
    const step = inputRate / targetRate;
    for (let i = 0; i < outputLength; i += 1) {
      const sourcePosition = i * step;
      if (sourcePosition >= totalLength - 1) {
        output[i] = clampFloatToInt16(merged[totalLength - 1]);
        continue;
      }
      const leftIndex = Math.floor(sourcePosition);
      const fraction = sourcePosition - leftIndex;
      const left = merged[leftIndex];
      const right = merged[leftIndex + 1];
      output[i] = clampFloatToInt16(left + (right - left) * fraction);
    }
    return output;
  }

  // Downsampling uses a box filter over the exact fractional window represented
  // by each output sample. Partial boundary weights keep DC gain near unity and
  // suppress frequencies above the new Nyquist rate.
  const step = inputRate / targetRate;
  for (let i = 0; i < outputLength; i += 1) {
    const windowStart = i * step;
    const windowEnd = Math.min(totalLength, (i + 1) * step);
    let sum = 0;
    let weightSum = 0;

    for (
      let sourceIndex = Math.floor(windowStart);
      sourceIndex < totalLength && sourceIndex < Math.ceil(windowEnd);
      sourceIndex += 1
    ) {
      const overlapStart = Math.max(windowStart, sourceIndex);
      const overlapEnd = Math.min(windowEnd, sourceIndex + 1);
      const weight = overlapEnd - overlapStart;
      if (weight > 0) {
        sum += merged[sourceIndex] * weight;
        weightSum += weight;
      }
    }

    output[i] = clampFloatToInt16(weightSum > 0 ? sum / weightSum : 0);
  }
  return output;
}

function normalizePcm16(pcm16) {
  if (pcm16 instanceof Int16Array) return pcm16;
  if (pcm16 instanceof ArrayBuffer) return new Int16Array(pcm16);
  if (ArrayBuffer.isView(pcm16)) return Int16Array.from(pcm16);
  return Int16Array.from(pcm16 || []);
}

function writeAscii(view, offset, text) {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function encodeWav(pcm16, sampleRate = VOICE_TARGET_SAMPLE_RATE) {
  const samples = normalizePcm16(pcm16);
  const normalizedRate = Math.trunc(Number(sampleRate));
  if (!Number.isFinite(normalizedRate) || normalizedRate <= 0) {
    throw new RangeError("sampleRate must be a positive finite number");
  }

  const dataSize = samples.byteLength;
  const wav = new Uint8Array(44 + dataSize);
  const view = new DataView(wav.buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, wav.byteLength - 8, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, normalizedRate, true);
  view.setUint32(28, normalizedRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, samples[i], true);
  }
  return wav;
}

export function formatVoiceTime(seconds) {
  const numeric = Number(seconds);
  const totalSeconds = Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : 0;
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function nowMilliseconds() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function stopStreamTracks(stream) {
  try {
    const tracks = stream?.getTracks?.() || [];
    for (const track of tracks) {
      try {
        track.stop();
      } catch {
        // Continue stopping the remaining tracks.
      }
    }
  } catch {
    // Cleanup must never mask the recorder result.
  }
}

function disconnectNode(node) {
  try {
    node?.disconnect?.();
  } catch {
    // The node may already be disconnected.
  }
}

async function closeAudioContext(audioContext) {
  try {
    if (audioContext && typeof audioContext.close === "function") {
      await audioContext.close();
    }
  } catch {
    // Cleanup should stay idempotent even if the browser rejects close().
  }
}

async function requestMicrophone(mediaDevices) {
  try {
    return await mediaDevices.getUserMedia(PREFERRED_AUDIO_CONSTRAINTS);
  } catch (error) {
    if (!isConstraintError(error)) throw error;
    try {
      return await mediaDevices.getUserMedia({ audio: true });
    } catch (fallbackError) {
      throw fallbackError;
    }
  }
}

function extractChunkSamples(message) {
  if (!message || (message.type !== "chunk" && message.type !== "samples")) return null;
  const value = message.samples ?? message.data;
  if (value instanceof Float32Array) return value;
  if (value instanceof ArrayBuffer) return new Float32Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Float32Array(value.buffer, value.byteOffset, Math.floor(value.byteLength / 4));
  }
  return null;
}

function isFlushAcknowledgement(message) {
  if (!message) return false;
  if (message.type === "flushed") return true;
  return (
    message.type === "ack" &&
    (message.event === "flushed" ||
      message.status === "flushed" ||
      message.action === "flushed")
  );
}

export async function startVoiceRecording(options = {}) {
  let mediaStream = null;
  let audioContext = null;
  let sourceNode = null;
  let captureNode = null;
  let gainNode = null;
  let deviceEnded = false;

  const releaseSetup = async () => {
    disconnectNode(sourceNode);
    disconnectNode(captureNode);
    disconnectNode(gainNode);
    stopStreamTracks(mediaStream);
    await closeAudioContext(audioContext);
  };

  try {
    if (!isSecureRecordingContext()) {
      throw createVoiceError(
        "SecurityError",
        "INSECURE_CONTEXT",
        "当前页面不是安全上下文，麦克风只能在 HTTPS 或 localhost 下使用。",
      );
    }

    const runtime =
      typeof window !== "undefined" && window ? window : globalThis;
    const navigatorObject = runtime.navigator || globalThis.navigator;
    const mediaDevices = navigatorObject?.mediaDevices;
    if (!mediaDevices || typeof mediaDevices.getUserMedia !== "function") {
      throw createVoiceError(
        "NotSupportedError",
        "MEDIA_DEVICES_UNSUPPORTED",
        "当前浏览器不支持麦克风采集接口，请升级或更换浏览器。",
      );
    }

    const AudioContextConstructor =
      runtime.AudioContext ||
      runtime.webkitAudioContext ||
      globalThis.AudioContext ||
      globalThis.webkitAudioContext;
    if (typeof AudioContextConstructor !== "function") {
      throw createVoiceError(
        "NotSupportedError",
        "AUDIO_CONTEXT_UNSUPPORTED",
        "当前浏览器不支持 Web Audio API，无法处理麦克风音频。",
      );
    }

    mediaStream = await requestMicrophone(mediaDevices);
    const audioTracks = mediaStream?.getAudioTracks?.() || [];
    if (audioTracks.length === 0) {
      throw createVoiceError(
        "NotFoundError",
        "NO_MICROPHONE",
        "未检测到可用的麦克风，请连接设备后重试。",
      );
    }
    const notifyDeviceEnded = () => {
      if (deviceEnded) return;
      deviceEnded = true;
      if (typeof options.onEnded === "function") {
        try {
          options.onEnded();
        } catch {
          // The recorder must still be released if the callback throws.
        }
      }
    };
    for (const track of audioTracks) {
      if (typeof track?.addEventListener === "function") {
        track.addEventListener("ended", notifyDeviceEnded, { once: true });
      }
    }

    try {
      audioContext = new AudioContextConstructor({
        sampleRate: VOICE_TARGET_SAMPLE_RATE,
        latencyHint: "interactive",
      });
    } catch {
      audioContext = new AudioContextConstructor();
    }
    if (!audioContext || typeof audioContext.createMediaStreamSource !== "function") {
      throw createVoiceError(
        "ConnectionError",
        "CONNECTION_FAILED",
        "创建音频处理环境失败，请刷新页面后重试。",
      );
    }

    if (audioContext.state === "suspended" && typeof audioContext.resume === "function") {
      await audioContext.resume();
    }

    const inputSampleRate =
      Number(audioContext.sampleRate) > 0
        ? Number(audioContext.sampleRate)
        : VOICE_TARGET_SAMPLE_RATE;
    const chunks = [];
    let workletMode = false;
    let pendingFlushAck = null;

    sourceNode = audioContext.createMediaStreamSource(mediaStream);

    const AudioWorkletNodeConstructor =
      runtime.AudioWorkletNode || globalThis.AudioWorkletNode;
    const workletSupported =
      audioContext.audioWorklet &&
      typeof audioContext.audioWorklet.addModule === "function" &&
      typeof AudioWorkletNodeConstructor === "function";
    if (workletSupported) {
      let candidateNode = null;
      try {
        await audioContext.audioWorklet.addModule(WORKLET_MODULE_URL);
        candidateNode = new AudioWorkletNodeConstructor(
          audioContext,
          WORKLET_PROCESSOR_NAME,
          {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [1],
            channelCount: 1,
            channelCountMode: "explicit",
            processorOptions: { chunkSize: 4096 },
          },
        );
        candidateNode.port.onmessage = (event) => {
          const message = event?.data;
          if (isFlushAcknowledgement(message)) {
            pendingFlushAck?.();
            pendingFlushAck = null;
            return;
          }
          const samples = extractChunkSamples(message);
          if (samples && samples.length > 0) {
            chunks.push(new Float32Array(samples));
          }
        };
        captureNode = candidateNode;
        workletMode = true;
      } catch {
        disconnectNode(candidateNode);
        captureNode = null;
        workletMode = false;
      }
    }

    if (!captureNode) {
      if (typeof audioContext.createScriptProcessor !== "function") {
        throw createVoiceError(
          "NotSupportedError",
          "AUDIO_CAPTURE_UNSUPPORTED",
          "当前浏览器既不支持 AudioWorklet，也不支持备用音频处理器。",
        );
      }
      captureNode = audioContext.createScriptProcessor(4096, 1, 1);
      captureNode.onaudioprocess = (event) => {
        const input = event?.inputBuffer?.getChannelData?.(0);
        if (input && input.length > 0) {
          chunks.push(new Float32Array(input));
        }
      };
    }

    if (typeof audioContext.createGain !== "function") {
      throw createVoiceError(
        "ConnectionError",
        "CONNECTION_FAILED",
        "创建音频增益节点失败，请刷新页面后重试。",
      );
    }
    gainNode = audioContext.createGain();
    if (gainNode.gain) gainNode.gain.value = 0;

    sourceNode.connect(captureNode);
    captureNode.connect(gainNode);
    gainNode.connect(audioContext.destination);

    const startedAt = nowMilliseconds();
    let endedAt = null;
    let finalizePromise = null;
    let cancelPromise = null;
    let finalizeKeepsAudio = false;
    let finalResult = null;
    let cleanedUp = false;

    const emptyResult = () => {
      const pcm16 = new Int16Array(0);
      return {
        pcm16,
        wav: encodeWav(pcm16, VOICE_TARGET_SAMPLE_RATE),
        durationMs: 0,
        sampleRate: VOICE_TARGET_SAMPLE_RATE,
      };
    };

    const flushWorklet = async () => {
      if (
        !workletMode ||
        !captureNode?.port ||
        typeof captureNode.port.postMessage !== "function"
      ) {
        return;
      }

      const ackPromise = new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (timeoutId !== null) clearTimeout(timeoutId);
          resolve();
        };
        let timeoutId = setTimeout(finish, 400);
        pendingFlushAck = finish;
      });

      try {
        captureNode.port.postMessage({ type: "flush" });
        await ackPromise;
      } catch {
        // Continue cleanup even if the worklet port has already stopped.
      } finally {
        pendingFlushAck = null;
      }
    };

    const cleanup = async () => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (captureNode) {
        try {
          captureNode.onaudioprocess = null;
          if (captureNode.port) captureNode.port.onmessage = null;
        } catch {
          // Some Web Audio implementations expose read-only handler fields.
        }
      }
      disconnectNode(sourceNode);
      disconnectNode(captureNode);
      disconnectNode(gainNode);
      stopStreamTracks(mediaStream);
      await closeAudioContext(audioContext);
    };

    const finalize = async (keepAudio) => {
      if (endedAt === null) endedAt = nowMilliseconds();
      try {
        if (keepAudio) await flushWorklet();
      } finally {
        await cleanup();
      }

      if (!keepAudio) return emptyResult();

      const maxSamples = VOICE_TARGET_SAMPLE_RATE * VOICE_MAX_SECONDS;
      let pcm16 = floatChunksToPcm16(
        chunks,
        inputSampleRate,
        VOICE_TARGET_SAMPLE_RATE,
      );
      if (pcm16.length > maxSamples) {
        pcm16 = pcm16.slice(0, maxSamples);
      }
      return {
        pcm16,
        wav: encodeWav(pcm16, VOICE_TARGET_SAMPLE_RATE),
        durationMs: Math.round((pcm16.length * 1000) / VOICE_TARGET_SAMPLE_RATE),
        sampleRate: VOICE_TARGET_SAMPLE_RATE,
      };
    };

    const ensureFinalize = (keepAudio) => {
      if (!finalizePromise) {
        finalizeKeepsAudio = Boolean(keepAudio);
        finalizePromise = finalize(finalizeKeepsAudio).then((result) => {
          finalResult = result;
          return result;
        });
      }
      return finalizePromise;
    };

    return {
      stop() {
        if (finalizePromise) {
          if (finalizeKeepsAudio) return finalizePromise;
          return finalizePromise.then(() => finalResult || emptyResult());
        }
        return ensureFinalize(true);
      },

      cancel() {
        if (cancelPromise) return cancelPromise;
        const operation = ensureFinalize(false);
        cancelPromise = operation.then(() => undefined);
        return cancelPromise;
      },

      getElapsedSeconds() {
        const end = endedAt === null ? nowMilliseconds() : endedAt;
        return Math.max(0, (end - startedAt) / 1000);
      },
    };
  } catch (error) {
    await releaseSetup();
    if (
      error &&
      typeof error.code === "string" &&
      typeof error.userMessage === "string"
    ) {
      throw error;
    }
    throw normalizeMediaError(error);
  }
}
