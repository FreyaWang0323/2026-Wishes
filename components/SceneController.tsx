import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppMode, AppConfig, HandGesture } from '../types';

interface SceneControllerProps {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  config: AppConfig;
  gesture: HandGesture;
}

// --- Cinematic Fireworks Constants & Types ---
const FW_PALETTES = [
  ['#FF0044', '#00FFCC', '#FFFFFF'], // Cyber Glitch (Red/Cyan)
  ['#ADFF2F', '#32CD32', '#006400'], // Matrix Green
  ['#9D00FF', '#FF00FF', '#00FFFF'], // Neon Vaporwave
  ['#FF4500', '#FF8C00', '#FFFF00'], // Fire & Magma
  ['#1E90FF', '#00BFFF', '#87CEFA'], // Frozen Blue
  ['#FF1493', '#FF69B4', '#FFB6C1'], // Cotton Candy
  ['#FFFFFF', '#F0F8FF', '#E6E6FA'], // Pure White/Silver
  ['#FFD700', '#FFA500', '#F0E68C'], // Classic Gold
  ['#FF3333', '#FFFFFF', '#0000FF'], // Tricolor
  ['#BA55D3', '#9370DB', '#8A2BE2'], // Deep Purple
];

type FireworkType = 'SPHERE' | 'RING' | 'WILLOW' | 'CRACKLE';

