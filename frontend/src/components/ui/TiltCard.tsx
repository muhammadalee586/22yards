"use client";

import React, { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  spotlight?: boolean;
  glare?: boolean;
}

const subscribeTiltCapability = (callback: () => void) => {
  const queries = [
    window.matchMedia('(hover: hover) and (pointer: fine)'),
    window.matchMedia('(prefers-reduced-motion: reduce)'),
  ];
  queries.forEach((mq) => mq.addEventListener('change', callback));
  return () => {
    queries.forEach((mq) => mq.removeEventListener('change', callback));
  };
};

const getTiltCapabilitySnapshot = () => {
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return fineHover && !reducedMotion;
};

const getTiltServerSnapshot = () => false;

function TiltCardInteractive({
  children,
  className = '',
  maxTilt = 8,
  showSpotlight,
}: {
  children: React.ReactNode;
  className: string;
  maxTilt: number;
  showSpotlight: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const normX = useMotionValue(0);
  const normY = useMotionValue(0);

  const springConfig = { stiffness: 280, damping: 22, mass: 0.55 };
  const smoothX = useSpring(normX, springConfig);
  const smoothY = useSpring(normY, springConfig);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTilt, maxTilt]);

  const spotX = useTransform(smoothX, [-0.5, 0.5], [10, 90]);
  const spotY = useTransform(smoothY, [-0.5, 0.5], [10, 90]);

  const surfaceSpotlight = useTransform(
    [spotX, spotY],
    ([x, y]: number[]) =>
      `radial-gradient(280px circle at ${x}% ${y}%, rgba(245, 158, 11, 0.14) 0%, rgba(255, 255, 255, 0.08) 38%, transparent 72%)`
  );

  const borderSpotlight = useTransform(
    [spotX, spotY],
    ([x, y]: number[]) =>
      `radial-gradient(220px circle at ${x}% ${y}%, rgba(245, 158, 11, 0.55) 0%, rgba(255, 255, 255, 0.25) 40%, transparent 75%)`
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      normX.set(px);
      normY.set(py);
    },
    [normX, normY]
  );

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
  }, []);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    normX.set(0);
    normY.set(0);
  }, [normX, normY]);

  return (
    <motion.div
      ref={cardRef}
      data-tilt-card="true"
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={{
        transformPerspective: 1000,
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      whileHover={{ scale: 1.015 }}
      transition={{ scale: { type: 'spring', stiffness: 320, damping: 24 } }}
      className={`relative will-change-transform ${className}`}
    >
      {children}
      {showSpotlight && (
        <>
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200"
            style={{
              background: surfaceSpotlight,
              opacity: hovered ? 1 : 0,
            }}
          />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] p-[1px] transition-opacity duration-200"
            style={{
              background: borderSpotlight,
              opacity: hovered ? 1 : 0,
              WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
          />
        </>
      )}
    </motion.div>
  );
}

export default function TiltCard({
  children,
  className = '',
  maxTilt = 8,
  spotlight = true,
  glare,
}: TiltCardProps) {
  const tiltEnabled = useSyncExternalStore(
    subscribeTiltCapability,
    getTiltCapabilitySnapshot,
    getTiltServerSnapshot
  );

  if (!tiltEnabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <TiltCardInteractive
      className={className}
      maxTilt={maxTilt}
      showSpotlight={glare ?? spotlight}
    >
      {children}
    </TiltCardInteractive>
  );
}
