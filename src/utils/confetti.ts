import confetti from 'canvas-confetti';

const GRAPHE_CONFETTI_COLORS = ['#173D2D', '#C5A46D', '#1E7F4F', '#D96B27', '#F5F0E5'];

export function triggerCelebrationConfetti(intensity: 'normal' | 'grand' = 'normal') {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (intensity === 'grand') {
    confetti({
      particleCount: 80,
      spread: 75,
      origin: { y: 0.6 },
      colors: GRAPHE_CONFETTI_COLORS,
    });
    setTimeout(() => {
      confetti({
        particleCount: 45,
        angle: 60,
        spread: 55,
        origin: { x: 0.15, y: 0.65 },
        colors: GRAPHE_CONFETTI_COLORS,
      });
      confetti({
        particleCount: 45,
        angle: 120,
        spread: 55,
        origin: { x: 0.85, y: 0.65 },
        colors: GRAPHE_CONFETTI_COLORS,
      });
    }, 220);
    return;
  }

  confetti({
    particleCount: 42,
    spread: 60,
    origin: { y: 0.68 },
    colors: GRAPHE_CONFETTI_COLORS,
  });
}
