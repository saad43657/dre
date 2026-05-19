/**
 * Audio Engine
 * Multi-track audio mixer with waveform visualization and lip-sync support
 */

import { Howl, Howler } from 'howler';

export class AudioEngine {
  constructor() {
    this.tracks = new Map();
    this.masterVolume = 1;
    this.masterMuted = false;
    this.audioContext = null;
    this.analyserNodes = new Map();
    this.gainNodes = new Map();
  }

  initializeAudioContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this.audioContext;
  }

  addTrack(id, config = {}) {
    const track = {
      id,
      type: config.type || 'sound', // 'sound', 'music', 'voiceover', 'sfx'
      src: config.src,
      howl: null,
      volume: config.volume !== undefined ? config.volume : 1,
      muted: config.muted || false,
      loop: config.loop || false,
      autoplay: config.autoplay || false,
      startTime: config.startTime || 0,
      duration: null,
      state: 'loaded', // 'loading', 'loaded', 'playing', 'paused', 'stopped'
      gainNode: null,
      analyserNode: null
    };

    if (config.src) {
      track.howl = new Howl({
        src: [config.src],
        volume: track.volume,
        loop: track.loop,
        autoplay: track.autoplay,
        html5: config.html5 || true, // Use HTML5 Audio for better performance with long files
        onload: () => {
          track.state = 'loaded';
          track.duration = track.howl.duration();
          this.emit('trackLoaded', { trackId: id, duration: track.duration });
        },
        onloaderror: (err) => {
          track.state = 'error';
          this.emit('trackError', { trackId: id, error: err });
        },
        onend: () => {
          this.emit('trackEnded', { trackId: id });
        }
      });
    }

    this.tracks.set(id, track);
    this.setupAudioNodes(track);
    
    return track;
  }

  setupAudioNodes(track) {
    try {
      const ctx = this.initializeAudioContext();
      
      // Create gain node for volume control
      const gainNode = ctx.createGain();
      gainNode.gain.value = track.muted ? 0 : track.volume;
      track.gainNode = gainNode;
      this.gainNodes.set(track.id, gainNode);

      // Create analyser node for waveform visualization
      const analyserNode = ctx.createAnalyser();
      analyserNode.fftSize = 2048;
      track.analyserNode = analyserNode;
      this.analyserNodes.set(track.id, analyserNode);

      // Connect nodes (note: this requires Web Audio API integration with Howler)
      // This is a simplified setup - full integration requires accessing Howler's internal nodes
    } catch (error) {
      console.warn('Web Audio API not fully available:', error);
    }
  }

  play(trackId, options = {}) {
    const track = this.tracks.get(trackId);
    if (!track || !track.howl) {
      throw new Error(`Track ${trackId} not found or not loaded`);
    }

    const seek = options.seek || 0;
    track.howl.seek(seek);
    track.howl.play();
    track.state = 'playing';
    
    this.emit('trackPlaying', { trackId });
    return track.howl.id();
  }

  pause(trackId) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      track.howl.pause();
      track.state = 'paused';
      this.emit('trackPaused', { trackId });
    }
  }

  stop(trackId) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      track.howl.stop();
      track.state = 'stopped';
      this.emit('trackStopped', { trackId });
    }
  }

  seek(trackId, time) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      track.howl.seek(time);
      this.emit('trackSeeked', { trackId, time });
    }
  }

  getSeek(trackId) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      return track.howl.seek();
    }
    return 0;
  }

  setVolume(trackId, volume) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      track.volume = Math.max(0, Math.min(1, volume));
      track.howl.volume(track.volume);
      
      if (track.gainNode) {
        track.gainNode.gain.value = track.muted ? 0 : track.volume;
      }
      
      this.emit('volumeChanged', { trackId, volume: track.volume });
    }
  }

  mute(trackId, muted = true) {
    const track = this.tracks.get(trackId);
    if (track) {
      track.muted = muted;
      
      if (track.howl) {
        track.howl.mute(muted);
      }
      
      if (track.gainNode) {
        track.gainNode.gain.value = muted ? 0 : track.volume;
      }
      
      this.emit('muteChanged', { trackId, muted });
    }
  }

  setMasterVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    Howler.volume(this.masterVolume);
    this.emit('masterVolumeChanged', { volume: this.masterVolume });
  }

  muteAll(muted = true) {
    this.masterMuted = muted;
    Howler.mute(muted);
    this.emit('masterMuteChanged', { muted });
  }

  fade(trackId, fromVolume, toVolume, duration) {
    const track = this.tracks.get(trackId);
    if (!track || !track.howl) return;

    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const currentVolume = fromVolume + (toVolume - fromVolume) * progress;
      
      this.setVolume(trackId, currentVolume);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.emit('fadeComplete', { trackId });
      }
    };

    requestAnimationFrame(animate);
  }

  fadeIn(trackId, duration = 1000) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      this.fade(trackId, 0, track.volume, duration);
      this.play(trackId);
    }
  }

  fadeOut(trackId, duration = 1000) {
    const track = this.tracks.get(trackId);
    if (track && track.howl) {
      this.fade(trackId, track.volume, 0, duration);
      setTimeout(() => this.stop(trackId), duration);
    }
  }

  getWaveformData(trackId, fftSize = 256) {
    const track = this.tracks.get(trackId);
    if (!track || !track.analyserNode) {
      return new Uint8Array(fftSize).fill(0);
    }

    const analyser = track.analyserNode;
    analyser.fftSize = fftSize * 2;
    const dataArray = new Uint8Array(fftSize);
    analyser.getByteFrequencyData(dataArray);
    
    return dataArray;
  }

  getTimeDomainData(trackId, fftSize = 256) {
    const track = this.tracks.get(trackId);
    if (!track || !track.analyserNode) {
      return new Uint8Array(fftSize).fill(128);
    }

    const analyser = track.analyserNode;
    analyser.fftSize = fftSize * 2;
    const dataArray = new Uint8Array(fftSize);
    analyser.getByteTimeDomainData(dataArray);
    
    return dataArray;
  }

  async detectPhonemes(trackId) {
    const track = this.tracks.get(trackId);
    if (!track || !track.howl) {
      throw new Error(`Track ${trackId} not found`);
    }

    // Load audio as ArrayBuffer for analysis
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', track.howl._src, true);
      xhr.responseType = 'arraybuffer';
      
      xhr.onload = async () => {
        try {
          const ctx = this.initializeAudioContext();
          const audioBuffer = await ctx.decodeAudioData(xhr.response);
          
          // Simple phoneme detection based on audio features
          const phonemes = this.analyzeAudioForPhonemes(audioBuffer);
          resolve(phonemes);
        } catch (error) {
          reject(error);
        }
      };
      
      xhr.onerror = reject;
      xhr.send();
    });
  }

  analyzeAudioForPhonemes(audioBuffer) {
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const phonemes = [];
    
    const windowSize = Math.floor(sampleRate * 0.03); // 30ms windows
    const hopSize = Math.floor(sampleRate * 0.01); // 10ms hop
    
    for (let i = 0; i < channelData.length - windowSize; i += hopSize) {
      const time = i / sampleRate;
      const segment = channelData.slice(i, i + windowSize);
      
      // Calculate audio features
      const energy = segment.reduce((sum, sample) => sum + sample * sample, 0) / segment.length;
      let zeroCrossings = 0;
      for (let j = 1; j < segment.length; j++) {
        if ((segment[j] >= 0 && segment[j-1] < 0) || (segment[j] < 0 && segment[j-1] >= 0)) {
          zeroCrossings++;
        }
      }
      const zcr = zeroCrossings / segment.length;
      
      // Simple phoneme classification (in production, use ML models)
      let phoneme = 'rest';
      if (energy < 0.001) {
        phoneme = 'rest';
      } else if (zcr > 0.1) {
        phoneme = 'S';
      } else if (energy > 0.1) {
        phoneme = 'AA';
      } else if (energy > 0.05) {
        phoneme = 'EH';
      } else {
        phoneme = 'AH';
      }
      
      phonemes.push({
        time,
        phoneme,
        confidence: Math.min(1, energy * 10),
        duration: 0.01
      });
    }
    
    return phonemes;
  }

  removeTrack(trackId) {
    const track = this.tracks.get(trackId);
    if (track) {
      this.stop(trackId);
      if (track.howl) {
        track.howl.unload();
      }
      this.tracks.delete(trackId);
      this.gainNodes.delete(trackId);
      this.analyserNodes.delete(trackId);
      this.emit('trackRemoved', { trackId });
    }
  }

  exportMix(options = {}) {
    // In production, this would use Web Audio API to mix all tracks
    // and export as audio file using MediaRecorder or similar
    console.warn('Export mix not fully implemented - requires server-side processing');
    return null;
  }

  // Event system
  listeners = new Map();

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

  dispose() {
    for (const [trackId] of this.tracks) {
      this.removeTrack(trackId);
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}

export class AudioMixer {
  constructor(audioEngine) {
    this.audioEngine = audioEngine;
    this.channels = {
      music: { volume: 0.7, muted: false },
      voiceover: { volume: 1, muted: false },
      sfx: { volume: 0.8, muted: false }
    };
  }

  setChannelVolume(channel, volume) {
    if (this.channels[channel]) {
      this.channels[channel].volume = volume;
      // Apply to all tracks in this channel
      for (const [trackId, track] of this.audioEngine.tracks) {
        if (track.type === channel) {
          this.audioEngine.setVolume(trackId, volume);
        }
      }
    }
  }

  muteChannel(channel, muted = true) {
    if (this.channels[channel]) {
      this.channels[channel].muted = muted;
      for (const [trackId, track] of this.audioEngine.tracks) {
        if (track.type === channel) {
          this.audioEngine.mute(trackId, muted);
        }
      }
    }
  }

  duckMusic(voiceoverTrackId, reduction = 0.3, duration = 500) {
    // Reduce music volume when voiceover plays
    const musicTracks = Array.from(this.audioEngine.tracks.values())
      .filter(t => t.type === 'music');
    
    for (const track of musicTracks) {
      const targetVolume = track.volume * (1 - reduction);
      this.audioEngine.fade(track.id, track.volume, targetVolume, duration);
    }
  }

  unduckMusic(duration = 500) {
    // Restore music volume after voiceover
    const musicTracks = Array.from(this.audioEngine.tracks.values())
      .filter(t => t.type === 'music');
    
    for (const track of musicTracks) {
      const originalVolume = this.channels.music.volume;
      this.audioEngine.fade(track.id, track.volume, originalVolume, duration);
    }
  }
}

// Audio format utilities
export class AudioUtils {
  static SUPPORTED_FORMATS = ['mp3', 'wav', 'ogg', 'webm', 'm4a', 'aac'];

  static detectFormat(src) {
    const ext = src.split('.').pop().toLowerCase();
    return this.SUPPORTED_FORMATS.includes(ext) ? ext : null;
  }

  static formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  }

  static normalizeVolume(samples, targetPeak = 0.95) {
    let maxSample = 0;
    for (const sample of samples) {
      maxSample = Math.max(maxSample, Math.abs(sample));
    }
    
    if (maxSample === 0) return samples;
    
    const gain = targetPeak / maxSample;
    return samples.map(s => s * gain);
  }
}
