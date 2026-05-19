/**
 * Rendering Pipeline
 * Offscreen canvas / WebGL renderer with frame buffer system
 * Capable of rendering 5 min @ 30fps = 9,000 frames
 */

import { Application, Container, Sprite, Graphics, Text, Filter } from 'pixi.js';
import { compressSync, decompressSync } from 'fflate';

export class RenderEngine {
  constructor(options = {}) {
    this.width = options.width || 1920;
    this.height = options.height || 1080;
    this.fps = options.fps || 30;
    this.backgroundColor = options.backgroundColor || 0x000000;
    
    this.app = null;
    this.canvas = null;
    this.container = null;
    this.layers = new Map();
    this.filters = [];
    this.isRendering = false;
    this.renderProgress = 0;
    this.currentFrame = 0;
    this.totalFrames = 0;
    
    this.frameBuffers = [];
    this.renderWorkers = [];
  }

  async initialize(containerElement) {
    this.app = new Application();
    
    await this.app.init({
      width: this.width,
      height: this.height,
      backgroundColor: this.backgroundColor,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });

    if (containerElement) {
      containerElement.appendChild(this.app.canvas);
    }

    this.canvas = this.app.canvas;
    this.container = this.app.stage;

    return this;
  }

  addLayer(id, displayObject, zIndex = 0) {
    const layer = {
      id,
      displayObject,
      visible: true,
      zIndex,
      blendMode: 'normal',
      alpha: 1,
      filters: []
    };

    this.layers.set(id, layer);
    this.container.addChild(displayObject);
    this.sortLayers();

    return layer;
  }

  removeLayer(id) {
    const layer = this.layers.get(id);
    if (layer) {
      this.container.removeChild(layer.displayObject);
      this.layers.delete(id);
    }
  }

  getLayer(id) {
    return this.layers.get(id);
  }

  sortLayers() {
    const sortedLayers = Array.from(this.layers.values())
      .sort((a, b) => a.zIndex - b.zIndex);

    for (let i = 0; i < sortedLayers.length; i++) {
      this.container.setChildIndex(sortedLayers[i].displayObject, i);
    }
  }

  setLayerVisibility(id, visible) {
    const layer = this.layers.get(id);
    if (layer) {
      layer.visible = visible;
      layer.displayObject.visible = visible;
    }
  }

  applyFilter(id, filter) {
    const layer = this.layers.get(id);
    if (layer) {
      if (!layer.filters) layer.filters = [];
      layer.filters.push(filter);
      layer.displayObject.filters = layer.filters;
    }
  }

  update(deltaTime) {
    // Update all layers
    for (const layer of this.layers.values()) {
      if (layer.displayObject.update) {
        layer.displayObject.update(deltaTime);
      }
    }
  }

  render() {
    this.app.renderer.render(this.container);
  }

  async captureFrame() {
    return new Promise((resolve) => {
      this.app.renderer.render(this.container);
      
      const canvas = this.app.canvas;
      const dataUrl = canvas.toDataURL('image/png');
      
      // Convert to blob for more efficient processing
      canvas.toBlob((blob) => {
        resolve({
          dataUrl,
          blob,
          timestamp: performance.now()
        });
      }, 'image/png');
    });
  }

  async renderToVideo(timeline, options = {}) {
    const {
      onProgress = null,
      onComplete = null,
      onError = null,
      chunkSize = 100, // Render in chunks to avoid memory issues
      useWebWorkers = true
    } = options;

    this.isRendering = true;
    this.currentFrame = 0;
    this.totalFrames = Math.ceil(timeline.duration * this.fps);
    this.frameBuffers = [];

    try {
      // Seek to start
      timeline.seek(0);

      // Render frames in chunks
      const totalChunks = Math.ceil(this.totalFrames / chunkSize);
      
      for (let chunk = 0; chunk < totalChunks; chunk++) {
        const startFrame = chunk * chunkSize;
        const endFrame = Math.min(startFrame + chunkSize, this.totalFrames);

        const chunkFrames = await this.renderChunk(
          timeline,
          startFrame,
          endFrame,
          useWebWorkers
        );

        this.frameBuffers.push(...chunkFrames);
        this.currentFrame = endFrame;
        this.renderProgress = endFrame / this.totalFrames;

        if (onProgress) {
          onProgress({
            currentFrame: endFrame,
            totalFrames: this.totalFrames,
            progress: this.renderProgress,
            chunk
          });
        }

        // Allow UI to update between chunks
        await this.sleep(0);
      }

      this.isRendering = false;

      if (onComplete) {
        onComplete({
          frames: this.frameBuffers,
          totalFrames: this.totalFrames,
          duration: timeline.duration,
          fps: this.fps
        });
      }

      return this.frameBuffers;
    } catch (error) {
      this.isRendering = false;
      if (onError) {
        onError(error);
      }
      throw error;
    }
  }

