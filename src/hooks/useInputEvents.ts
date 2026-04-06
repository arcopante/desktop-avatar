import { useEffect, useRef } from "react";
import { useAvatarStore } from "../store/avatarStore";

interface UseInputEventsProps {
  onMouseNear?: (distance: number) => void;
}

export function useInputEvents({ onMouseNear }: UseInputEventsProps = {}) {
  const { setMood, mood } = useAvatarStore();
  const idleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyCountRef = useRef(0);
  const keyBurstTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const resetIdleTimer = () => {
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
      // 30s inactivity → idle
      idleTimeoutRef.current = setTimeout(() => {
        setMood("idle");
        // 2min inactivity → sleepy
        idleTimeoutRef.current = setTimeout(() => {
          setMood("sleepy");
        }, 90_000);
      }, 30_000);
    };

    const handleMouseMove = (e: MouseEvent) => {
      resetIdleTimer();

      // Proximity to avatar (window center-bottom)
      const avatarX = window.innerWidth / 2;
      const avatarY = window.innerHeight - 160;
      const distance = Math.hypot(e.clientX - avatarX, e.clientY - avatarY);
      if (onMouseNear) onMouseNear(distance);

      if (distance < 100 && (mood === "idle" || mood === "sleepy")) {
        setMood("happy");
      }
    };

    const handleKeyDown = () => {
      resetIdleTimer();

      // Wake up if idle
      if (mood === "idle" || mood === "sleepy") {
        setMood("surprised");
        setTimeout(() => setMood("happy"), 1000);
        return;
      }

      // Typing burst detection
      keyCountRef.current += 1;
      if (keyBurstTimeoutRef.current) clearTimeout(keyBurstTimeoutRef.current);
      keyBurstTimeoutRef.current = setTimeout(() => {
        keyCountRef.current = 0;
      }, 500);

      if (keyCountRef.current >= 4) {
        keyCountRef.current = 0;
        setMood("typing_watch");
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          setMood("happy");
        }, 3000);
      }
    };

    const handleClick = () => {
      resetIdleTimer();
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("click", handleClick);
    resetIdleTimer();

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("click", handleClick);
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (keyBurstTimeoutRef.current) clearTimeout(keyBurstTimeoutRef.current);
    };
  }, [mood, onMouseNear, setMood]);
}
