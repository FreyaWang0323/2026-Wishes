import React, { useState } from 'react';
import { Settings, Music, HelpCircle, X, Volume2, VolumeX, Edit3, Sparkles, Zap, Layers, Palette } from 'lucide-react';
import { AppConfig, AppMode } from '../types';

interface UIOverlayProps {
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  mode: AppMode;
  currentGesture: string;
}

const UIOverlay: React.FC<UIOverlayProps> = ({ config, setConfig, mode, currentGesture }) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTipsOpen, setIsTipsOpen] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setConfig(prev => ({ ...prev, audioUrl: url, isPlaying: true }));
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-6">
      
      {/* --- HEADER --- */}
      <div className="flex justify-between items-start pointer-events-auto">
        {/* Title */}
        <div className="bg-black/40 backdrop-blur-md p-4 rounded-lg border border-white/10 shadow-lg">
          <h1 className="text-5xl font-black tracking-widest bg-gradient-to-br from-yellow-200 via-orange-300 to-red-500 bg-clip-text text-transparent filter drop-shadow-[0_0_10px_rgba(255,165,0,0.5)]" style={{ fontFamily: '"Cinzel Decorative", cursive' }}>
            2026
          </h1>
        </div>

        {/* Top Right Controls */}
        <div className="flex gap-2">
          {config.audioUrl && (
            <button 
              onClick={() => setConfig(prev => ({ ...prev, isPlaying: !prev.isPlaying }))}
              className="p-3 bg-black/40 hover:bg-white/10 rounded-full border border-white/10 text-white transition-all shadow-lg hover:shadow-yellow-500/20"
            >
              {config.isPlaying ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
          )}
          <button 
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={`p-3 rounded-full border transition-all shadow-lg ${isSettingsOpen ? 'bg-white/20 border-white/30 text-white' : 'bg-black/40 border-white/10 text-gray-200 hover:bg-white/10'}`}
          >
            {isSettingsOpen ? <X size={20} /> : <Settings size={20} />}
          </button>
        </div>
      </div>

      {/* --- SETTINGS PANEL --- */}
      {isSettingsOpen && (
        <div className="absolute top-24 right-6 w-80 bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl p-6 pointer-events-auto animate-in fade-in slide-in-from-right-10 duration-300 shadow-2xl z-20">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2 font-[Cinzel Decorative]">
            <Settings size={16} /> Configuration
          </h2>
          
          <div className="space-y-6">
            {/* Text Edit */}
            <div className="space-y-2">
              <label className="text-xs text-gray-400 uppercase font-bold flex items-center gap-2">
                <Edit3 size={12} /> Blessing Text
              </label>
              <input 
                type="text" 
                value={config.text}
                onChange={(e) => setConfig(prev => ({ ...prev, text: e.target.value.toUpperCase() }))}
                className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500/50 transition-colors"
                maxLength={20}
              />
            </div>

            {/* Theme Color */}
            <div className="space-y-2">
              <label className="text-xs text-gray-400 uppercase font-bold flex items-center gap-2">
                <Palette size={12} /> Theme Color
              </label>
              <div className="flex flex-wrap gap-2">
                {['#FFD700', '#FF0044', '#00FFFF', '#FF00FF', '#FFFFFF', '#32CD32', '#9370DB'].map(c => (
                  <button
                    key={c}
                    onClick={() => setConfig(prev => ({ ...prev, primaryColor: c }))}
                    className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${config.primaryColor === c ? 'border-white scale-110 shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <div className="relative w-6 h-6 rounded-full overflow-hidden border-2 border-white/20 hover:border-white transition-colors">
                  <input
                    type="color"
                    value={config.primaryColor}
                    onChange={(e) => setConfig(prev => ({ ...prev, primaryColor: e.target.value }))}
                    className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] p-0 border-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Firework Size */}
            <div className="space-y-2">
              <label className="text-xs text-gray-400 uppercase font-bold flex items-center justify-between">
                <span className="flex items-center gap-2"><Sparkles size={12} /> Explosion Size</span>
                <span className="text-yellow-500">{config.fireworkSize.toFixed(1)}x</span>
              </label>
              <input 
                type="range" 
                min="0.5" 
                max="3.0" 
                step="0.1"
                value={config.fireworkSize}
                onChange={(e) => setConfig(prev => ({ ...prev, fireworkSize: parseFloat(e.target.value) }))}
                className="w-full accent-yellow-500 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Firework Speed */}
            <div className="space-y-2">
              <label className="text-xs text-gray-400 uppercase font-bold flex items-center justify-between">
                <span className="flex items-center gap-2"><Zap size={12} /> Launch Speed</span>
                <span className="text-yellow-500">{config.fireworkSpeed.toFixed(1)}x</span>
              </label>
              <input 
                type="range" 
                min="0.5" 
                max="2.5" 
                step="0.1"
                value={config.fireworkSpeed}
                onChange={(e) => setConfig(prev => ({ ...prev, fireworkSpeed: parseFloat(e.target.value) }))}
                className="w-full accent-yellow-500 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

             {/* Firework Quantity */}
             <div className="space-y-2">
              <label className="text-xs text-gray-400 uppercase font-bold flex items-center justify-between">
                <span className="flex items-center gap-2"><Layers size={12} /> Spawn Quantity</span>
                <span className="text-yellow-500">{Math.round(config.fireworkSpawnRate * 100)}%</span>
              </label>
              <input 
                type="range" 
                min="0.01" 
                max="0.2" 
                step="0.01"
                value={config.fireworkSpawnRate}
                onChange={(e) => setConfig(prev => ({ ...prev, fireworkSpawnRate: parseFloat(e.target.value) }))}
                className="w-full accent-yellow-500 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Music */}
            <div className="space-y-2">
              <label className="text-xs text-gray-400 uppercase font-bold flex items-center gap-2">
                <Music size={12} /> Background Music
              </label>
              <label className="block w-full cursor-pointer bg-white/5 border border-white/10 border-dashed rounded px-3 py-2 text-center hover:bg-white/10 transition-colors">
                 <span className="text-xs text-gray-300">Upload .mp3</span>
                 <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* --- TIPS ICON (COLLAPSIBLE) --- */}
      <div className="absolute left-6 bottom-28 pointer-events-auto flex flex-col items-start gap-3">
        {/* Expanded Panel */}
        <div className={`transition-all duration-300 origin-bottom-left ${isTipsOpen ? 'scale-100 opacity-100' : 'scale-50 opacity-0 pointer-events-none absolute bottom-0 left-0'}`}>
            <div className="bg-black/80 backdrop-blur-md p-4 rounded-xl border border-yellow-500/30 w-64 shadow-2xl">
                <h3 className="text-yellow-500 font-bold mb-3 flex items-center gap-2 text-sm border-b border-white/10 pb-2">
                    <HelpCircle size={14}/> GESTURES
                </h3>
                <ul className="text-xs text-gray-300 space-y-3 font-mono">
                    <li className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded bg-white/10 flex items-center justify-center text-sm">✋</span>
                        <span>Open Palm<br/><span className="text-[10px] text-gray-500">Starts Countdown</span></span>
                    </li>
                    <li className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded bg-white/10 flex items-center justify-center text-sm">✊</span>
                        <span>Fist<br/><span className="text-[10px] text-gray-500">Launch Fireworks</span></span>
                    </li>
                    <li className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded bg-white/10 flex items-center justify-center text-sm">👌</span>
                        <span>Pinch<br/><span className="text-[10px] text-gray-500">Show Message</span></span>
                    </li>
                     <li className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded bg-white/10 flex items-center justify-center text-sm">✌️</span>
                        <span>Victory<br/><span className="text-[10px] text-gray-500">Show Cake</span></span>
                    </li>
                </ul>
            </div>
        </div>

        {/* Toggle Icon */}
        <button
            onClick={() => setIsTipsOpen(!isTipsOpen)}
            className={`p-3 rounded-full border transition-all shadow-lg hover:scale-105 active:scale-95 ${isTipsOpen ? 'bg-yellow-500 text-black border-yellow-500' : 'bg-black/40 text-gray-400 border-white/10 hover:text-white hover:bg-white/10'}`}
        >
            {isTipsOpen ? <X size={24} /> : <HelpCircle size={24} />}
        </button>
      </div>

      {/* --- BOTTOM STATUS BAR --- */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto z-20">
        <div className="bg-black/60 backdrop-blur-xl px-8 py-3 rounded-full border border-white/10 flex items-center gap-6 shadow-2xl">
            <div className="flex flex-col items-center">
                <span className="text-[8px] text-gray-500 font-bold tracking-widest uppercase mb-1">Current Mode</span>
                <span className="text-white font-mono font-bold text-sm tracking-wider">{mode}</span>
            </div>
            
            <div className="w-px h-8 bg-white/10"></div>
            
            <div className="flex flex-col items-center">
                <span className="text-[8px] text-gray-500 font-bold tracking-widest uppercase mb-1">Detected Gesture</span>
                <span className={`font-mono font-bold text-sm tracking-wider flex items-center gap-2 ${currentGesture !== 'NONE' ? 'text-green-400' : 'text-gray-500'}`}>
                    {currentGesture !== 'NONE' && <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span></span>}
                    {currentGesture}
                </span>
            </div>
        </div>
      </div>

    </div>
  );
};

export default UIOverlay;