  async renderChunk(timeline, startFrame, endFrame, useWebWorkers) {
    const frames = [];
    const frameTime = 1 / this.fps;

    for (let frame = startFrame; frame < endFrame; frame++) {
      const time = frame * frameTime;
      
      // Update timeline to this frame's time
      timeline.currentTime = time;
      timeline.emit('tick', time);

      // Update all animated elements
      this.update(frameTime);

      // Capture frame
      const frameData = await this.captureFrame();
      frameData.frameNumber = frame;
      frameData.timestamp = time;
      
      frames.push(frameData);
    }

    return frames;
  }

  async renderWithMediaRecorder(timeline, options = {}) {
    const {
      mimeType = 'video/webm;codecs=vp9',
      quality = 0.8,
      onProgress = null,
      onComplete = null
    } = options;

    const canvas = this.app.canvas;
    const stream = canvas.captureStream(this.fps);
    const mediaRecorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: Math.floor(5000000 * quality) // 5 Mbps default
    });

    const chunks = [];
    
    return new Promise((resolve, reject) => {
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        
        if (onComplete) {
          onComplete({ blob, url, duration: timeline.duration });
        }
        
        resolve({ blob, url });
      };

      mediaRecorder.onerror = (event) => {
        reject(event.error);
      };

      // Start recording
      mediaRecorder.start(1000); // Capture every second

      // Play timeline and record
      timeline.play();
      
      timeline.on('complete', () => {
        setTimeout(() => {
          mediaRecorder.stop();
          timeline.off('complete');
        }, 500);
      });
    });
  }

  async exportToImages(outputDir, filenamePrefix = 'frame') {
    const exports = [];
    
    for (let i = 0; i < this.frameBuffers.length; i++) {
      const frame = this.frameBuffers[i];
      const filename = `${filenamePrefix}_${String(i).padStart(6, '0')}.png`;
      
      // In browser, we'd download or store these
      // In Node.js, we'd write to filesystem
      exports.push({
        filename,
        data: frame.dataUrl,
        frameNumber: i,
        timestamp: frame.timestamp
      });
    }
    
    return exports;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.app.renderer.resize(width, height);
  }

  setBackgroundColor(color) {
    this.backgroundColor = color;
    this.app.renderer.background.color = color;
  }

  dispose() {
    for (const layer of this.layers.values()) {
      if (layer.displayObject.destroy) {
        layer.displayObject.destroy({ children: true });
      }
    }
    this.layers.clear();
    
    if (this.app) {
      this.app.destroy(true);
      this.app = null;
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export class FrameBuffer {
  constructor(maxSize = 1000) {
    this.frames = [];
    this.maxSize = maxSize;
    this.compressed = false;
  }

  addFrame(frameData) {
    if (this.frames.length >= this.maxSize) {
      this.frames.shift(); // Remove oldest frame
    }
    this.frames.push(frameData);
  }

  getFrame(index) {
    return this.frames[index];
  }

  getAllFrames() {
    return this.frames;
  }

  compress() {
    const data = JSON.stringify(this.frames);
    const compressed = compressSync(new TextEncoder().encode(data));
    this.frames = [compressed];
    this.compressed = true;
  }

  decompress() {
    if (this.compressed && this.frames.length > 0) {
      const decompressed = decompressSync(this.frames[0]);
      const text = new TextDecoder().decode(decompressed);
      this.frames = JSON.parse(text);
      this.compressed = false;
    }
  }

  clear() {
    this.frames = [];
  }

  get size() {
    return this.frames.length;
  }
}

export class RenderWorker {
  constructor(workerScript) {
    this.worker = new Worker(workerScript);
    this.tasks = [];
    this.isBusy = false;
  }

  postTask(task) {
    return new Promise((resolve, reject) => {
      const taskId = Date.now() + Math.random();
      
      this.worker.onmessage = (event) => {
        if (event.data.taskId === taskId) {
          resolve(event.data.result);
        }
      };

      this.worker.onerror = reject;

      this.worker.postMessage({
        taskId,
        ...task
      });
    });
  }

  terminate() {
    this.worker.terminate();
  }
}

// Video export utilities
export class VideoExporter {
  static SUPPORTED_FORMATS = ['webm', 'mp4', 'gif'];

  static async exportWebM(frames, options = {}) {
    const {
      fps = 30,
      quality = 0.8,
      width,
      height
    } = options;

    // Use MediaRecorder API for WebM export
    const canvas = document.createElement('canvas');
    canvas.width = width || frames[0]?.width || 1920;
    canvas.height = height || frames[0]?.height || 1080;
    const ctx = canvas.getContext('2d');

    const stream = canvas.captureStream(fps);
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp9',
      videoBitsPerSecond: Math.floor(5000000 * quality)
    });

    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: 'video/webm' }));
      };
      recorder.onerror = reject;

      recorder.start();

      let frameIndex = 0;
      const frameDuration = 1000 / fps;

      const drawFrame = () => {
        if (frameIndex >= frames.length) {
          recorder.stop();
          return;
        }

        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          frameIndex++;
          setTimeout(drawFrame, frameDuration);
        };
        img.src = frames[frameIndex].dataUrl;
      };

      drawFrame();
    });
  }

  static async exportGIF(frames, options = {}) {
    const {
      fps = 15,
      width = 800,
      height = 600,
      quality = 10
    } = options;

    // Would use a library like gif.js for GIF encoding
    console.warn('GIF export requires gif.js library');
    return null;
  }

  static async exportMP4(frames, options = {}) {
    // MP4 export typically requires server-side FFmpeg
    // or WebAssembly version of FFmpeg
    console.warn('MP4 export requires FFmpeg (WASM or server-side)');
    return null;
  }
}

