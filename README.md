# Animated Video Maker Engine

A professional browser-based animated video maker engine capable of producing up to 5-minute videos with timeline editing, character animation, lip-sync, and rendering capabilities.

## 🎬 Core Features

### 1. Timeline & Composition Engine
- Multi-track timeline (video, audio, text, effects layers)
- Frame-by-frame scrubbing and playback
- Keyframe animation system (position, scale, rotation, opacity)
- Scene/chapter management with transitions (cut, dissolve, wipe)
- 60fps rendering target with configurable output (24/30/60fps)

### 2. Asset & Scene Management
- Vector/raster canvas renderer (PixiJS WebGL)
- Character rig system with bones/joints for 2D characters
- Sprite sheet support and frame sequencing
- Background layers (parallax scrolling, static, video)
- Asset library with categories (shapes, props, characters, icons)

### 3. Character Animation System
- Skeletal/puppet animation with IK/FK rigs
- Lip-sync engine with phoneme mapping to mouth shapes
- Pre-built animation cycles (idle, walk, talk, gesture)
- Expression blending for emotion transitions
- Motion path animation using bezier curves

### 4. Text & Typography Animation
- Animated text effects (typewriter, fade, bounce, slide)
- Kinetic typography engine
- Custom font rendering with styles
- Subtitle/caption sync with SRT import/export

### 5. Audio Engine
- Multi-track audio mixer (voiceover, BGM, SFX)
- Audio waveform visualization
- Lip-sync from audio (phoneme detection)
- Volume keyframing and fade in/out
- Support for MP3, WAV, OGG formats

### 6. Rendering Pipeline
- Offscreen canvas / WebGL renderer
- Frame buffer system for sequential frame rendering
- Chunked rendering for memory efficiency (9,000 frames for 5min @ 30fps)
- Export via MediaRecorder API (browser) or FFmpeg (server)
- Output formats: WebM, MP4 (H.264), GIF

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## 📁 Project Structure

```
/workspace
├── index.html              # Main application UI
├── package.json            # Dependencies and scripts
├── vite.config.js          # Vite configuration
└── src/
    ├── main.js             # Engine entry point
    ├── core/
    │   └── Timeline.js     # Timeline & composition engine
    ├── renderer/
    │   └── AssetManager.js # Asset & scene management
    ├── animation/
    │   ├── CharacterAnimation.js  # Character rigs & lip-sync
    │   └── Typography.js          # Text animations
    ├── audio/
    │   └── AudioEngine.js  # Audio mixing & phoneme detection
    └── export/
        └── RenderEngine.js # Rendering pipeline & export
```

## 💻 Usage Example

```javascript
import VideoMakerEngine from './src/main.js';

// Create engine instance
const engine = new VideoMakerEngine({
  width: 1920,
  height: 1080,
  fps: 30,
  duration: 300 // 5 minutes
});

// Initialize
await engine.initialize(document.getElementById('canvasContainer'));

// Create a scene
const scene = engine.createScene({
  name: 'Scene 1',
  backgroundColor: 0x1a1a2e
});

// Add a character
const character = engine.createCharacter('Hero');
engine.addLayer(scene.id, {
  type: 'sprite',
  data: { texture: 'character.png' }
});

// Add audio with lip-sync
engine.addAudioTrack('voiceover', {
  src: '/audio/voiceover.mp3',
  type: 'voiceover'
});

await engine.setupLipSync(character, 'voiceover');

// Add animated text
const text = engine.createText('Hello World!', {
  fontSize: 48,
  fill: '#ffffff'
});
engine.animateText(text, 'typewriter', { duration: 2 });

// Play timeline
engine.play();

// Export video
await engine.renderVideo({
  onProgress: (progress) => {
    console.log(`Rendering: ${Math.round(progress.progress * 100)}%`);
  },
  onComplete: (result) => {
    console.log('Render complete!', result);
  }
});
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Renderer | PixiJS v8 (WebGL) |
| Animation | GSAP + Custom Keyframe System |
| Audio | Howler.js + Web Audio API |
| Export | MediaRecorder API / FFmpeg (WASM) |
| Build | Vite |
| State | JSON-based project format |

## ⚠️ Engineering Challenges Addressed

### Sync
- Centralized timeline drives all systems (animation, audio, text)
- Event-based architecture ensures perfect synchronization
- Frame-accurate seeking and playback

### Export Performance
- Chunked rendering (100 frames per chunk)
- Web Worker support for parallel processing
- Memory-efficient frame buffers with compression
- Progress tracking and error recovery

### Lip-Sync Accuracy
- Phoneme detection from audio waveforms
- 40+ phoneme mappings with smooth interpolation
- Real-time preview and adjustment

### Memory Management
- Asset lazy loading and unloading
- Compressed frame buffers
- Automatic garbage collection hints
- Progressive rendering for long videos

## 📦 API Reference

### VideoMakerEngine

#### Constructor Options
```javascript
{
  width: 1920,           // Canvas width
  height: 1080,          // Canvas height
  fps: 30,               // Frames per second
  duration: 300,         // Duration in seconds (5 min)
  backgroundColor: 0x000000
}
```

#### Methods
- `initialize(container)` - Initialize the engine
- `createScene(config)` - Create a new scene
- `addLayer(sceneId, config)` - Add a layer to a scene
- `loadAsset(id, src, type, category)` - Load an asset
- `addAudioTrack(id, config)` - Add an audio track
- `createCharacter(name)` - Create a character rig
- `setupLipSync(character, audioTrackId)` - Setup lip-sync
- `createText(content, style)` - Create text element
- `animateText(text, type, options)` - Animate text
- `play()` / `pause()` / `stop()` / `seek(time)` - Timeline control
- `renderVideo(options)` - Render video to frames
- `recordVideo(options)` - Record directly to video file
- `saveProject()` / `loadProject(json)` - Project management

#### Events
- `initialized` - Engine ready
- `play` / `pause` / `stop` - Playback state changes
- `tick(time)` - Every frame update
- `complete` - Timeline finished
- `renderProgress(progress)` - Rendering progress
- `renderComplete(result)` - Rendering finished
- `error(error)` - Error occurred

## 🔮 Future Enhancements

- [ ] AI scene generation from text prompts
- [ ] Auto-animate still images
- [ ] Script-to-storyboard pipeline
- [ ] Collaborative editing (CRDTs)
- [ ] Cloud storage integration
- [ ] Template system
- [ ] Advanced particle effects
- [ ] 3D layer support (Three.js integration)
- [ ] Plugin architecture

## 📄 License

MIT

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines before submitting PRs.
