"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import {
  motion,
  useMotionValue,
  useTransform,
  useScroll,
  useSpring,
  animate,
} from "motion/react";

const CALM_EASE = [0.22, 1, 0.36, 1] as const;

export function AnimatedNumber({ value }: { value: number }) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (latest) => Math.round(latest));

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.65,
      ease: CALM_EASE,
    });
    return () => controls.stop();
  }, [mv, value]);

  return <motion.span>{rounded}</motion.span>;
}

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      style={{ scaleX }}
      className="fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-[#AB9FF2]"
    />
  );
}

export function CalmSection({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: CALM_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function PressPill({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.12, ease: CALM_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