// Performance monitoring for long renders
export class RenderMonitor {
  constructor() {
    this.startTime = null;
    this.endTime = null;
    this.frameTimes = [];
    this.memoryUsage = [];
    this.errors = [];
  }

  start() {
    this.startTime = performance.now();
    this.frameTimes = [];
    this.memoryUsage = [];
  }

  recordFrame(frameNumber, frameTime) {
    this.frameTimes.push({
      frame: frameNumber,
      time: frameTime,
      timestamp: performance.now()
    });

    if (performance.memory) {
      this.memoryUsage.push({
        frame: frameNumber,
        usedJSHeapSize: performance.memory.usedJSHeapSize,
        totalJSHeapSize: performance.memory.totalJSHeapSize
      });
    }
  }

  end() {
    this.endTime = performance.now();
    return this.getStats();
  }

  getStats() {
    const totalTime = this.endTime - this.startTime;
    const avgFrameTime = this.frameTimes.reduce((sum, f) => sum + f.time, 0) / this.frameTimes.length;
    const fps = 1000 / avgFrameTime;

    return {
      totalTime,
      totalFrames: this.frameTimes.length,
      averageFrameTime: avgFrameTime,
      estimatedFPS: fps,
      peakMemory: this.memoryUsage.length > 0 
        ? Math.max(...this.memoryUsage.map(m => m.usedJSHeapSize)) 
        : null,
      errors: this.errors
    };
  }

  recordError(error) {
    this.errors.push({
      error: error.message,
      timestamp: performance.now(),
      frame: this.frameTimes.length
    });
  }
}
