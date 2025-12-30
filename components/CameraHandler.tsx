import React, { useRef, useEffect, useState } from 'react';
import { HandLandmarker, DrawingUtils, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { HandGesture } from '../types';
import { Video, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Camera } from 'lucide-react';

interface CameraHandlerProps {
  landmarker: HandLandmarker;
  onGestureDetected: (gesture: HandGesture) => void;
}

const CameraHandler: React.FC<CameraHandlerProps> = ({ landmarker, onGestureDetected }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  // Gesture history buffer for smoothing/debouncing (store last 5 frames)
  const gestureHistoryRef = useRef<string[]>([]);

  // Helper: Calculate distance between two landmarks
  const getDistance = (p1: NormalizedLandmark, p2: NormalizedLandmark) => {
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  };

  // Helper: Check if a finger is curled (Tip is closer to wrist than PIP is)
  const isFingerCurled = (landmarks: NormalizedLandmark[], tipIdx: number, pipIdx: number) => {
    const wrist = landmarks[0];
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];
    return getDistance(tip, wrist) < getDistance(pip, wrist);
  };

  // Helper to detect gesture type based on geometric heuristics
  const detectGesture = (landmarks: NormalizedLandmark[]): HandGesture['type'] => {
    if (!landmarks || landmarks.length === 0) return 'NONE';

    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];

    // 1. Check Finger States (Curled vs Extended)
    // Thumb is special, checking simple x/y relative to knuckle often works better, but distance logic is ok too.
    // For thumb, we check if tip is close to pinky base (mcp) for curled.
    const thumbCurled = getDistance(thumbTip, landmarks[17]) < 0.15; 
    
    const indexCurled = isFingerCurled(landmarks, 8, 6);
    const middleCurled = isFingerCurled(landmarks, 12, 10);
    const ringCurled = isFingerCurled(landmarks, 16, 14);
    const pinkyCurled = isFingerCurled(landmarks, 20, 18);

    const curledCount = [indexCurled, middleCurled, ringCurled, pinkyCurled].filter(Boolean).length;

    // 2. PINCH Detection
    // Priority: Pinch looks like Open Palm but thumb/index touch.
    const pinchDist = getDistance(thumbTip, indexTip);
    // Ensure other fingers are relatively extended so it's not a fist
    if (pinchDist < 0.05 && curledCount <= 2) {
      return 'PINCH';
    }

    // 3. FIST Detection
    // Strict: 4 fingers must be curled. Thumb usually curled too but sometimes rests on side.
    if (curledCount === 4) {
      return 'FIST';
    }

    // 4. VICTORY Detection (Peace Sign)
    // Index and Middle extended, Ring and Pinky curled.
    // Thumb position is flexible (can be tucked or out), so we mainly check the 4 fingers.
    if (!indexCurled && !middleCurled && ringCurled && pinkyCurled) {
      return 'VICTORY';
    }

    // 5. OPEN PALM Detection
    // All 5 fingers extended (or at least 4 non-thumb)
    if (curledCount === 0 && !thumbCurled) {
      return 'OPEN_PALM';
    }

    return 'NONE';
  };

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !landmarker) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const drawingUtils = new DrawingUtils(ctx);

    const enableCam = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 320, height: 240, facingMode: "user" } 
        });
        video.srcObject = stream;
        video.addEventListener('loadeddata', predictWebcam);
      } catch (err) {
        console.error("Camera access denied", err);
      }
    };

    let lastVideoTime = -1;

    const predictWebcam = () => {
      if (video.videoWidth > 0 && canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const startTimeMs = performance.now();
        const result = landmarker.detectForVideo(video, startTimeMs);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        let detectedType: HandGesture['type'] = 'NONE';
        let position = { x: 0.5, y: 0.5 };

        if (result.landmarks && result.landmarks.length > 0) {
          const landmarks = result.landmarks[0]; // Assume 1 hand

          // Visuals
          ctx.shadowColor = "#ff0000";
          ctx.shadowBlur = 15;
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(255, 50, 50, 0.8)";
          ctx.fillStyle = "#ffaaaa";

          drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
            color: "#FF0000",
            lineWidth: 2
          });
          drawingUtils.drawLandmarks(landmarks, {
            color: "#FFFFFF",
            lineWidth: 1,
            radius: 3
          });
          
          // Detection
          detectedType = detectGesture(landmarks);
          
          const avgX = landmarks.reduce((acc, l) => acc + l.x, 0) / landmarks.length;
          const avgY = landmarks.reduce((acc, l) => acc + l.y, 0) / landmarks.length;
          position = { x: 1 - avgX, y: avgY }; // Mirror X
        }

        // --- STABILIZATION / DEBOUNCING ---
        const history = gestureHistoryRef.current;
        history.push(detectedType);
        if (history.length > 5) history.shift(); // Keep last 5 frames

        // Only trigger if the buffer is consistent
        const allSame = history.every(g => g === history[0]);
        
        if (allSame && history.length === 5) {
             onGestureDetected({
                type: history[0] as HandGesture['type'],
                position: position
             });
        } else if (history.length < 5 && detectedType !== 'NONE') {
             onGestureDetected({ type: detectedType, position });
        }
      }
      requestRef.current = requestAnimationFrame(predictWebcam);
    };

    enableCam();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      const stream = video.srcObject as MediaStream;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [landmarker, onGestureDetected]);

  return (
    <div 
        className={`absolute bottom-6 right-6 z-50 transition-all duration-500 ease-in-out bg-black/80 backdrop-blur-md border border-red-500/30 shadow-2xl overflow-hidden
            ${isCollapsed ? 'w-12 h-12 rounded-full cursor-pointer hover:bg-red-900/40' : 'w-48 h-36 rounded-xl'}
        `}
    >
        {/* Toggle Button / Hit Area */}
        <div 
            className="absolute inset-0 z-10" 
            onClick={() => setIsCollapsed(!isCollapsed)}
        >
            {isCollapsed && (
                <div className="w-full h-full flex items-center justify-center text-red-500 hover:text-red-400">
                    <Camera size={20} />
                </div>
            )}
            
            {!isCollapsed && (
                 <button 
                    onClick={(e) => { e.stopPropagation(); setIsCollapsed(true); }}
                    className="absolute top-1 right-1 p-1 bg-black/50 text-white/70 rounded hover:text-white hover:bg-red-500/50 transition-colors"
                 >
                    <ChevronDown size={14} />
                 </button>
            )}
        </div>

        {/* Video Container (Always renders for tracking, visually hidden if collapsed) */}
        <div className={`relative w-full h-full transition-opacity duration-300 ${isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
            <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1] opacity-60" 
            />
            <canvas 
                ref={canvasRef} 
                className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]" 
            />
            <div className="absolute top-2 left-2 text-[10px] font-mono text-red-500 animate-pulse bg-black/50 px-1 rounded">
                REC
            </div>
        </div>
    </div>
  );
};

export default CameraHandler;