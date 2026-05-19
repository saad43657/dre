/**
 * Character Animation System
 * Skeletal/puppet animation with IK/FK rigs and lip-sync
 */

import { Container, Sprite } from 'pixi.js';

export class Bone {
  constructor(name, length = 100) {
    this.name = name;
    this.length = length;
    this.rotation = 0;
    this.position = { x: 0, y: 0 };
    this.parent = null;
    this.children = [];
    this.constraints = {
      minRotation: null,
      maxRotation: null,
      minLength: null,
      maxLength: null
    };
    this.ikEnabled = false;
    this.ikTarget = null;
  }

  addChild(bone) {
    bone.parent = this;
    this.children.push(bone);
    return bone;
  }

  setConstraints(minRot, maxRot, minLen, maxLen) {
    this.constraints = {
      minRotation: minRot,
      maxRotation: maxRot,
      minLength: minLen,
      maxLength: maxLen
    };
    return this;
  }

  enableIK(target = null) {
    this.ikEnabled = true;
    this.ikTarget = target;
    return this;
  }

  updateFK() {
    if (this.parent) {
      const parentAngle = this.parent.getTotalRotation();
      this.position.x = this.parent.position.x + Math.cos(parentAngle) * this.parent.length;
      this.position.y = this.parent.position.y + Math.sin(parentAngle) * this.parent.length;
    }

    for (const child of this.children) {
      child.updateFK();
    }
  }

  getTotalRotation() {
    let total = this.rotation;
    let current = this.parent;
    while (current) {
      total += current.rotation;
      current = current.parent;
    }
    return total;
  }

  applyConstraints() {
    if (this.constraints.minRotation !== null && this.rotation < this.constraints.minRotation) {
      this.rotation = this.constraints.minRotation;
    }
    if (this.constraints.maxRotation !== null && this.rotation > this.constraints.maxRotation) {
      this.rotation = this.constraints.maxRotation;
    }
  }

  solveIK(targetX, targetY) {
    if (!this.ikEnabled || !this.ikTarget) return;

    const target = { x: targetX, y: targetY };
    
    // Simple two-bone IK solver (CCD algorithm)
    let iterations = 10;
    const epsilon = 0.1;

    while (iterations-- > 0) {
      for (let i = this.getChainLength() - 1; i >= 0; i--) {
        const bone = this.getBoneInChain(i);
        if (!bone) continue;

        const toEnd = {
          x: this.getEndPosition().x - bone.position.x,
          y: this.getEndPosition().y - bone.position.y
        };

        const toTarget = {
          x: target.x - bone.position.x,
          y: target.y - bone.position.y
        };

        const angleToEnd = Math.atan2(toEnd.y, toEnd.x);
        const angleToTarget = Math.atan2(toTarget.y, toTarget.x);
        const angleDiff = angleToTarget - angleToEnd;

        bone.rotation += angleDiff * 0.1;
        bone.applyConstraints();
        bone.updateFK();
      }

      const endPos = this.getEndPosition();
      const dist = Math.hypot(endPos.x - target.x, endPos.y - target.y);
      if (dist < epsilon) break;
    }
  }

  getChainLength() {
    let length = 1;
    let current = this;
    while (current.parent && current.parent !== current) {
      length++;
      current = current.parent;
    }
    return length;
  }

  getBoneInChain(index) {
    let current = this;
    let count = 0;
    
    // Navigate to root
    while (current.parent && current.parent !== current) {
      current = current.parent;
    }
    
    // Navigate down to index
    const bones = this.collectChainBones();
    return bones[index] || null;
  }

  collectChainBones() {
    const bones = [];
    let current = this;
    
    // Go to root first
    while (current.parent && current.parent !== current) {
      current = current.parent;
    }
    
    // Collect all bones in chain
    const collect = (bone) => {
      bones.push(bone);
      for (const child of bone.children) {
        collect(child);
      }
    };
    
    collect(current);
    return bones;
  }

  getEndPosition() {
    let current = this;
    while (current.children.length > 0) {
      current = current.children[0];
    }
    
    return {
      x: current.position.x + Math.cos(current.getTotalRotation()) * current.length,
      y: current.position.y + Math.sin(current.getTotalRotation()) * current.length
    };
  }
}

export class CharacterRig {
  constructor(name) {
    this.name = name;
    this.bones = new Map();
    this.rootBone = null;
    this.container = new Container();
    this.sprites = new Map();
    this.expressions = new Map();
    this.currentExpression = null;
    this.motionPaths = new Map();
  }

  addBone(name, length, parentName = null) {
    const bone = new Bone(name, length);
    
    if (parentName) {
      const parent = this.bones.get(parentName);
      if (parent) {
        parent.addChild(bone);
      }
    } else if (!this.rootBone) {
      this.rootBone = bone;
    }

    this.bones.set(name, bone);
    return bone;
  }

