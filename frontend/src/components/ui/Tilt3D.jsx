import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import './Tilt3D.css';

const SPRING_CONFIG = { stiffness: 180, damping: 24, mass: 0.65 };

const Tilt3D = ({ children, maxTilt = 5, glare = true, className = '' }) => {
  const containerRef = useRef(null);
  const [canTilt, setCanTilt] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawGlareX = useMotionValue(50);
  const rawGlareY = useMotionValue(50);
  const rawGlareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, SPRING_CONFIG);
  const rotateY = useSpring(rawRotateY, SPRING_CONFIG);
  const glareX = useSpring(rawGlareX, SPRING_CONFIG);
  const glareY = useSpring(rawGlareY, SPRING_CONFIG);
  const glareOpacity = useSpring(rawGlareOpacity, { stiffness: 200, damping: 28 });

  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(214, 183, 122, 0.2), transparent 62%)`;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCanTilt(finePointer && !reducedMotion);
  }, []);

  const handleMouseMove = (e) => {
    if (!canTilt || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width; // 0..1
    const py = (e.clientY - rect.top) / rect.height; // 0..1

    const rotY = (px - 0.5) * 2 * maxTilt;
    const rotX = (0.5 - py) * 2 * maxTilt;

    rawRotateX.set(rotX);
    rawRotateY.set(rotY);
    rawGlareX.set(px * 100);
    rawGlareY.set(py * 100);
    rawGlareOpacity.set(1);
  };

  const handleMouseLeave = () => {
    if (!canTilt) return;
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawGlareOpacity.set(0);
  };

  return (
    <div
      ref={containerRef}
      className={`tilt3d-stage ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        className="tilt3d-plane"
        style={
          canTilt
            ? { rotateX, rotateY, transformStyle: 'preserve-3d' }
            : undefined
        }
      >
        {children}
        {glare && canTilt && (
          <motion.div
            className="tilt3d-glare"
            aria-hidden="true"
            style={{ background: glareBackground, opacity: glareOpacity }}
          />
        )}
      </motion.div>
    </div>
  );
};

export default Tilt3D;
