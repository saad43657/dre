/**
 * Timeline & Composition Engine
 * Multi-track timeline with keyframe animation system
 */

export class Timeline {
  constructor(fps = 30, duration = 300) {
    this.fps = fps;
    this.duration = duration; // in seconds
    this.currentTime = 0;
    this.isPlaying = false;
    this.tracks = [];
    this.scenes = [];
    this.currentSceneIndex = 0;
    this.listeners = new Map();
    this.animationFrameId = null;
    this.lastFrameTime = 0;
  }

  addTrack(type, options = {}) {
    const track = {
      id: `track_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type, // 'video', 'audio', 'text', 'effects'
      name: options.name || `${type} ${this.tracks.length + 1}`,
      layers: [],
      visible: true,
      locked: false,
      volume: type === 'audio' ? 1 : undefined,
      muted: false
    };
    this.tracks.push(track);
    this.emit('trackAdded', track);
    return track;
  }

  removeTrack(trackId) {
    const index = this.tracks.findIndex(t => t.id === trackId);
    if (index !== -1) {
      this.tracks.splice(index, 1);
      this.emit('trackRemoved', trackId);
    }
  }

  addLayer(trackId, layerData) {
    const track = this.tracks.find(t => t.id === trackId);
    if (!track) throw new Error(`Track ${trackId} not found`);

    const layer = {
      id: `layer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...layerData,
      startTime: layerData.startTime || 0,
      duration: layerData.duration || 5,
      keyframes: {},
      transform: {
        x: layerData.x || 0,
        y: layerData.y || 0,
        scale: layerData.scale || 1,
        rotation: layerData.rotation || 0,
        opacity: layerData.opacity !== undefined ? layerData.opacity : 1
      }
    };

    track.layers.push(layer);
    this.emit('layerAdded', { trackId, layer });
    return layer;
  }

  addKeyframe(layerId, property, time, value, easing = 'linear') {
    for (const track of this.tracks) {
      const layer = track.layers.find(l => l.id === layerId);
      if (layer) {
        if (!layer.keyframes[property]) {
          layer.keyframes[property] = [];
        }
        layer.keyframes[property].push({ time, value, easing });
        layer.keyframes[property].sort((a, b) => a.time - b.time);
        this.emit('keyframeAdded', { layerId, property, time, value });
        return;
      }
    }
    throw new Error(`Layer ${layerId} not found`);
  }

  getValueAtTime(layerId, property, time) {
    for (const track of this.tracks) {
      const layer = track.layers.find(l => l.id === layerId);
      if (layer && layer.keyframes[property]) {
        const keyframes = layer.keyframes[property];
        if (keyframes.length === 0) return null;
        if (time <= keyframes[0].time) return keyframes[0].value;
        if (time >= keyframes[keyframes.length - 1].time) {
          return keyframes[keyframes.length - 1].value;
        }

        for (let i = 0; i < keyframes.length - 1; i++) {
          if (time >= keyframes[i].time && time < keyframes[i + 1].time) {
            const start = keyframes[i];
            const end = keyframes[i + 1];
            const progress = (time - start.time) / (end.time - start.time);
            return this.interpolate(start.value, end.value, progress, start.easing);
          }
        }
      }
    }
    return null;
  }

  interpolate(start, end, progress, easing) {
    switch (easing) {
      case 'easeInOut':
        progress = progress < 0.5 
          ? 2 * progress * progress 
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        break;
      case 'easeOut':
        progress = 1 - Math.pow(1 - progress, 2);
        break;
      case 'bounce':
        if (progress < 1 / 2.75) {
          progress = 7.5625 * progress * progress;
        } else if (progress < 2 / 2.75) {
          progress = 7.5625 * (progress -= 1.5 / 2.75) * progress + 0.75;
        } else if (progress < 2.5 / 2.75) {
          progress = 7.5625 * (progress -= 2.25 / 2.75) * progress + 0.9375;
        } else {
          progress = 7.5625 * (progress -= 2.625 / 2.75) * progress + 0.984375;
        }
        break;
    }
    return start + (end - start) * progress;
  }

  addScene(sceneData) {
    const scene = {
      id: `scene_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: sceneData.name || `Scene ${this.scenes.length + 1}`,
      duration: sceneData.duration || 5,
      transition: sceneData.transition || 'cut',
      transitionDuration: sceneData.transitionDuration || 0.5,
      layers: []
    };
    this.scenes.push(scene);
    this.emit('sceneAdded', scene);
    return scene;
  }

  play() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.lastFrameTime = performance.now();
    this.tick();
    this.emit('play');
  }

  pause() {
    this.isPlaying = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.emit('pause');
  }

  stop() {
    this.pause();
    this.currentTime = 0;
    this.emit('stop');
  }

  seek(time) {
    this.currentTime = Math.max(0, Math.min(time, this.duration));
    this.emit('seek', this.currentTime);
  }

  tick() {
    if (!this.isPlaying) return;

    const now = performance.now();
    const deltaTime = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;

    this.currentTime += deltaTime;
    if (this.currentTime >= this.duration) {
      this.currentTime = this.duration;
      this.pause();
      this.emit('complete');
      return;
    }

    this.emit('tick', this.currentTime);
    this.animationFrameId = requestAnimationFrame(() => this.tick());
  }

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

  toJSON() {
    return {
      fps: this.fps,
      duration: this.duration,
      tracks: this.tracks,
      scenes: this.scenes
    };
  }

  static fromJSON(json) {
    const timeline = new Timeline(json.fps, json.duration);
    timeline.tracks = json.tracks || [];
    timeline.scenes = json.scenes || [];
    return timeline;
  }
}

export class Keyframe {
  constructor(property, time, value, easing = 'linear') {
    this.property = property;
    this.time = time;
    this.value = value;
    this.easing = easing;
  }
}

export class Transition {
  static CUT = 'cut';
  static DISSOLVE = 'dissolve';
  static WIPE = 'wipe';
  static FADE = 'fade';
  static SLIDE = 'slide';
}