  createHumanoidRig() {
    // Root
    this.addBone('root', 0);
    
    // Spine
    this.addBone('spine', 80, 'root');
    this.addBone('chest', 70, 'spine');
    this.addBone('neck', 30, 'chest');
    this.addBone('head', 50, 'neck');
    
    // Left arm
    this.addBone('l_shoulder', 20, 'chest');
    this.addBone('l_upperArm', 60, 'l_shoulder');
    this.addBone('l_lowerArm', 60, 'l_upperArm');
    this.addBone('l_hand', 30, 'l_lowerArm');
    
    // Right arm
    this.addBone('r_shoulder', -20, 'chest');
    this.addBone('r_upperArm', 60, 'r_shoulder');
    this.addBone('r_lowerArm', 60, 'r_upperArm');
    this.addBone('r_hand', 30, 'r_lowerArm');
    
    // Hips and legs
    this.addBone('hips', 40, 'spine');
    
    this.addBone('l_hip', 20, 'hips');
    this.addBone('l_upperLeg', 80, 'l_hip');
    this.addBone('l_lowerLeg', 80, 'l_upperLeg');
    this.addBone('l_foot', 40, 'l_lowerLeg');
    
    this.addBone('r_hip', -20, 'hips');
    this.addBone('r_upperLeg', 80, 'r_hip');
    this.addBone('r_lowerLeg', 80, 'r_upperLeg');
    this.addBone('r_foot', 40, 'r_lowerLeg');

    return this;
  }

  attachSprite(boneName, sprite, offsetX = 0, offsetY = 0) {
    const bone = this.bones.get(boneName);
    if (!bone) throw new Error(`Bone ${boneName} not found`);

    const spriteContainer = new Container();
    spriteContainer.addChild(sprite);
    spriteContainer.position.set(offsetX, offsetY);
    
    this.sprites.set(boneName, spriteContainer);
    this.container.addChild(spriteContainer);
    
    return spriteContainer;
  }

  update(deltaTime) {
    if (this.rootBone) {
      this.rootBone.updateFK();
    }
    
    // Update sprite positions based on bones
    for (const [boneName, sprite] of this.sprites) {
      const bone = this.bones.get(boneName);
      if (bone) {
        sprite.position.set(bone.position.x, bone.position.y);
        sprite.rotation = bone.getTotalRotation();
      }
    }
  }

  setExpression(expressionName) {
    const expression = this.expressions.get(expressionName);
    if (expression) {
      this.currentExpression = expressionName;
      this.applyExpression(expression);
    }
  }

  addExpression(name, config) {
    this.expressions.set(name, config);
    return this;
  }

  applyExpression(expression) {
    // Apply facial expression by modifying head/face bones
    for (const [boneName, rotation] of Object.entries(expression.boneRotations || {})) {
      const bone = this.bones.get(boneName);
      if (bone) {
        bone.rotation = rotation;
      }
    }
  }

  blendExpressions(fromExpr, toExpr, progress) {
    const from = this.expressions.get(fromExpr);
    const to = this.expressions.get(toExpr);
    
    if (!from || !to) return;

    const blended = {};
    const allBones = new Set([
      ...Object.keys(from.boneRotations || {}),
      ...Object.keys(to.boneRotations || {})
    ]);

    for (const boneName of allBones) {
      const fromRot = from.boneRotations?.[boneName] || 0;
      const toRot = to.boneRotations?.[boneName] || 0;
      blended[boneName] = fromRot + (toRot - fromRot) * progress;
    }

    this.applyExpression({ boneRotations: blended });
  }

  addMotionPath(name, pathPoints) {
    this.motionPaths.set(name, {
      points: pathPoints,
      currentIndex: 0
    });
    return this;
  }

  followMotionPath(boneName, pathName, progress) {
    const path = this.motionPaths.get(pathName);
    const bone = this.bones.get(boneName);
    
    if (!path || !bone) return;

    const points = path.points;
    const index = progress * (points.length - 1);
    const lowerIndex = Math.floor(index);
    const upperIndex = Math.min(lowerIndex + 1, points.length - 1);
    const t = index - lowerIndex;

    const p1 = points[lowerIndex];
    const p2 = points[upperIndex];

    bone.position.x = p1.x + (p2.x - p1.x) * t;
    bone.position.y = p1.y + (p2.y - p1.y) * t;

    // Calculate rotation based on path direction
    if (lowerIndex < upperIndex) {
      bone.rotation = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    }
  }
}

