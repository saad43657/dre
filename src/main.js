/**
 * Main Engine Entry Point
 * Animated Video Maker Engine
 */

import { Timeline, Keyframe, Transition } from './core/Timeline.js';
import { AssetManager, SceneManager, Layer, BackgroundLayer } from './renderer/AssetManager.js';
import { CharacterRig, Bone, LipSyncEngine, AnimationCycles } from './animation/CharacterAnimation.js';
import { TypographyEngine, SubtitleManager } from './animation/Typography.js';
import { AudioEngine, AudioMixer, AudioUtils } from './audio/AudioEngine.js';
import { RenderEngine, FrameBuffer, VideoExporter, RenderMonitor } from './export/RenderEngine.js';

export class VideoMakerEngine {
  constructor(options = {}) {
    this.options = {
      width: options.width || 1920,
      height: options.height || 1080,
      fps: options.fps || 30,
      duration: options.duration || 300, // 5 minutes default
      backgroundColor: options.backgroundColor || 0x000000,
      ...options
    };

    // Initialize core systems
    this.timeline = new Timeline(this.options.fps, this.options.duration);
    this.assetManager = new AssetManager();
    this.sceneManager = null; // Initialized after renderer
    this.audioEngine = new AudioEngine();
    this.audioMixer = new AudioMixer(this.audioEngine);
    this.typographyEngine = new TypographyEngine();
    this.subtitleManager = new SubtitleManager(this.timeline);
    this.renderEngine = new RenderEngine({
      width: this.options.width,
      height: this.options.height,
      fps: this.options.fps,
      backgroundColor: this.options.backgroundColor
    });
    
    this.lipSyncEngine = new LipSyncEngine();
    this.renderMonitor = new RenderMonitor();

    // State
    this.isInitialized = false;
    this.isPlaying = false;
    this.isRendering = false;
    
    // Event listeners
    this.listeners = new Map();
    
    this.setupEventListeners();
  }