interface TrailPoint {
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface Spark {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  life: number;
  maxLife: number;
  type: 'NORMAL' | 'CRACKLE' | 'WILLOW';
  initialSpeed: number;
  trail: TrailPoint[]; 
  hasTrail: boolean;
}

interface Firework {
  id: number;
  phase: 'ROCKET' | 'EXPLODED';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  mainColor: THREE.Color;
  auxColor: THREE.Color;
  type: FireworkType;
  trail: TrailPoint[];
  sparks: Spark[];
}

// Helper: Generate Text Points
function getTextPoints(text: string, density: number): THREE.Vector3[] {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const width = 1024;
  const height = 512;
  canvas.width = width;
  canvas.height = height;
  
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  
  let fontSize = 350; 
  ctx.font = `900 ${fontSize}px Arial`;
  let measure = ctx.measureText(text);
  
  const targetWidth = width * 0.95; 
  if (measure.width > targetWidth) {
    fontSize = fontSize * (targetWidth / measure.width);
  }
  
  ctx.font = `900 ${fontSize}px Arial`;
  ctx.fillStyle = 'white';
  ctx.fillText(text, width / 2, height / 2);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const tempPoints: {x: number, y: number}[] = [];
  const skip = 2; 

  let minX = width, maxX = 0, minY = height, maxY = 0;
  
  for (let y = 0; y < height; y += skip) {
    for (let x = 0; x < width; x += skip) {
      const i = (y * width + x) * 4;
      if (data[i] > 128) {
        tempPoints.push({x, y});
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const points: THREE.Vector3[] = [];
  if (tempPoints.length === 0) return points;

  const contentWidth = maxX - minX;
  const contentHeight = maxY - minY;
  const centerX = minX + contentWidth / 2;
  const centerY = minY + contentHeight / 2;

  const maxWorldWidth = 60; 
  const maxWorldHeight = 28;
  const safeW = contentWidth || 1;
  const safeH = contentHeight || 1;
  const scaleX = maxWorldWidth / safeW;
  const scaleY = maxWorldHeight / safeH;
  const scale = Math.min(scaleX, scaleY); 

  const maxPoints = density;
  const stepFloat = tempPoints.length / maxPoints;
  
  if (tempPoints.length <= maxPoints) {
      for (const p of tempPoints) {
        points.push(new THREE.Vector3((p.x - centerX) * scale, -(p.y - centerY) * scale, 0));
      }
  } else {
      for (let i = 0; i < maxPoints; i++) {
          const idx = Math.floor(i * stepFloat);
          if (idx < tempPoints.length) {
             const p = tempPoints[idx];
             points.push(new THREE.Vector3((p.x - centerX) * scale, -(p.y - centerY) * scale, 0));
          }
      }
  }
  return points;
}

// --- ADVANCED CAKE GENERATION ---
// Using specific heuristics to tag particles (via Y position or just order)
// We will return a flat array but structure it: [Body L1, Body L2, Body L3, Cream L1, Cream L2, Cream L3, Candles, Flames]
// This allows the render loop to identify parts by geometric bounds.

const CAKE_SCALE = 10; // Scale up the user's small dimensions
const LAYERS = [
    { r: 1.35 * CAKE_SCALE, h: 0.55 * CAKE_SCALE }, // Bottom
    { r: 1.05 * CAKE_SCALE, h: 0.45 * CAKE_SCALE }, // Middle
    { r: 0.75 * CAKE_SCALE, h: 0.35 * CAKE_SCALE }  // Top
];

function getCakePoints(density: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  
  // Calculate Base Y to center the cake vertically
  // Total height = 5.5 + 4.5 + 3.5 = 13.5
  let currentY = -6.75; 

  // 1. CAKE BODY & CREAM PIPING
  LAYERS.forEach((layer, idx) => {
      // -- Body Generation --
      // Allocation: roughly 25% per layer body
      const bodyCount = Math.floor(density * 0.25);
      
      for(let i=0; i<bodyCount; i++) {
          const theta = Math.random() * Math.PI * 2;
          const isTop = Math.random() > 0.6; // More particles on top surface for solid look
          
          let px, py, pz;
          if (isTop) {
              const r = Math.sqrt(Math.random()) * layer.r;
              px = Math.cos(theta) * r;
              pz = Math.sin(theta) * r;
              py = currentY + layer.h;
          } else {
              // Side wall with slight noise
              px = Math.cos(theta) * layer.r;
              pz = Math.sin(theta) * layer.r;
              py = currentY + Math.random() * layer.h;
          }
          
          // Add slight "crumb" noise
          px += (Math.random() - 0.5) * 0.1;
          pz += (Math.random() - 0.5) * 0.1;
          
          points.push(new THREE.Vector3(px, py, pz));
      }

      // -- Cream Piping (Instanced Ring) --
      const creamCount = 200; 
      for(let i=0; i<creamCount; i++) {
          const angle = (i / creamCount) * Math.PI * 2;
          // Wavy Pattern: Sinusoidal radius and height
          const wave = Math.sin(angle * 12); // 12 "dollops" of cream
          const rOffset = wave * 0.4; 
          const hOffset = Math.cos(angle * 12) * 0.3;
          
          const px = Math.cos(angle) * (layer.r + 0.2 + rOffset);
          const pz = Math.sin(angle) * (layer.r + 0.2 + rOffset);
          const py = currentY + layer.h + 0.2 + hOffset;

          points.push(new THREE.Vector3(px, py, pz));
      }

      currentY += layer.h;
  });

  // 2. CANDLES & FLAMES (On top of top layer)
  // Top layer ended at currentY
  const candleBaseY = currentY;
  const candleCount = 5;
  const candleHeight = 3.5;
  const candleRadius = 0.4;
  
  // Arc arrangement (semi-circle) or Ring
  const arcStart = -Math.PI / 2;
  
  // Particles per candle - Increased for better visibility
  const pPerCandle = 300; 
  const pPerFlame = 150;

  for(let c=0; c<candleCount; c++) {
      // Distribute candles in a ring on top layer (r=7.5) -> place at r=4.5
      const angle = arcStart + (c / candleCount) * (Math.PI * 2);
      const cx = Math.cos(angle) * (LAYERS[2].r * 0.6);
      const cz = Math.sin(angle) * (LAYERS[2].r * 0.6);

      // Candle Body
      for(let p=0; p<pPerCandle; p++) {
          const h = Math.random() * candleHeight;
          const theta = Math.random() * Math.PI * 2;
          const r = Math.random() * candleRadius;
          points.push(new THREE.Vector3(
              cx + Math.cos(theta)*r,
              candleBaseY + h,
              cz + Math.sin(theta)*r
          ));
      }

      // Flame (Teardrop)
      const flameBaseY = candleBaseY + candleHeight + 0.2;
      for(let f=0; f<pPerFlame; f++) {
          // Parametric teardrop
          const t = Math.random(); 
          const flameH = 1.5;
          const y = t * flameH;
          // Radius narrows at top
          const r = Math.sin(t * Math.PI) * 0.5 * (1 - t*0.4); 
          const theta = Math.random() * Math.PI * 2;
          
          points.push(new THREE.Vector3(
              cx + Math.cos(theta)*r,
              flameBaseY + y,
              cz + Math.sin(theta)*r
          ));
      }
  }

  return points;
}

const SceneController: React.FC<SceneControllerProps> = ({ mode, setMode, config, gesture }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  
  const fireworksRef = useRef<Firework[]>([]);
  const frameCountRef = useRef(0);
  
  const cakeStartTimeRef = useRef(0);

  const [countdownVal, setCountdownVal] = useState(5);
  const prevCountdownValRef = useRef(5);
  const lastChangeTimeRef = useRef(0);
  
  const targetsRef = useRef<THREE.Vector3[]>([]);
  const originalPosRef = useRef<Float32Array | null>(null);

  const particleCount = config.density;
  const positions = useMemo(() => new Float32Array(particleCount * 3), [particleCount]);
  const colors = useMemo(() => new Float32Array(particleCount * 3), [particleCount]);
  const sizes = useMemo(() => new Float32Array(particleCount), [particleCount]);

  // --- Initialization ---
  useEffect(() => {
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 80; 
      positions[i * 3 + 1] = (Math.random() - 0.5) * 50;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 40;

      const color = new THREE.Color(config.colors[Math.floor(Math.random() * config.colors.length)]);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;

      sizes[i] = Math.random() * 0.2 + 0.1;
    }
    originalPosRef.current = positions.slice();
  }, [particleCount, config.colors, positions, colors, sizes]);

  // --- Countdown Logic ---
  useEffect(() => {
    if (mode === AppMode.COUNTDOWN) {
      setCountdownVal(5);
      prevCountdownValRef.current = 5;
      lastChangeTimeRef.current = Date.now();

      const interval = setInterval(() => {
        setCountdownVal(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            setTimeout(() => setMode(AppMode.TEXT), 1000); 
            return 1;
          }
          return prev - 1;
        });
      }, 1000); 
      return () => clearInterval(interval);
    }
  }, [mode, setMode]);

  // --- Target Generation Logic ---
  useEffect(() => {
    let newTargets: THREE.Vector3[] = [];
    if (mode === AppMode.COUNTDOWN) {
      newTargets = getTextPoints(countdownVal.toString(), particleCount);
      for (const p of newTargets) p.multiplyScalar(0.6);
      
      if (countdownVal !== prevCountdownValRef.current) {
        lastChangeTimeRef.current = Date.now();
        prevCountdownValRef.current = countdownVal;
      }
    } else if (mode === AppMode.TEXT) {
      newTargets = getTextPoints(config.text, particleCount);
    } else if (mode === AppMode.CAKE) {
      cakeStartTimeRef.current = Date.now(); // Reset animation timer
      newTargets = getCakePoints(particleCount);
    }
    
    targetsRef.current = newTargets;
  }, [mode, countdownVal, config.text, particleCount]);

  // --- Main Animation Loop ---
  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    frameCountRef.current++;

    const geo = pointsRef.current.geometry;
    const posAttr = geo.attributes.position;
    const colAttr = geo.attributes.color;
    const sizeAttr = geo.attributes.size;
    const time = state.clock.elapsedTime;
    
    const primaryCol = new THREE.Color(config.primaryColor);

    // --- LIGHTING CONTROL ---
    if (lightRef.current) {
        if (mode === AppMode.CAKE) {
            const cakeTime = (Date.now() - cakeStartTimeRef.current) / 1000;
            // Light fades in when candles appear
            if (cakeTime > 1.5) {
                const flicker = 0.9 + Math.random() * 0.2;
                lightRef.current.intensity = THREE.MathUtils.lerp(lightRef.current.intensity, 1.5 * flicker, delta * 2);
            } else {
                lightRef.current.intensity = 0;
            }
        } else {
            lightRef.current.intensity = 0;
        }
    }

    // --- MODE: FIREWORKS ---
    if (mode === AppMode.FIREWORKS) {
        // ... (Existing Fireworks Logic - omitted for brevity, logic preserved conceptually)
        const isFist = gesture.type === 'FIST';
        const spawnChance = isFist ? Math.min(0.3, config.fireworkSpawnRate * 4) : config.fireworkSpawnRate; 

        if (Math.random() < spawnChance) {
             let launchX, launchZ, launchYVel;
             if (isFist && Math.random() > 0.3) {
                  launchX = (gesture.position.x - 0.5) * 60 + (Math.random() - 0.5) * 10;
                  launchZ = (Math.random() - 0.5) * 40;
             } else {
                  launchX = (Math.random() - 0.5) * 140; 
                  launchZ = (Math.random() * 100) - 80; 
             }
             const fwScale = (0.8 + Math.random() * 0.7) * config.fireworkSize; 
             launchYVel = (25 + Math.random() * 20) * (fwScale * 0.9);
             launchYVel *= Math.sqrt(config.fireworkSpeed);
 
             const driftX = (Math.random() - 0.5) * 6;
             const driftZ = (Math.random() - 0.5) * 6;
 
             const palette = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
             const mainColor = new THREE.Color(palette[Math.floor(Math.random() * palette.length)]);
             let auxColor = new THREE.Color(palette[Math.floor(Math.random() * palette.length)]);
             
             let fwType: FireworkType = 'SPHERE';
             const typeProb = Math.random();
             if (typeProb > 0.75) fwType = 'RING';
             else if (typeProb > 0.55) fwType = 'WILLOW';
             else if (typeProb > 0.40) fwType = 'CRACKLE';
 
             fireworksRef.current.push({
                 id: Math.random(),
                 phase: 'ROCKET',
                 pos: new THREE.Vector3(launchX, -40, launchZ),
                 vel: new THREE.Vector3(driftX, launchYVel, driftZ),
                 scale: fwScale,
                 mainColor,
                 auxColor,
                 type: fwType,
                 trail: [],
                 sparks: []
             });
        }

        let particleCursor = 0;
        for (let i = fireworksRef.current.length - 1; i >= 0; i--) {
            const fw = fireworksRef.current[i];
            if (fw.phase === 'ROCKET') {
                 fw.pos.addScaledVector(fw.vel, delta * config.fireworkSpeed);
                 fw.vel.y -= 8.0 * delta * config.fireworkSpeed; 
                 fw.trail.push({ pos: fw.pos.clone(), life: 1.0, maxLife: 1.0 });
                 if (particleCursor < particleCount) {
                     posAttr.setXYZ(particleCursor, fw.pos.x, fw.pos.y, fw.pos.z);
                     colAttr.setXYZ(particleCursor, 1.5, 1.5, 1.5); 
                     sizeAttr.setX(particleCursor, 2.5 * fw.scale); 
                     particleCursor++;
                 }
                 for (let t = fw.trail.length - 1; t >= 0; t--) {
                     const tp = fw.trail[t];
                     tp.life -= delta * 2.5 * config.fireworkSpeed; 
                     if (tp.life <= 0) { fw.trail.splice(t, 1); continue; }
                     if (particleCursor < particleCount) {
                         posAttr.setXYZ(particleCursor, tp.pos.x, tp.pos.y, tp.pos.z);
                         const alpha = tp.life / tp.maxLife;
                         colAttr.setXYZ(particleCursor, fw.mainColor.r * alpha, fw.mainColor.g * alpha * 0.9, fw.mainColor.b * alpha * 0.6);
                         sizeAttr.setX(particleCursor, alpha * 1.5 * fw.scale);
                         particleCursor++;
                     }
                 }
                 if (fw.vel.y <= 0) {
                     fw.phase = 'EXPLODED';
                     let baseCount = fw.type === 'WILLOW' ? 1000 : (fw.type === 'RING' ? 600 : 800);
                     const sparkCount = Math.min(1500, Math.floor(baseCount * Math.sqrt(fw.scale)));
                     
                     const ringAxis = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).normalize();
                     const ringPerp = new THREE.Vector3().crossVectors(ringAxis, new THREE.Vector3(0,1,0)).normalize();
                     
                     for (let s = 0; s < sparkCount; s++) {
                         let vel = new THREE.Vector3();
                         const baseSpeed = 18 * fw.scale * config.fireworkSpeed; 
                         const speedVar = 15 * fw.scale * config.fireworkSpeed;
                         const speed = baseSpeed + Math.random() * speedVar;
                         if (fw.type === 'SPHERE' || fw.type === 'CRACKLE') {
                              vel.set((Math.random()-0.5), (Math.random()-0.5), (Math.random()-0.5)).normalize().multiplyScalar(speed);
                         } else if (fw.type === 'RING') {
                              const angle = (s / sparkCount) * Math.PI * 2;
                              const vOnPlane = ringPerp.clone().applyAxisAngle(ringAxis, angle).normalize();
                              const radialScale = 0.7 + Math.random() * 0.3;
                              vOnPlane.multiplyScalar(speed * radialScale);
                              const verticalSpread = (Math.random() - 0.5) * speed * 0.15;
                              const vVertical = ringAxis.clone().multiplyScalar(verticalSpread);
                              vel.copy(vOnPlane).add(vVertical);
                         } else if (fw.type === 'WILLOW') {
                              vel.set((Math.random()-0.5), (Math.random()-0.5), (Math.random()-0.5)).normalize().multiplyScalar(speed * 0.6);
                         }
                         const isOuter = speed > (baseSpeed + speedVar * 0.6);
                         let pType: Spark['type'] = fw.type === 'CRACKLE' ? 'CRACKLE' : 'NORMAL';
                         if (fw.type === 'WILLOW' || isOuter) pType = 'WILLOW';
                         const isMain = Math.random() < 0.7;
                         let baseCol = isMain ? fw.mainColor : fw.auxColor;
                         if (pType === 'WILLOW' && Math.random() > 0.5) baseCol = new THREE.Color('#FFD700'); 
                         const hasTrail = pType === 'WILLOW' || isOuter;
                         fw.sparks.push({ pos: fw.pos.clone(), vel, color: baseCol, life: 1.0 + Math.random() * 0.5 + (pType === 'WILLOW' ? 2.5 : 0), maxLife: 3.5, type: pType, initialSpeed: speed, hasTrail, trail: [] });
                     }
                 }
            } else { 
                 let activeSparks = 0;
                 for (let s = 0; s < fw.sparks.length; s++) {
                     const spark = fw.sparks[s];
                     if (spark.life <= 0) continue;
                     activeSparks++;
                     const simDelta = delta * config.fireworkSpeed;
                     spark.pos.addScaledVector(spark.vel, simDelta);
                     let drag = 0.96; let gravity = 3.0;
                     if (spark.type === 'WILLOW') { drag = 0.92; gravity = 2.0; }
                     spark.vel.multiplyScalar(drag); spark.vel.y -= gravity * simDelta;
                     spark.life -= simDelta * 0.5;
                     if (spark.pos.y < -25) spark.life -= simDelta * 2.0;
                     if (spark.hasTrail && spark.life > 0.5) { spark.trail.push({ pos: spark.pos.clone(), life: 1.0, maxLife: 1.0 }); }
                     if (particleCursor < particleCount) {
                         posAttr.setXYZ(particleCursor, spark.pos.x, spark.pos.y, spark.pos.z);
                         let r = spark.color.r; let g = spark.color.g; let b = spark.color.b;
                         let size = (spark.life / spark.maxLife);
                         if (spark.type === 'WILLOW') { size *= 0.6; r += 0.1; g += 0.05; } else { size *= 1.2; }
                         size *= fw.scale;
                         const breath = 0.7 + 0.3 * Math.sin(state.clock.elapsedTime * 8.0 + s * 0.1);
                         size *= breath;
                         if (spark.type === 'CRACKLE') { if (spark.life < 1.0) { if (Math.random() < 0.2) size = 0; else size *= 2.0; } }
                         const alpha = Math.max(0, spark.life);
                         colAttr.setXYZ(particleCursor, r * alpha, g * alpha, b * alpha);
                         sizeAttr.setX(particleCursor, size);
                         particleCursor++;
                     }
                     if (spark.hasTrail) {
                          for (let t = spark.trail.length - 1; t >= 0; t--) {
                              const tp = spark.trail[t]; tp.life -= simDelta;
                              if (tp.life <= 0) { spark.trail.splice(t, 1); continue; }
                              if (particleCursor < particleCount) {
                                  posAttr.setXYZ(particleCursor, tp.pos.x, tp.pos.y, tp.pos.z);
                                  const tAlpha = tp.life / tp.maxLife;
                                  colAttr.setXYZ(particleCursor, spark.color.r * tAlpha, spark.color.g * tAlpha, spark.color.b * tAlpha);
                                  sizeAttr.setX(particleCursor, tAlpha * 2.5 * fw.scale);
                                  particleCursor++;
                              }
                          }
                     }
                 }
                 if (activeSparks === 0) fireworksRef.current.splice(i, 1);
            }
        }
        for (let i = particleCursor; i < particleCount; i++) { posAttr.setY(i, 10000); }

    } else {
      // --- MODE: IDLE / TEXT / COUNTDOWN / CAKE ---
      const timeSinceChange = (Date.now() - lastChangeTimeRef.current) / 1000;
      const cakeTime = (Date.now() - cakeStartTimeRef.current) / 1000;
      const targets = targetsRef.current;
      const speed = mode === AppMode.COUNTDOWN ? 7 * delta : (mode === AppMode.IDLE ? 1 * delta : 4 * delta);

      for (let i = 0; i < particleCount; i++) {
        let tx, ty, tz;
        let s = sizes[i]; 

        if (i < targets.length) {
          tx = targets[i].x;
          ty = targets[i].y;
          tz = targets[i].z;
          
          if (mode === AppMode.COUNTDOWN) {
             if (timeSinceChange < 0.25) {
                const noiseX = Math.sin(i * 12.34) * 25;
                const noiseY = Math.cos(i * 56.78) * 25;
                const noiseZ = Math.sin(i * 91.01) * 25;
                tx += noiseX * (1.0 - timeSinceChange * 4.0);
                ty += noiseY * (1.0 - timeSinceChange * 4.0);
                tz += noiseZ * (1.0 - timeSinceChange * 4.0);
             } 
             tx += Math.sin(state.clock.elapsedTime * 3 + i) * 0.05;
             ty += Math.cos(state.clock.elapsedTime * 3 + i) * 0.05;
             const breath = Math.sin(time * 3.0 + i * 0.1); 
             s = 0.3 + 0.15 * breath;
          } else if (mode === AppMode.TEXT) {
             tx += Math.sin(state.clock.elapsedTime * 2 + i) * 0.05;
             ty += Math.cos(state.clock.elapsedTime * 2 + i) * 0.05;
             const breath = Math.sin(time * 2.5 + i * 0.05);
             s = 0.35 + 0.15 * breath;
          } else if (mode === AppMode.CAKE) {
             // 1. Cinematic Rotation
             const rotSpeed = 0.3;
             const cosR = Math.cos(time * rotSpeed);
             const sinR = Math.sin(time * rotSpeed);
             const rtx = tx * cosR - tz * sinR;
             const rtz = tx * sinR + tz * cosR;
             tx = rtx; tz = rtz;

             // 2. Identify Particle Type by Heuristics
             const isFlame = targets[i].y > 10.0;
             const isCandle = !isFlame && targets[i].y > 6.8;
             const isCream = !isCandle && !isFlame && (Math.abs(targets[i].y - (-1.25)) < 0.8 || Math.abs(targets[i].y - 3.25) < 0.8 || Math.abs(targets[i].y - 6.75) < 0.8);
             
             // 3. Sequenced Entrance
             if (isFlame) {
                 if (cakeTime < 1.5) s = 0; // Wait for candles
                 else {
                     // Flicker
                     tx += (Math.random() - 0.5) * 0.15;
                     ty += (Math.random() - 0.5) * 0.2;
                     tz += (Math.random() - 0.5) * 0.15;
                     s = (0.5 + Math.random() * 0.5) * Math.min(1, (cakeTime - 1.5)*2);
                 }
             } else if (isCandle) {
                 if (cakeTime < 1.5) s = 0;
                 else s = 0.4 * Math.min(1, (cakeTime - 1.5)*2); // Slightly bigger candles
             } else if (isCream) {
                 if (cakeTime < 1.2) s = 0;
                 else s = (0.4 + Math.sin(time * 3 + i)*0.1) * Math.min(1, (cakeTime - 1.2)*2);
             } else {
                 // Body
                 s = 0.35 * Math.min(1, cakeTime);
             }
          }
        } else {
          tx = 0; ty = 0; tz = 0; s = 0;
        }

        posAttr.setX(i, THREE.MathUtils.lerp(posAttr.getX(i), tx, speed));
        posAttr.setY(i, THREE.MathUtils.lerp(posAttr.getY(i), ty, speed));
        posAttr.setZ(i, THREE.MathUtils.lerp(posAttr.getZ(i), tz, speed));
        
        const twinkle = Math.sin(time * 25.0 + i * 113.0); 
        const brightness = 0.8 + 0.5 * twinkle;

        // --- COLORING LOGIC ---
        if (mode === AppMode.CAKE && i < targets.length) {
             const targetY = targets[i].y;
             const isFlame = targetY > 10.0;
             const isCandle = !isFlame && targetY > 6.8;
             const isCream = !isCandle && !isFlame && (Math.abs(targetY - (-1.25)) < 0.8 || Math.abs(targetY - 3.25) < 0.8 || Math.abs(targetY - 6.75) < 0.8);

             if (isFlame) {
                 // Fire Gradient: White Core -> Yellow -> Red tip
                 // Overdrive color for bloom (values > 1)
                 const t = Math.random();
                 colAttr.setXYZ(i, 3.0, 1.0 + t * 2.0, t * 0.5); 
             } else if (isCandle) {
                 // Striped Pattern for high visibility
                 const stripe = Math.sin(targetY * 10.0 + i) > 0;
                 if (stripe) {
                     colAttr.setXYZ(i, 2.0, 0.2, 0.5); // Neon Red/Pink
                 } else {
                     colAttr.setXYZ(i, 1.5, 1.5, 1.5); // Bright White
                 }
             } else if (isCream) {
                 // Warm White (High Bloom)
                 colAttr.setXYZ(i, 1.5, 1.4, 1.3);
             } else {
                 // Cake Body: Champagne Gold (0xF7E7CE) mixed with Gold
                 // Variation for texture
                 const noise = Math.random() * 0.2;
                 colAttr.setXYZ(i, 0.97 + noise, 0.91 + noise, 0.81); 
             }
        } else if ((mode === AppMode.COUNTDOWN || mode === AppMode.TEXT) && i < targets.length) {
            const variation = Math.sin(i * 0.1) * 0.1;
            const shimmer = Math.sin(state.clock.elapsedTime * 4 + i * 0.5) * 0.2;
            const r = THREE.MathUtils.clamp(primaryCol.r + variation + shimmer * 0.1, 0, 1);
            const g = THREE.MathUtils.clamp(primaryCol.g + variation + shimmer * 0.1, 0, 1);
            const b = THREE.MathUtils.clamp(primaryCol.b + variation + shimmer * 0.1, 0, 1);
            colAttr.setXYZ(i, r * brightness, g * brightness, b * brightness);
        } else if (mode === AppMode.IDLE) {
             colAttr.setXYZ(i, 0, 0, 0); 
        } else {
            const baseColor = new THREE.Color(config.colors[i % config.colors.length]);
            colAttr.setXYZ(i, baseColor.r, baseColor.g, baseColor.b);
        }
        sizeAttr.setX(i, s);
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  });

  return (
    <>
      <pointLight 
        ref={lightRef} 
        position={[0, 12, 0]} 
        color="#ffaa00" 
        distance={50} 
        decay={2}
      />
      <points ref={pointsRef} key={particleCount}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={positions.length / 3}
            array={positions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            count={colors.length / 3}
            array={colors}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-size"
            count={sizes.length}
            array={sizes}
            itemSize={1}
          />
        </bufferGeometry>
        <shaderMaterial
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fragmentShader={`
            varying vec3 vColor;
            void main() {
              float r = distance(gl_PointCoord, vec2(0.5));
              if (r > 0.5) discard;
              float glow = 1.0 - (r * 2.0);
              glow = pow(glow, 2.0); 
              gl_FragColor = vec4(vColor, glow);
            }
          `}
          vertexShader={`
            attribute float size;
            attribute vec3 color;
            varying vec3 vColor;
            void main() {
              vColor = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_PointSize = size * (300.0 / -mvPosition.z);
              gl_Position = projectionMatrix * mvPosition;
            }
          `}
        />
      </points>
    </>
  );
};

export default SceneController;