/**
 * Asset & Scene Management
 * Vector/raster canvas renderer with asset library support
 */

import { Application, Sprite, Graphics, Text, Container } from 'pixi.js';

export class AssetManager {
  constructor() {
    this.assets = new Map();
    this.categories = {
      shapes: [],
      props: [],
      characters: [],
      icons: [],
      backgrounds: [],
      spritesheets: []
    };
    this.loadedCount = 0;
    this.totalCount = 0;
  }

  async loadAsset(id, src, type, category = null) {
    const asset = {
      id,
      src,
      type, // 'image', 'svg', 'spritesheet', 'video', 'audio'
      category,
      data: null,
      loaded: false
    };

    try {
      switch (type) {
        case 'spritesheet':
          asset.data = await this.loadSpritesheet(src);
          break;
        case 'svg':
          asset.data = await this.loadSVG(src);
          break;
        case 'image':
          asset.data = await this.loadImage(src);
          break;
        case 'video':
          asset.data = await this.loadVideo(src);
          break;
        default:
          asset.data = await this.loadImage(src);
      }

      asset.loaded = true;
      this.assets.set(id, asset);
      this.loadedCount++;

      if (category && this.categories[category]) {
        this.categories[category].push(asset);
      }

      return asset;
    } catch (error) {
      console.error(`Failed to load asset ${id}:`, error);
      throw error;
    }
  }

  loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  loadSVG(src) {
    return new Promise((resolve, reject) => {
      fetch(src)
        .then(response => response.text())
        .then(svgText => {
          const parser = new DOMParser();
          const svg = parser.parseFromString(svgText, 'image/svg+xml');
          resolve(svg);
        })
        .catch(reject);
    });
  }

  async loadSpritesheet(src) {
    const response = await fetch(src);
    const data = await response.json();
    return data;
  }

  loadVideo(src) {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.onloadeddata = () => resolve(video);
      video.onerror = reject;
      video.src = src;
      video.load();
    });
  }

  getAsset(id) {
    return this.assets.get(id);
  }

  getAssetsByCategory(category) {
    return this.categories[category] || [];
  }

  createSprite(assetId) {
    const asset = this.assets.get(assetId);
    if (!asset) {
      throw new Error(`Asset ${assetId} not found`);
    }
    // PIXI sprite creation handled by renderer
    return asset;
  }

  getProgress() {
    return this.totalCount > 0 ? this.loadedCount / this.totalCount : 0;
  }
}

export class SceneManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.scenes = new Map();
    this.currentScene = null;
    this.sceneHistory = [];
  }

  createScene(config) {
    const scene = {
      id: config.id || `scene_${Date.now()}`,
      name: config.name || 'Untitled Scene',
      width: config.width || 1920,
      height: config.height || 1080,
      backgroundColor: config.backgroundColor || 0x000000,
      layers: [],
      containers: new Map(),
      duration: config.duration || 5000,
      transitionIn: config.transitionIn || null,
      transitionOut: config.transitionOut || null
    };

    const mainContainer = new Container();
    scene.containers.set('main', mainContainer);

    this.scenes.set(scene.id, scene);
    return scene;
  }

  addLayer(sceneId, layerConfig) {
    const scene = this.scenes.get(sceneId);
    if (!scene) throw new Error(`Scene ${sceneId} not found`);

    const layer = {
      id: layerConfig.id || `layer_${Date.now()}`,
      type: layerConfig.type, // 'sprite', 'text', 'graphics', 'video'
      name: layerConfig.name || 'Layer',
      visible: layerConfig.visible !== false,
      locked: layerConfig.locked || false,
      blendMode: layerConfig.blendMode || 'normal',
      alpha: layerConfig.alpha !== undefined ? layerConfig.alpha : 1,
      data: layerConfig.data,
      startTime: layerConfig.startTime || 0,
      duration: layerConfig.duration || scene.duration,
      transform: {
        x: layerConfig.x || 0,
        y: layerConfig.y || 0,
        scaleX: layerConfig.scaleX || 1,
        scaleY: layerConfig.scaleY || 1,
        rotation: layerConfig.rotation || 0,
        anchorX: layerConfig.anchorX || 0,
        anchorY: layerConfig.anchorY || 0
      },
      filters: layerConfig.filters || [],
      mask: null
    };

    scene.layers.push(layer);

    // Create display object
    const displayObject = this.createDisplayObject(layer);
    layer.displayObject = displayObject;

    const parentContainer = layerConfig.parentContainer || 'main';
    const container = scene.containers.get(parentContainer);
    if (container) {
      container.addChild(displayObject);
    }

    return layer;
  }

  createDisplayObject(layer) {
    const { type, data, transform } = layer;

    switch (type) {
      case 'sprite':
        const sprite = Sprite.from(data.texture);
        sprite.anchor.set(transform.anchorX, transform.anchorY);
        return sprite;

      case 'text':
        const textOptions = {
          text: data.text || '',
          style: data.style || {}
        };
        const text = new Text(textOptions);
        text.anchor.set(transform.anchorX, transform.anchorY);
        return text;

      case 'graphics':
        const graphics = new Graphics();
        if (data.draw) {
          data.draw(graphics);
        }
        return graphics;

      case 'container':
        return new Container();

      default:
        return new Container();
    }
  }

  setCurrentScene(sceneId) {
    const scene = this.scenes.get(sceneId);
    if (!scene) throw new Error(`Scene ${sceneId} not found`);

    if (this.currentScene) {
      this.sceneHistory.push(this.currentScene);
    }

    this.currentScene = scene;
    return scene;
  }

  getCurrentScene() {
    return this.currentScene;
  }

  removeScene(sceneId) {
    const scene = this.scenes.get(sceneId);
    if (scene) {
      // Clean up containers
      for (const container of scene.containers.values()) {
        container.destroy({ children: true });
      }
      this.scenes.delete(sceneId);
    }
  }

  exportScene(sceneId) {
    const scene = this.scenes.get(sceneId);
    if (!scene) throw new Error(`Scene ${sceneId} not found`);

    return {
      id: scene.id,
      name: scene.name,
      width: scene.width,
      height: scene.height,
      backgroundColor: scene.backgroundColor,
      layers: scene.layers.map(layer => ({
        id: layer.id,
        type: layer.type,
        name: layer.name,
        visible: layer.visible,
        transform: layer.transform,
        startTime: layer.startTime,
        duration: layer.duration,
        data: layer.data
      }))
    };
  }
}

export class Layer {
  constructor(type, data) {
    this.type = type;
    this.data = data;
    this.transform = {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      anchorX: 0.5,
      anchorY: 0.5,
      opacity: 1
    };
    this.visible = true;
    this.locked = false;
  }

  setPosition(x, y) {
    this.transform.x = x;
    this.transform.y = y;
    return this;
  }

  setScale(scaleX, scaleY = scaleX) {
    this.transform.scaleX = scaleX;
    this.transform.scaleY = scaleY;
    return this;
  }

  setRotation(rotation) {
    this.transform.rotation = rotation;
    return this;
  }

  setOpacity(opacity) {
    this.transform.opacity = opacity;
    return this;
  }
}

// Background layer types
export class BackgroundLayer {
  static PARALLAX = 'parallax';
  static STATIC = 'static';
  static VIDEO = 'video';
  static GRADIENT = 'gradient';

  constructor(type, config = {}) {
    this.type = type;
    this.config = config;
    this.scrollSpeed = config.scrollSpeed || 0;
    this.offset = 0;
  }

  update(deltaTime) {
    if (this.type === BackgroundLayer.PARALLAX) {
      this.offset += this.scrollSpeed * deltaTime;
    }
  }
}
