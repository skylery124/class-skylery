const DEFAULT_BATCH_SIZE = 4096;

function normalizeBatchSize(value) {
  const size = Math.trunc(Number(value));
  if (!Number.isFinite(size) || size <= 0) return DEFAULT_BATCH_SIZE;
  return Math.min(Math.max(size, 128), 16384);
}

class ClassLabPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const processorOptions = options?.processorOptions || {};
    this.batchSize = normalizeBatchSize(processorOptions.chunkSize);
    this.batch = new Float32Array(this.batchSize);
    this.filled = 0;
    this.mixBuffer = new Float32Array(this.batchSize);

    this.port.onmessage = (event) => {
      if (event?.data?.type === "flush") {
        this.sendPendingSamples();
        this.port.postMessage({
          type: "ack",
          event: "flushed",
          status: "flushed",
        });
      }
    };
  }

  sendPendingSamples() {
    if (this.filled <= 0) return;
    const samples = this.batch.slice(0, this.filled);
    this.filled = 0;
    this.port.postMessage({ type: "chunk", samples }, [samples.buffer]);
  }

  appendMono(samples) {
    let offset = 0;
    while (offset < samples.length) {
      const available = this.batchSize - this.filled;
      const copyLength = Math.min(available, samples.length - offset);
      this.batch.set(samples.subarray(offset, offset + copyLength), this.filled);
      this.filled += copyLength;
      offset += copyLength;

      if (this.filled === this.batchSize) {
        const chunk = this.batch;
        this.batch = new Float32Array(this.batchSize);
        this.filled = 0;
        this.port.postMessage({ type: "chunk", samples: chunk }, [chunk.buffer]);
      }
    }
  }

  appendInput(channels) {
    if (!channels || channels.length === 0) return;
    const first = channels[0];
    if (!first || first.length === 0) return;

    if (channels.length === 1) {
      this.appendMono(first);
      return;
    }

    let frameCount = first.length;
    for (let channelIndex = 1; channelIndex < channels.length; channelIndex += 1) {
      frameCount = Math.min(frameCount, channels[channelIndex]?.length || 0);
    }
    if (frameCount <= 0) return;

    let pendingOffset = 0;
    while (pendingOffset < frameCount) {
      const copyLength = Math.min(this.mixBuffer.length, frameCount - pendingOffset);
      const mix = this.mixBuffer.subarray(0, copyLength);
      mix.fill(0);
      for (let channelIndex = 0; channelIndex < channels.length; channelIndex += 1) {
        const channel = channels[channelIndex];
        for (let i = 0; i < copyLength; i += 1) {
          mix[i] += channel[pendingOffset + i] || 0;
        }
      }
      const scale = 1 / channels.length;
      for (let i = 0; i < copyLength; i += 1) {
        mix[i] *= scale;
      }
      this.appendMono(mix);
      pendingOffset += copyLength;
    }
  }

  process(inputs, outputs) {
    const outputChannels = outputs?.[0];
    if (outputChannels) {
      for (let i = 0; i < outputChannels.length; i += 1) {
        outputChannels[i]?.fill(0);
      }
    }

    this.appendInput(inputs?.[0]);
    return true;
  }
}

registerProcessor("class-lab-pcm-capture", ClassLabPcmCaptureProcessor);
