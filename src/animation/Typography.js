/**
 * Text & Typography Animation
 * Kinetic typography with animated text effects
 */

import { Text, TextStyle } from 'pixi.js';
import gsap from 'gsap';

export class TypographyEngine {
  constructor() {
    this.animations = new Map();
    this.textObjects = new Map();
    
    this.presets = {
      typewriter: this.createTypewriterEffect.bind(this),
      fade: this.createFadeEffect.bind(this),
      bounce: this.createBounceEffect.bind(this),
      slide: this.createSlideEffect.bind(this),
      scale: this.createScaleEffect.bind(this),
      rotate: this.createRotateEffect.bind(this),
      glitch: this.createGlitchEffect.bind(this),
      wave: this.createWaveEffect.bind(this),
      scramble: this.createScrambleEffect.bind(this),
      kinetic: this.createKineticEffect.bind(this)
    };
  }

  createText(content, style = {}) {
    const defaultStyle = {
      fontFamily: 'Arial',
      fontSize: 48,
      fontWeight: 'bold',
      fill: '#ffffff',
      align: 'center',
      stroke: '#000000',
      strokeThickness: 0,
      dropShadow: false,
      dropShadowColor: '#000000',
      dropShadowBlur: 4,
      dropShadowAngle: Math.PI / 6,
      dropShadowDistance: 2,
      wordWrap: true,
      wordWrapWidth: 800,
      breakWords: true,
      leading: 10,
      letterSpacing: 0
    };

    const mergedStyle = { ...defaultStyle, ...style };
    const textStyle = new TextStyle(mergedStyle);
    const text = new Text(content, textStyle);
    text.anchor.set(0.5);

    return text;
  }

  animateText(text, animationType, options = {}) {
    const animator = this.presets[animationType];
    if (!animator) {
      console.warn(`Animation type "${animationType}" not found`);
      return null;
    }

    const animation = animator(text, options);
    this.animations.set(text.uid || text.id, animation);
    return animation;
  }

  createTypewriterEffect(text, options = {}) {
    const {
      duration = 2,
      delay = 0,
      onComplete = null,
      cursor = '|'
    } = options;

    const originalText = text.text;
    text.text = '';
    
    if (cursor) {
      text.text = cursor;
    }

    let charIndex = 0;
    const charsPerSecond = originalText.length / duration;
    const charDelay = 1 / charsPerSecond;

    const timeline = gsap.timeline({
      delay,
      onComplete: () => {
        if (cursor) {
          text.text = originalText;
        }
        if (onComplete) onComplete();
      }
    });

    for (let i = 0; i < originalText.length; i++) {
      timeline.add(() => {
        if (cursor) {
          text.text = originalText.substring(0, i + 1) + cursor;
        } else {
          text.text = originalText.substring(0, i + 1);
        }
      }, i * charDelay);
    }

    return { type: 'typewriter', timeline, text };
  }

  createFadeEffect(text, options = {}) {
    const {
      duration = 1,
      delay = 0,
      fromAlpha = 0,
      toAlpha = 1,
      ease = 'power2.out',
      onComplete = null
    } = options;

    text.alpha = fromAlpha;

    const timeline = gsap.to(text, {
      alpha: toAlpha,
      duration,
      delay,
      ease,
      onComplete
    });

    return { type: 'fade', timeline, text };
  }

  createBounceEffect(text, options = {}) {
    const {
      duration = 1,
      delay = 0,
      bounces = 3,
      height = 50,
      onComplete = null
    } = options;

    const startY = text.y;
    const timeline = gsap.timeline({
      delay,
      onComplete
    });

    for (let i = 0; i < bounces; i++) {
      const bounceDuration = duration / Math.pow(2, i);
      const bounceHeight = height / Math.pow(2, i);
      
      timeline.to(text, {
        y: startY - bounceHeight,
        duration: bounceDuration / 2,
        ease: 'power1.out'
      });
      
      timeline.to(text, {
        y: startY,
        duration: bounceDuration / 2,
        ease: 'bounce.out'
      });
    }

    return { type: 'bounce', timeline, text };
  }

  createSlideEffect(text, options = {}) {
    const {
      duration = 1,
      delay = 0,
      direction = 'left', // left, right, up, down
      distance = 100,
      fromOpacity = 0,
      toOpacity = 1,
      ease = 'power3.out',
      onComplete = null
    } = options;

    const startX = text.x;
    const startY = text.y;

    switch (direction) {
      case 'left':
        text.x += distance;
        break;
      case 'right':
        text.x -= distance;
        break;
      case 'up':
        text.y += distance;
        break;
      case 'down':
        text.y -= distance;
        break;
    }

    text.alpha = fromOpacity;

    const timeline = gsap.timeline({
      delay,
      onComplete
    });

    timeline.to(text, {
      x: startX,
      y: startY,
      alpha: toOpacity,
      duration,
      ease
    });

    return { type: 'slide', timeline, text };
  }