export class LipSyncEngine {
  constructor() {
    this.phonemes = {
      'AA': { mouthOpen: 0.8, mouthWide: 0.5 },  // as in "father"
      'AE': { mouthOpen: 0.7, mouthWide: 0.6 },  // as in "cat"
      'AH': { mouthOpen: 0.5, mouthWide: 0.4 },  // as in "but"
      'AO': { mouthOpen: 0.6, mouthWide: 0.3 },  // as in "caught"
      'EH': { mouthOpen: 0.5, mouthWide: 0.5 },  // as in "bet"
      'ER': { mouthOpen: 0.4, mouthWide: 0.4 },  // as in "her"
      'EY': { mouthOpen: 0.3, mouthWide: 0.5 },  // as in "bait"
      'IH': { mouthOpen: 0.3, mouthWide: 0.4 },  // as in "bit"
      'IY': { mouthOpen: 0.2, mouthWide: 0.6 },  // as in "beat"
      'OW': { mouthOpen: 0.4, mouthWide: 0.3 },  // as in "boat"
      'OY': { mouthOpen: 0.5, mouthWide: 0.5 },  // as in "boy"
      'UH': { mouthOpen: 0.3, mouthWide: 0.3 },  // as in "book"
      'UW': { mouthOpen: 0.3, mouthWide: 0.4 },  // as in "boot"
      'M': { mouthOpen: 0.0, mouthWide: 0.0, lipsClosed: true },
      'P': { mouthOpen: 0.0, mouthWide: 0.0, lipsClosed: true },
      'B': { mouthOpen: 0.0, mouthWide: 0.0, lipsClosed: true },
      'F': { mouthOpen: 0.2, mouthWide: 0.3, teethOnLip: true },
      'V': { mouthOpen: 0.2, mouthWide: 0.3, teethOnLip: true },
      'TH': { mouthOpen: 0.3, mouthWide: 0.3, tongueOut: true },
      'DH': { mouthOpen: 0.3, mouthWide: 0.3, tongueOut: true },
      'S': { mouthOpen: 0.2, mouthWide: 0.4 },
      'Z': { mouthOpen: 0.2, mouthWide: 0.4 },
      'SH': { mouthOpen: 0.3, mouthWide: 0.3 },
      'ZH': { mouthOpen: 0.3, mouthWide: 0.3 },
      'CH': { mouthOpen: 0.4, mouthWide: 0.4 },
      'JH': { mouthOpen: 0.4, mouthWide: 0.4 },
      'K': { mouthOpen: 0.3, mouthWide: 0.3 },
      'G': { mouthOpen: 0.3, mouthWide: 0.3 },
      'NG': { mouthOpen: 0.2, mouthWide: 0.3 },
      'L': { mouthOpen: 0.3, mouthWide: 0.3 },
      'R': { mouthOpen: 0.3, mouthWide: 0.3 },
      'W': { mouthOpen: 0.3, mouthWide: 0.3 },
      'Y': { mouthOpen: 0.3, mouthWide: 0.4 },
      'HH': { mouthOpen: 0.4, mouthWide: 0.4 },
      'AY': { mouthOpen: 0.6, mouthWide: 0.5 },
      'AW': { mouthOpen: 0.5, mouthWide: 0.4 },
      'rest': { mouthOpen: 0.1, mouthWide: 0.2 }
    };

    this.mouthShapes = new Map();
    this.currentPhoneme = 'rest';
    this.targetMouthOpen = 0.1;
    this.targetMouthWide = 0.2;
    this.smoothing = 0.3;
  }

  createMouthRig(characterRig, mouthBoneName = 'jaw') {
    this.characterRig = characterRig;
    this.mouthBoneName = mouthBoneName;
    return this;
  }

  async analyzeAudio(audioBuffer) {
    // Simple phoneme detection from audio waveform
    // In production, this would use ML models like Wav2Vec or similar
    const phonemeSequence = [];
    const sampleRate = audioBuffer.sampleRate;
    const channelData = audioBuffer.getChannelData(0);
    
    const windowSize = Math.floor(sampleRate * 0.03); // 30ms windows
    const hopSize = Math.floor(sampleRate * 0.01); // 10ms hop
    
    for (let i = 0; i < channelData.length - windowSize; i += hopSize) {
      const time = i / sampleRate;
      const segment = channelData.slice(i, i + windowSize);
      const phoneme = this.detectPhoneme(segment);
      
      phonemeSequence.push({
        time,
        phoneme,
        duration: 0.01
      });
    }
    
    return phonemeSequence;
  }

  detectPhoneme(segment) {
    // Simplified phoneme detection based on energy and zero-crossing rate
    const energy = segment.reduce((sum, sample) => sum + sample * sample, 0) / segment.length;
    let zeroCrossings = 0;
    for (let i = 1; i < segment.length; i++) {
      if ((segment[i] >= 0 && segment[i-1] < 0) || (segment[i] < 0 && segment[i-1] >= 0)) {
        zeroCrossings++;
      }
    }
    const zcr = zeroCrossings / segment.length;

    // Very basic classification
    if (energy < 0.001) return 'rest';
    if (zcr > 0.1) return 'S';
    if (energy > 0.1) return 'AA';
    if (energy > 0.05) return 'EH';
    return 'AH';
  }

