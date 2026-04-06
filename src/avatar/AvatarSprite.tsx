import React, { useEffect, useState } from "react";
import { AvatarConfig, AvatarMood } from "../../types";
import "./AvatarSprite.css";

interface AvatarSpriteProps {
  config: AvatarConfig;
  mood: AvatarMood;
  onMouseProximity?: number;
  isChatOpen?: boolean;
}

const SKIN_TONES = ["", "#FDDBB4", "#F4C08A", "#D4956A", "#A0694A", "#5C3A1E"];

function darken(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (n >> 16) - 50);
  const g = Math.max(0, ((n >> 8) & 0xff) - 50);
  const b = Math.max(0, (n & 0xff) - 50);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

type ArmGesture = "rest" | "raise_left" | "raise_right" | "both_up" | "clap";

const AvatarSprite: React.FC<AvatarSpriteProps> = ({ config, mood, onMouseProximity = 0, isChatOpen = false }) => {
  const skin  = SKIN_TONES[config.skinTone] || SKIN_TONES[2];
  const hair  = config.hairColor;
  const eyes  = config.eyeColor;
  const brow  = darken(hair);
  const rawEyeX = (onMouseProximity - 0.5) * 1.5;
  const eyeX = Math.max(-1.8, Math.min(1.8, rawEyeX)); // clamp within eyeball
  const outfit = "#7EC8E3";

  const [armGesture, setArmGesture] = useState<ArmGesture>("rest");
  const [blinking, setBlinking]     = useState(false);

  // Random arm gestures every 8-15s
  useEffect(() => {
    if (mood === "wave" || mood === "sleepy") { setArmGesture("rest"); return; }
    const gestures: ArmGesture[] = ["rest","rest","rest","raise_right","raise_left","both_up","clap"];
    const schedule = () => setTimeout(() => {
      const g = gestures[Math.floor(Math.random() * gestures.length)];
      setArmGesture(g);
      setTimeout(() => setArmGesture("rest"), 2200);
      schedule();
    }, 8000 + Math.random() * 9000);
    const t = schedule();
    return () => clearTimeout(t);
  }, [mood]);

  // Blink every 3-6s
  useEffect(() => {
    const blink = () => setTimeout(() => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 120);
      blink();
    }, 3000 + Math.random() * 3000);
    const t = blink();
    return () => clearTimeout(t);
  }, []);

  const mouthPath = () => {
    switch (mood) {
      case "happy": case "wave":  return "M 126 66 Q 140 78 154 66";
      case "excited":             return "M 124 64 Q 140 80 156 64";
      case "talking":             return "M 126 65 Q 140 75 154 65";
      case "sleepy":              return "M 129 66 Q 140 69 151 66";
      case "thinking":            return "M 128 65 Q 139 62 152 67";
      case "surprised":           return "M 132 65 Q 140 72 148 65";
      default:                    return "M 127 66 Q 140 71 153 66";
    }
  };

  const renderEyes = (Lx: number, Rx: number, Cy: number) => {
    if (blinking || mood === "sleepy") return <>
      <path d={`M ${Lx-8} ${Cy} Q ${Lx} ${Cy-3} ${Lx+8} ${Cy}`} stroke={eyes} strokeWidth="2" fill="none" strokeLinecap="round"/>
      <path d={`M ${Rx-8} ${Cy} Q ${Rx} ${Cy-3} ${Rx+8} ${Cy}`} stroke={eyes} strokeWidth="2" fill="none" strokeLinecap="round"/>
    </>;
    if (mood === "happy" || mood === "wave" || mood === "excited") return <>
      <path d={`M ${Lx-8} ${Cy} Q ${Lx} ${Cy-10} ${Lx+8} ${Cy}`} stroke={eyes} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      <path d={`M ${Rx-8} ${Cy} Q ${Rx} ${Cy-10} ${Rx+8} ${Cy}`} stroke={eyes} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
    </>;
    if (mood === "surprised") return <>
      <ellipse cx={Lx} cy={Cy} rx="9" ry="10" fill="white" stroke={eyes} strokeWidth="1.2"/>
      <circle cx={Lx} cy={Cy+1} r="5.5" fill={eyes}/><circle cx={Lx-1.5} cy={Cy-2} r="1.8" fill="white"/>
      <ellipse cx={Rx} cy={Cy} rx="9" ry="10" fill="white" stroke={eyes} strokeWidth="1.2"/>
      <circle cx={Rx} cy={Cy+1} r="5.5" fill={eyes}/><circle cx={Rx-1.5} cy={Cy-2} r="1.8" fill="white"/>
    </>;
    if (mood === "thinking") return <>
      <ellipse cx={Lx} cy={Cy} rx="8" ry="8" fill="white" stroke={eyes} strokeWidth="1"/>
      <circle cx={Lx+1.5} cy={Cy} r="4.5" fill={eyes}/><circle cx={Lx+0.5} cy={Cy-2} r="1.5" fill="white"/>
      <ellipse cx={Rx} cy={Cy} rx="8" ry="8" fill="white" stroke={eyes} strokeWidth="1"/>
      <circle cx={Rx+1.5} cy={Cy} r="4.5" fill={eyes}/><circle cx={Rx+0.5} cy={Cy-2} r="1.5" fill="white"/>
    </>;
    return <>
      <ellipse cx={Lx} cy={Cy} rx="8" ry="8" fill="white" stroke={eyes} strokeWidth="1"/>
      <circle cx={Lx+eyeX} cy={Cy} r="4" fill={eyes}/><circle cx={Lx-1+eyeX} cy={Cy-2} r="1.4" fill="white"/>
      <ellipse cx={Rx} cy={Cy} rx="8" ry="8" fill="white" stroke={eyes} strokeWidth="1"/>
      <circle cx={Rx+eyeX} cy={Cy} r="4" fill={eyes}/><circle cx={Rx-1+eyeX} cy={Cy-2} r="1.4" fill="white"/>
    </>;
  };

  // Arm definitions — each gesture renders ONE complete arm replacing the default
  // Left arm paths: origin at shoulder (114, 108)
  const leftArm = () => {
    switch (armGesture) {
      case "raise_left": case "both_up":
        return <>
          <path d="M 114 90 Q 96 72 86 52 Q 91 46 97 49 Q 104 68 118 86 Z" fill={outfit}/>
          <path d="M 86 52 Q 80 38 82 28 Q 88 26 91 30 Q 91 42 97 49 Z" fill={skin}/>
          <ellipse cx="86" cy="26" rx="7" ry="6" fill={skin}/>
        </>;
      case "clap":
        return <>
          <path d="M 114 90 Q 104 80 106 66 Q 112 60 117 64 Q 115 78 118 88 Z" fill={outfit}/>
          <path d="M 106 66 Q 102 54 104 44 Q 110 42 112 46 Q 112 58 117 64 Z" fill={skin}/>
          <ellipse cx="105" cy="42" rx="7" ry="6" fill={skin}/>
        </>;
      default: // rest
        return <>
          <path d="M 114 90 Q 98 104 94 128 Q 100 133 106 131 Q 109 108 120 96 Z" fill={outfit}/>
          <path d="M 94 128 Q 90 144 92 156 Q 98 159 103 156 Q 103 142 106 131 Z" fill={skin}/>
          <ellipse cx="92" cy="157" rx="8" ry="7" fill={skin}/>
        </>;
    }
  };

  // Right arm paths: origin at shoulder (166, 108)
  const rightArm = () => {
    switch (armGesture) {
      case "raise_right": case "both_up":
        return <>
          <path d="M 166 90 Q 184 72 194 52 Q 189 46 183 49 Q 176 68 162 86 Z" fill={outfit}/>
          <path d="M 194 52 Q 200 38 198 28 Q 192 26 189 30 Q 189 42 183 49 Z" fill={skin}/>
          <ellipse cx="194" cy="26" rx="7" ry="6" fill={skin}/>
        </>;
      case "clap":
        return <>
          <path d="M 166 90 Q 176 80 174 66 Q 168 60 163 64 Q 165 78 162 88 Z" fill={outfit}/>
          <path d="M 174 66 Q 178 54 176 44 Q 170 42 168 46 Q 168 58 163 64 Z" fill={skin}/>
          <ellipse cx="175" cy="42" rx="7" ry="6" fill={skin}/>
        </>;
      default: // rest
        return <>
          <path d="M 166 90 Q 182 104 186 128 Q 180 133 174 131 Q 171 108 160 96 Z" fill={outfit}/>
          <path d="M 186 128 Q 190 144 188 156 Q 182 159 177 156 Q 177 142 174 131 Z" fill={skin}/>
          <ellipse cx="188" cy="157" rx="8" ry="7" fill={skin}/>
        </>;
    }
  };

  return (
    <div className={`avatar-sprite mood-${mood}`}>
      <svg viewBox="60 -8 160 235" width="220" height="330" style={{ overflow: "visible" }}>

        {/* 1 — Hair back */}
        <ellipse cx="140" cy="38" rx="38" ry="38" fill={hair}/>
        <path d="M 104 46 Q 96 70 99 92 Q 106 84 108 66 Z" fill={hair}/>
        <path d="M 176 46 Q 184 70 181 92 Q 174 84 172 66 Z" fill={hair}/>

        {/* 2 — Left arm (behind body) */}
        <g className="avatar-arm-left" style={{ transformOrigin: "114px 90px" }}>
          {leftArm()}
        </g>

        {/* 3 — Right arm (behind body) — hidden when waving */}
        {mood !== "wave" && (
          <g className="avatar-arm-right" style={{ transformOrigin: "166px 90px" }}>
            {rightArm()}
          </g>
        )}

        {/* 4 — Torso */}
        <g className="avatar-torso">
          <path d="M 114 90 Q 106 132 106 172 L 174 172 Q 174 132 166 90 Q 140 103 114 90 Z" fill={outfit}/>
          <path d="M 126 93 L 140 110 L 154 93" fill="white" opacity="0.75"/>
          <path d="M 110 134 Q 140 140 170 134" stroke="white" strokeWidth="1" fill="none" opacity="0.3"/>
          {/* Bottom rounded edge */}
          <ellipse cx="140" cy="172" rx="34" ry="8" fill={outfit}/>
        </g>

        {/* 5 — Feet floating below torso */}
        <ellipse cx="120" cy="208" rx="16" ry="10" fill="#4A3A6B"
          style={{ animation: "foot-l 2.2s ease-in-out infinite", transformOrigin: "120px 208px", transformBox: "fill-box" }}/>
        <ellipse cx="160" cy="208" rx="16" ry="10" fill="#4A3A6B"
          style={{ animation: "foot-r 2.2s ease-in-out infinite", transformOrigin: "160px 208px", transformBox: "fill-box" }}/>

        {/* 6 — Head (clipped to hair) */}
        <defs>
          <clipPath id="face-clip-v2">
            <ellipse cx="140" cy="42" rx="38" ry="38"/>
          </clipPath>
        </defs>
        <g clipPath="url(#face-clip-v2)">
          <ellipse cx="140" cy="50" rx="34" ry="36" fill={skin}/>
          <ellipse cx="122" cy="58" rx="9" ry="6" fill="#FFB6C1" opacity="0.3"/>
          <ellipse cx="158" cy="58" rx="9" ry="6" fill="#FFB6C1" opacity="0.3"/>
          {renderEyes(124, 156, 48)}
          <g>
            {mood === "surprised"
              ? <><path d="M 115 36 Q 124 31 132 35" stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round"/>
                   <path d="M 148 35 Q 156 31 165 36" stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round"/></>
              : mood === "thinking"
              ? <><path d="M 115 37 Q 124 34 132 37" stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round"/>
                   <path d="M 148 34 Q 156 32 165 36" stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round"/></>
              : <><path d="M 115 38 Q 124 34 132 38" stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round"/>
                   <path d="M 148 38 Q 156 34 165 38" stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round"/></>
            }
          </g>
          <path d="M 138 56 Q 140 59 142 56" stroke={brow} strokeWidth="1" fill="none" opacity="0.4"/>
          <path d={mouthPath()} stroke={brow} strokeWidth="1.8" fill="none" strokeLinecap="round" className="avatar-mouth"/>
          {(mood === "talking" || mood === "excited") &&
            <path d="M 128 68 Q 140 76 152 68 Q 140 71 128 68 Z" fill="white" opacity="0.75"/>}
        </g>

        {/* 7 — Hair front/bangs */}
        <g className="avatar-hair">
          <path d="M 104 34 Q 107 10 122 6 Q 132 16 140 10 Q 148 16 158 6 Q 173 10 176 34 Z" fill={hair}/>
          <circle cx="165" cy="20" r="4" fill={hair} stroke="white" strokeWidth="1.2"/>
          <circle cx="165" cy="20" r="2" fill="white" opacity="0.8"/>
          <ellipse cx="128" cy="14" rx="8" ry="4" fill="white" opacity="0.12" transform="rotate(-20 128 14)"/>
        </g>

        {/* 8 — Wave arm overlay */}
        {mood === "wave" && (
          <g className="avatar-wave-arm">
            <path d="M 166 90 Q 188 70 196 48 Q 200 38 193 34" fill="none" stroke={outfit} strokeWidth="10" strokeLinecap="round"/>
            <ellipse cx="193" cy="32" rx="8" ry="7" fill={skin}/>
          </g>
        )}







        {/* 10 — Zzz */}
        {mood === "sleepy" && (
          <g>
            <text x="175" y="26" fontSize="10" fill={hair} opacity="0.9" fontFamily="Georgia,serif" className="z1">z</text>
            <text x="183" y="18" fontSize="12" fill={hair} opacity="0.7" fontFamily="Georgia,serif" className="z2">z</text>
            <text x="193" y="9"  fontSize="15" fill={hair} opacity="0.5" fontFamily="Georgia,serif" className="z3">Z</text>
          </g>
        )}
      </svg>
    </div>
  );
};

export default AvatarSprite;