  createScaleEffect(text, options = {}) {
    const {
      duration = 0.5,
      delay = 0,
      fromScale = 0,
      toScale = 1,
      ease = 'back.out(1.7)',
      onComplete = null
    } = options;

    text.scale.set(fromScale);

    const timeline = gsap.to(text.scale, {
      x: toScale,
      y: toScale,
      duration,
      delay,
      ease,
      onComplete
    });

    return { type: 'scale', timeline, text };
  }

  createRotateEffect(text, options = {}) {
    const {
      duration = 1,
      delay = 0,
      fromRotation = 0,
      toRotation = Math.PI * 2,
      ease = 'power2.inOut',
      onComplete = null
    } = options;

    text.rotation = fromRotation;

    const timeline = gsap.to(text, {
      rotation: toRotation,
      duration,
      delay,
      ease,
      onComplete
    });

    return { type: 'rotate', timeline, text };
  }

  createGlitchEffect(text, options = {}) {
    const {
      duration = 2,
      delay = 0,
      intensity = 10,
      frequency = 0.1,
      onComplete = null
    } = options;

    const originalX = text.x;
    const originalY = text.y;
    const originalSkew = text.skew ? { x: text.skew.x, y: text.skew.y } : { x: 0, y: 0 };

    const glitchInterval = setInterval(() => {
      if (Math.random() > 0.5) {
        text.x = originalX + (Math.random() - 0.5) * intensity;
        text.y = originalY + (Math.random() - 0.5) * intensity;
        
        if (text.skew) {
          text.skew.x = (Math.random() - 0.5) * 0.1;
          text.skew.y = (Math.random() - 0.5) * 0.1;
        }
      }
    }, frequency * 1000);

    setTimeout(() => {
      clearInterval(glitchInterval);
      text.x = originalX;
      text.y = originalY;
      if (text.skew) {
        text.skew.x = originalSkew.x;
        text.skew.y = originalSkew.y;
      }
      if (onComplete) onComplete();
    }, duration * 1000);

    return { 
      type: 'glitch', 
      interval: glitchInterval, 
      text,
      stop: () => {
        clearInterval(glitchInterval);
        text.x = originalX;
        text.y = originalY;
      }
    };
  }

  createWaveEffect(text, options = {}) {
    const {
      duration = 2,
      delay = 0,
      amplitude = 20,
      frequency = 1,
      onComplete = null
    } = options;

    const originalY = text.y;
    const startTime = Date.now() / 1000;

    const animate = () => {
      const elapsed = (Date.now() / 1000) - startTime;
      text.y = originalY + Math.sin(elapsed * frequency * Math.PI * 2) * amplitude;

      if (elapsed < duration) {
        requestAnimationFrame(animate);
      } else {
        text.y = originalY;
        if (onComplete) onComplete();
      }
    };

    setTimeout(animate, delay * 1000);

    return { type: 'wave', animate, text };
  }

  createScrambleEffect(text, options = {}) {
    const {
      duration = 1,
      delay = 0,
      characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*',
      onComplete = null
    } = options;

    const originalText = text.text;
    const scrambleInterval = setInterval(() => {
      let scrambled = '';
      for (let i = 0; i < originalText.length; i++) {
        if (originalText[i] === ' ') {
          scrambled += ' ';
        } else {
          scrambled += characters.charAt(Math.floor(Math.random() * characters.length));
        }
      }
      text.text = scrambled;
    }, 50);

    setTimeout(() => {
      clearInterval(scrambleInterval);
      text.text = originalText;
      if (onComplete) onComplete();
    }, duration * 1000);

    return { 
      type: 'scramble', 
      interval: scrambleInterval, 
      text,
      stop: () => {
        clearInterval(scrambleInterval);
        text.text = originalText;
      }
    };
  }

  createKineticEffect(text, options = {}) {
    const {
      duration = 3,
      delay = 0,
      movements = [],
      onComplete = null
    } = options;

    const defaultMovements = [
      { scale: 1.5, rotation: 0, x: 0, y: -50, duration: 0.5 },
      { scale: 1, rotation: Math.PI / 4, x: 0, y: 0, duration: 0.5 },
      { scale: 1.2, rotation: 0, x: 50, y: 0, duration: 0.5 },
      { scale: 1, rotation: 0, x: 0, y: 0, duration: 0.5 }
    ];

    const sequence = movements.length > 0 ? movements : defaultMovements;
    const timeline = gsap.timeline({
      delay,
      onComplete
    });

    const originalX = text.x;
    const originalY = text.y;

    sequence.forEach(move => {
      timeline.to(text, {
        scaleX: move.scale || 1,
        scaleY: move.scale || 1,
        rotation: move.rotation !== undefined ? move.rotation : text.rotation,
        x: originalX + (move.x || 0),
        y: originalY + (move.y || 0),
        duration: move.duration || 0.5,
        ease: move.ease || 'power2.inOut'
      });
    });

    return { type: 'kinetic', timeline, text };
  }

