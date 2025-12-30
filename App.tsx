import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { AppMode, AppConfig, DEFAULT_CONFIG, HandGesture } from './types';
import SceneController from './components/SceneController';
import UIOverlay from './components/UIOverlay';
import CameraHandler from './components/CameraHandler';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.IDLE);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [gesture, setGesture] = useState<HandGesture>({ type: 'NONE', position: { x: 0.5, y: 0.5 } });
  const [landmarker, setLandmarker] = useState<HandLandmarker | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize MediaPipe HandLandmarker
  useEffect(() => {
    const initLandmarker = async () => {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
      );
      const handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: 1
      });
      setLandmarker(handLandmarker);
    };
    initLandmarker();
  }, []);

  // Audio Handler
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }
    const audio = audioRef.current;
    
    if (config.audioUrl && audio.src !== config.audioUrl) {
      audio.src = config.audioUrl;
    }

    if (config.isPlaying && config.audioUrl) {
      audio.play().catch(e => console.warn("Audio autoplay blocked", e));
    } else {
      audio.pause();
    }
  }, [config.audioUrl, config.isPlaying]);

  const handleGestureDetected = useCallback((newGesture: HandGesture) => {
    setGesture(newGesture);
    
    // Reset to IDLE (Default Mode) if no gesture is detected
    if (newGesture.type === 'NONE') {
      setMode(AppMode.IDLE);
      return;
    }
    
    // State machine transitions based on gestures
    if (newGesture.type === 'OPEN_PALM') {
      setMode(prev => prev === AppMode.COUNTDOWN ? prev : AppMode.COUNTDOWN);
    } else if (newGesture.type === 'PINCH') {
      setMode(prev => prev === AppMode.TEXT ? prev : AppMode.TEXT);
    } else if (newGesture.type === 'FIST') {
       setMode(AppMode.FIREWORKS);
    } else if (newGesture.type === 'VICTORY') {
       setMode(prev => prev === AppMode.CAKE ? prev : AppMode.CAKE);
    }
  }, []);

  return (
    <div className="relative w-full h-full bg-black">
      {/* 3D Scene Layer */}
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 0, 40], fov: 45 }} gl={{ antialias: false }}>
          <color attach="background" args={['#020202']} />
          <SceneController 
            mode={mode} 
            setMode={setMode} 
            config={config} 
            gesture={gesture} 
          />
          <EffectComposer disableNormalPass>
            {/* Reduced intensity and radius to remove excessive white halo */}
            <Bloom luminanceThreshold={0.1} mipmapBlur intensity={0.8} radius={0.4} />
          </EffectComposer>
        </Canvas>
      </div>

      {/* Camera & Vision Layer */}
      {landmarker && (
        <CameraHandler 
          landmarker={landmarker} 
          onGestureDetected={handleGestureDetected} 
        />
      )}

      {/* UI Overlay */}
      <UIOverlay 
        config={config} 
        setConfig={setConfig} 
        mode={mode} 
        currentGesture={gesture.type}
      />
    </div>
  );
};

export default App;