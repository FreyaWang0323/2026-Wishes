export enum AppMode {
  IDLE = 'IDLE',
  COUNTDOWN = 'COUNTDOWN',
  FIREWORKS = 'FIREWORKS',
  TEXT = 'TEXT',
  CAKE = 'CAKE'
}

export interface AppConfig {
  text: string;
  density: number; // Internal use, UI control removed
  colors: string[]; // Internal use, UI control removed
  audioUrl: string | null;
  isPlaying: boolean;
  showTips: boolean;
  // New Settings
  fireworkSize: number;      // 0.5 to 3.0
  fireworkSpeed: number;     // 0.5 to 2.0
  fireworkSpawnRate: number; // 0.01 to 0.2
  primaryColor: string;      // Hex color for text/countdown
}

export interface HandGesture {
  type: 'OPEN_PALM' | 'FIST' | 'PINCH' | 'VICTORY' | 'NONE';
  position: { x: number; y: number }; // Normalized 0-1
}

export const DEFAULT_CONFIG: AppConfig = {
  text: "HAPPY NEW YEAR!",
  density: 35000,
  colors: ['#FFD700', '#FF4500', '#C0C0C0', '#00FFFF'], // Gold, Red, Silver, Cyan
  audioUrl: null,
  isPlaying: false,
  showTips: true,
  fireworkSize: 1.0,
  fireworkSpeed: 1.0,
  fireworkSpawnRate: 0.05,
  primaryColor: '#FFD700'
};