  stopAnimation(text) {
    const id = text.uid || text.id;
    const animation = this.animations.get(id);
    if (animation) {
      if (animation.timeline) {
        animation.timeline.kill();
      }
      if (animation.interval) {
        clearInterval(animation.interval);
      }
      if (animation.stop) {
        animation.stop();
      }
      this.animations.delete(id);
    }
  }

  stopAllAnimations() {
    for (const [id, animation] of this.animations) {
      if (animation.timeline) {
        animation.timeline.kill();
      }
      if (animation.interval) {
        clearInterval(animation.interval);
      }
      if (animation.stop) {
        animation.stop();
      }
    }
    this.animations.clear();
  }
}

export class SubtitleManager {
  constructor(timeline) {
    this.timeline = timeline;
    this.subtitles = [];
    this.currentSubtitleIndex = -1;
    this.subtitleText = null;
    this.visible = false;
  }

  addSubtitle(startTime, endTime, text, style = {}) {
    const subtitle = {
      id: `subtitle_${this.subtitles.length}`,
      startTime,
      endTime,
      text,
      style: {
        fontSize: 24,
        fontFamily: 'Arial',
        fill: '#ffffff',
        stroke: '#000000',
        strokeThickness: 4,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        padding: 10,
        borderRadius: 5,
        ...style
      }
    };

    this.subtitles.push(subtitle);
    this.subtitles.sort((a, b) => a.startTime - b.startTime);
    
    return subtitle;
  }

  importSRT(srtContent) {
    const lines = srtContent.split('\n');
    const subtitles = [];
    let currentSubtitle = null;
    let lineIndex = 0;

    while (lineIndex < lines.length) {
      const line = lines[lineIndex].trim();

      if (/^\d+$/.test(line)) {
        if (currentSubtitle) {
          subtitles.push(currentSubtitle);
        }
        currentSubtitle = { id: `subtitle_${subtitles.length}` };
        lineIndex++;
      } else if (line.includes('-->')) {
        const [start, end] = line.split(' --> ').map(time => this.parseSRTTime(time));
        currentSubtitle.startTime = start;
        currentSubtitle.endTime = end;
        lineIndex++;
      } else if (line && currentSubtitle) {
        if (!currentSubtitle.text) {
          currentSubtitle.text = line;
        } else {
          currentSubtitle.text += '\n' + line;
        }
        lineIndex++;
      } else {
        lineIndex++;
      }
    }

    if (currentSubtitle) {
      subtitles.push(currentSubtitle);
    }

    this.subtitles = [...this.subtitles, ...subtitles];
    return subtitles;
  }

  parseSRTTime(timeStr) {
    const match = timeStr.match(/(\d{2}):(\d{2}):(\d{2}),(\d{3})/);
    if (!match) return 0;

    const [, hours, minutes, seconds, milliseconds] = match;
    return parseInt(hours) * 3600 + 
           parseInt(minutes) * 60 + 
           parseInt(seconds) + 
           parseInt(milliseconds) / 1000;
  }

  update(currentTime) {
    // Find current subtitle
    let newIndex = -1;
    for (let i = 0; i < this.subtitles.length; i++) {
      const sub = this.subtitles[i];
      if (currentTime >= sub.startTime && currentTime <= sub.endTime) {
        newIndex = i;
        break;
      }
    }

    if (newIndex !== this.currentSubtitleIndex) {
      this.currentSubtitleIndex = newIndex;
      
      if (newIndex >= 0) {
        this.showSubtitle(this.subtitles[newIndex]);
      } else {
        this.hideSubtitle();
      }
    }
  }

  showSubtitle(subtitle) {
    if (this.subtitleText) {
      this.subtitleText.text = subtitle.text;
      this.subtitleText.visible = true;
    } else {
      this.subtitleText = new Text(subtitle.text, new TextStyle(subtitle.style));
      this.subtitleText.anchor.set(0.5);
      this.subtitleText.visible = true;
    }
    this.visible = true;
  }

  hideSubtitle() {
    if (this.subtitleText) {
      this.subtitleText.visible = false;
    }
    this.visible = false;
  }

  getSubtitles() {
    return this.subtitles;
  }

  exportSRT() {
    return this.subtitles.map((sub, index) => {
      const start = this.formatSRTTime(sub.startTime);
      const end = this.formatSRTTime(sub.endTime);
      return `${index + 1}\n${start} --> ${end}\n${sub.text}`;
    }).join('\n\n');
  }

  formatSRTTime(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);

    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }
}
