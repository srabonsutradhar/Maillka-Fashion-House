// Lightweight curved-arc "fly to cart" animation inspired by modern e-commerce UX.
// Compositor-only (transform + opacity) and respects prefers-reduced-motion.

export function triggerFlyToCart(sourceEl: HTMLElement | null, imageUrl: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (!sourceEl || !imageUrl) return;

  const targetEl = document.getElementById('header-cart-btn');
  if (!targetEl) return;

  const src = sourceEl.getBoundingClientRect();
  const dst = targetEl.getBoundingClientRect();
  if (src.width === 0 || src.height === 0 || dst.width === 0 || dst.height === 0) return;

  const size = Math.min(Math.max(src.width, 64), 160);
  const startX = src.left + src.width / 2 - size / 2;
  const startY = src.top + src.height / 2 - size / 2;
  const endX = dst.left + dst.width / 2 - size / 2;
  const endY = dst.top + dst.height / 2 - size / 2;

  const ctrlX = startX + (endX - startX) * 0.58;
  const ctrlY = Math.max(8, Math.min(startY, endY) - Math.max(60, size * 0.45));

  const flyer = document.createElement('img');
  flyer.src = imageUrl;
  flyer.alt = '';
  flyer.setAttribute('aria-hidden', 'true');
  flyer.referrerPolicy = 'no-referrer';
  flyer.style.position = 'fixed';
  flyer.style.left = '0';
  flyer.style.top = '0';
  flyer.style.width = `${size}px`;
  flyer.style.height = `${size}px`;
  flyer.style.objectFit = 'cover';
  flyer.style.borderRadius = '12px';
  flyer.style.pointerEvents = 'none';
  flyer.style.zIndex = '9999';
  flyer.style.boxShadow = '0 14px 28px rgba(33, 33, 33, 0.22)';
  flyer.style.border = '2px solid rgba(255, 255, 255, 0.9)';
  flyer.style.transformOrigin = '50% 50%';
  flyer.style.willChange = 'transform, opacity';

  document.body.appendChild(flyer);

  const endScale = Math.max(0.14, (dst.width * 0.55) / size);
  const steps = 20;
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
    const y = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;
    const scale =
      t < 0.14
        ? 1 + 0.08 * Math.sin((t / 0.14) * (Math.PI / 2))
        : 1.08 + (endScale - 1.08) * Math.pow((t - 0.14) / 0.86, 0.62);
    const rotate = -12 * Math.sin(t * Math.PI);
    const opacity = t > 0.88 ? 1 - ((t - 0.88) / 0.12) * 0.75 : 1;

    keyframes.push({
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(1)}deg)`,
      opacity,
      offset: t,
    });
  }

  const anim = flyer.animate(keyframes, {
    duration: 780,
    easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
    fill: 'forwards',
  });

  anim.onfinish = () => {
    flyer.remove();
    targetEl.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.22) rotate(-6deg)' },
        { transform: 'scale(0.95) rotate(3deg)' },
        { transform: 'scale(1)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  };
}
