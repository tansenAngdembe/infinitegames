"use client";

interface CelebrationConfettiProps {
  active: boolean;
}

const PIECES = [
  { left: "10%", delay: "0ms", color: "#526B8A", rotate: "-18deg" },
  { left: "18%", delay: "60ms", color: "#D4883A", rotate: "24deg" },
  { left: "26%", delay: "120ms", color: "#2F7D57", rotate: "-32deg" },
  { left: "34%", delay: "40ms", color: "#E0A43B", rotate: "16deg" },
  { left: "44%", delay: "90ms", color: "#4A6FA5", rotate: "-22deg" },
  { left: "52%", delay: "30ms", color: "#3D7A8A", rotate: "28deg" },
  { left: "62%", delay: "110ms", color: "#D4883A", rotate: "-14deg" },
  { left: "70%", delay: "50ms", color: "#2F7D57", rotate: "35deg" },
  { left: "80%", delay: "85ms", color: "#526B8A", rotate: "-28deg" },
  { left: "88%", delay: "20ms", color: "#E0A43B", rotate: "19deg" },
];

/**
 * Subtle, reduced-motion-safe celebratory confetti burst for tactile 3D puzzle wins.
 */
export function CelebrationConfetti({ active }: CelebrationConfettiProps) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden motion-reduce:hidden"
    >
      {PIECES.map((piece, idx) => (
        <span
          key={idx}
          style={{
            left: piece.left,
            animationDelay: piece.delay,
            backgroundColor: piece.color,
            transform: `rotate(${piece.rotate})`,
          }}
          className="animate-confetti-drop absolute -top-3 h-2.5 w-2 rounded-[2px] shadow-xs"
        />
      ))}
    </div>
  );
}