  setPhoneme(phoneme) {
    if (this.phonemes[phoneme]) {
      this.currentPhoneme = phoneme;
      const shape = this.phonemes[phoneme];
      this.targetMouthOpen = shape.mouthOpen;
      this.targetMouthWide = shape.mouthWide;
    }
  }

  update(deltaTime) {
    // Smooth interpolation to target mouth shape
    const currentOpen = this.currentMouthOpen || 0.1;
    const currentWide = this.currentMouthWide || 0.2;

    this.currentMouthOpen = currentOpen + (this.targetMouthOpen - currentOpen) * this.smoothing;
    this.currentMouthWide = currentWide + (this.targetMouthWide - currentWide) * this.smoothing;

    // Apply to mouth bone/sprite
    if (this.characterRig && this.mouthBoneName) {
      const mouthBone = this.characterRig.bones.get(this.mouthBoneName);
      if (mouthBone) {
        // Adjust jaw rotation based on mouth openness
        mouthBone.rotation = this.currentMouthOpen * 0.5;
      }
    }
  }

  syncWithTimeline(timeline, phonemeSequence) {
    timeline.on('tick', (currentTime) => {
      // Find current phoneme based on timeline position
      for (let i = phonemeSequence.length - 1; i >= 0; i--) {
        if (currentTime >= phonemeSequence[i].time) {
          this.setPhoneme(phonemeSequence[i].phoneme);
          break;
        }
      }
    });
  }
}

// Pre-built animation cycles
export class AnimationCycles {
  static createIdleCycle(characterRig) {
    return {
      name: 'idle',
      duration: 2,
      keyframes: [
        { time: 0, bones: { spine: 0.02, chest: -0.01, head: 0.01 } },
        { time: 0.5, bones: { spine: -0.02, chest: 0.01, head: -0.01 } },
        { time: 1, bones: { spine: 0.02, chest: -0.01, head: 0.01 } },
        { time: 1.5, bones: { spine: -0.01, chest: 0.02, head: -0.005 } },
        { time: 2, bones: { spine: 0.02, chest: -0.01, head: 0.01 } }
      ]
    };
  }

  static createWalkCycle(characterRig) {
    return {
      name: 'walk',
      duration: 1,
      keyframes: [
        { 
          time: 0, 
          bones: { 
            l_upperLeg: 0.5, l_lowerLeg: -0.3,
            r_upperLeg: -0.5, r_lowerLeg: 0.3,
            l_upperArm: -0.3, l_lowerArm: 0.5,
            r_upperArm: 0.3, r_lowerArm: -0.5
          } 
        },
        { 
          time: 0.25, 
          bones: { 
            l_upperLeg: 0, l_lowerLeg: 0,
            r_upperLeg: 0, r_lowerLeg: 0,
            l_upperArm: 0, l_lowerArm: 0,
            r_upperArm: 0, r_lowerArm: 0
          } 
        },
        { 
          time: 0.5, 
          bones: { 
            l_upperLeg: -0.5, l_lowerLeg: 0.3,
            r_upperLeg: 0.5, r_lowerLeg: -0.3,
            l_upperArm: 0.3, l_lowerArm: -0.5,
            r_upperArm: -0.3, r_lowerArm: 0.5
          } 
        },
        { 
          time: 0.75, 
          bones: { 
            l_upperLeg: 0, l_lowerLeg: 0,
            r_upperLeg: 0, r_lowerLeg: 0,
            l_upperArm: 0, l_lowerArm: 0,
            r_upperArm: 0, r_lowerArm: 0
          } 
        },
        { 
          time: 1, 
          bones: { 
            l_upperLeg: 0.5, l_lowerLeg: -0.3,
            r_upperLeg: -0.5, r_lowerLeg: 0.3,
            l_upperArm: -0.3, l_lowerArm: 0.5,
            r_upperArm: 0.3, r_lowerArm: -0.5
          } 
        }
      ]
    };
  }

  static createTalkCycle(characterRig) {
    return {
      name: 'talk',
      duration: 0.5,
      keyframes: [
        { time: 0, bones: { jaw: 0 } },
        { time: 0.1, bones: { jaw: 0.3 } },
        { time: 0.2, bones: { jaw: 0.1 } },
        { time: 0.3, bones: { jaw: 0.4 } },
        { time: 0.4, bones: { jaw: 0.1 } },
        { time: 0.5, bones: { jaw: 0 } }
      ]
    };
  }
}