  async initialize(containerElement) {
    try {
      // Initialize render engine
      await this.renderEngine.initialize(containerElement);
      
      // Initialize scene manager with renderer
      this.sceneManager = new SceneManager(this.renderEngine);
      
      this.isInitialized = true;
      this.emit('initialized');
      
      return this;
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  setupEventListeners() {
    // Sync timeline with audio
    this.timeline.on('tick', (time) => {
      this.update(time);
    });

    this.timeline.on('complete', () => {
      this.emit('complete');
    });

    // Sync subtitle updates
    this.timeline.on('tick', (time) => {
      this.subtitleManager.update(time);
    });
  }

  update(currentTime) {
    // Update all animated systems
    const deltaTime = 1 / this.options.fps;
    
    // Update render engine layers
    this.renderEngine.update(deltaTime);
    
    // Update lip sync if active
    if (this.lipSyncEngine) {
      this.lipSyncEngine.update(deltaTime);
    }
  }

  // Scene Management
  createScene(config) {
    if (!this.sceneManager) {
      throw new Error('Engine not initialized. Call initialize() first.');
    }
    return this.sceneManager.createScene(config);
  }

  addLayer(sceneId, layerConfig) {
    return this.sceneManager.addLayer(sceneId, layerConfig);
  }

  // Asset Management
  async loadAsset(id, src, type, category = null) {
    return this.assetManager.loadAsset(id, src, type, category);
  }

  async loadAssets(assets) {
    this.assetManager.totalCount = assets.length;
    const results = await Promise.all(
      assets.map(asset => 
        this.loadAsset(asset.id, asset.src, asset.type, asset.category)
      )
    );
    return results;
  }

  // Audio Management
  addAudioTrack(id, config) {
    return this.audioEngine.addTrack(id, config);
  }

  playAudio(trackId) {
    return this.audioEngine.play(trackId);
  }

  pauseAudio(trackId) {
    this.audioEngine.pause(trackId);
  }

  setAudioVolume(trackId, volume) {
    this.audioEngine.setVolume(trackId, volume);
  }

  // Character Animation
  createCharacter(name) {
    const rig = new CharacterRig(name);
    rig.createHumanoidRig();
    return rig;
  }

  async setupLipSync(characterRig, audioTrackId) {
    this.lipSyncEngine.createMouthRig(characterRig);
    
    const phonemes = await this.audioEngine.detectPhonemes(audioTrackId);
    this.lipSyncEngine.syncWithTimeline(this.timeline, phonemes);
    
    return phonemes;
  }

  // Text & Typography
  createText(content, style = {}) {
    return this.typographyEngine.createText(content, style);
  }

  animateText(text, animationType, options = {}) {
    return this.typographyEngine.animateText(text, animationType, options);
  }

  addSubtitle(startTime, endTime, text, style = {}) {
    return this.subtitleManager.addSubtitle(startTime, endTime, text, style);
  }

  importSubtitles(srtContent) {
    return this.subtitleManager.importSRT(srtContent);
  }

  // Timeline Control
  play() {
    this.timeline.play();
    this.isPlaying = true;
    this.emit('play');
  }

  pause() {
    this.timeline.pause();
    this.isPlaying = false;
    this.emit('pause');
  }

  stop() {
    this.timeline.stop();
    this.isPlaying = false;
    this.emit('stop');
  }

  seek(time) {
    this.timeline.seek(time);
  }

  // Rendering
  async renderVideo(options = {}) {
    if (this.isRendering) {
      throw new Error('Already rendering');
    }

    this.isRendering = true;
    this.renderMonitor.start();

    try {
      const result = await this.renderEngine.renderToVideo(this.timeline, {
        onProgress: (progress) => {
          this.renderMonitor.recordFrame(progress.currentFrame, progress.progress);
          this.emit('renderProgress', progress);
        },
        onComplete: (result) => {
          const stats = this.renderMonitor.end();
          this.emit('renderComplete', { ...result, stats });
        },
        onError: (error) => {
          this.renderMonitor.recordError(error);
          this.emit('renderError', error);
        },
        ...options
      });

      return result;
    } catch (error) {
      this.isRendering = false;
      throw error;
    }
  }

  async recordVideo(options = {}) {
    return this.renderEngine.renderWithMediaRecorder(this.timeline, options);
  }

  async exportVideo(format = 'webm', options = {}) {
    switch (format.toLowerCase()) {
      case 'webm':
        return VideoExporter.exportWebM(
          this.renderEngine.frameBuffers,
          options
        );
      case 'gif':
        return VideoExporter.exportGIF(
          this.renderEngine.frameBuffers,
          options
        );
      case 'mp4':
        return VideoExporter.exportMP4(
          this.renderEngine.frameBuffers,
          options
        );
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  // Project Management
  saveProject() {
    const projectData = {
      version: '1.0',
      createdAt: Date.now(),
      options: this.options,
      timeline: this.timeline.toJSON(),
      scenes: Array.from(this.sceneManager?.scenes.values() || []).map(scene => 
        this.sceneManager.exportScene(scene.id)
      ),
      subtitles: this.subtitleManager.getSubtitles(),
      assets: Array.from(this.assetManager.assets.entries())
    };

    return JSON.stringify(projectData, null, 2);
  }

  loadProject(projectJson) {
    const project = JSON.parse(projectJson);
    
    // Restore options
    Object.assign(this.options, project.options);
    
    // Restore timeline
    this.timeline = Timeline.fromJSON(project.timeline);
    
    // Restore subtitles
    this.subtitleManager.subtitles = project.subtitles || [];
    
    // Note: Assets and scenes need to be reloaded/recreated
    
    return project;
  }

  // Event System
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index !== -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => callback(data));
    }
  }

  // Cleanup
  dispose() {
    this.stop();
    this.renderEngine.dispose();
    this.audioEngine.dispose();
    this.typographyEngine.stopAllAnimations();
    this.listeners.clear();
    this.isInitialized = false;
  }

  // Getters
  get currentTime() {
    return this.timeline.currentTime;
  }

  get duration() {
    return this.timeline.duration;
  }

  get isPlaying() {
    return this.timeline.isPlaying;
  }

  get renderProgress() {
    return this.renderEngine.renderProgress;
  }

  get stats() {
    return {
      timeline: {
        duration: this.timeline.duration,
        fps: this.timeline.fps,
        tracks: this.timeline.tracks.length,
        scenes: this.timeline.scenes.length
      },
      assets: {
        loaded: this.assetManager.loadedCount,
        total: this.assetManager.totalCount
      },
      audio: {
        tracks: this.audioEngine.tracks.size
      },
      render: {
        isRendering: this.isRendering,
        progress: this.renderProgress
      }
    };
  }
}

// Export all classes for advanced usage
export { Timeline, Keyframe, Transition };
export { AssetManager, SceneManager, Layer, BackgroundLayer };
export { CharacterRig, Bone, LipSyncEngine, AnimationCycles };
export { TypographyEngine, SubtitleManager };
export { AudioEngine, AudioMixer, AudioUtils };
export { RenderEngine, FrameBuffer, VideoExporter, RenderMonitor };

// Default export
export default VideoMakerEngine;
