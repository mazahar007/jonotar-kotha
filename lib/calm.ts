/** While the page is being scrolled the 3D scenes hold their picture, so the scroll has the phone to itself. */
let until = 0;
let on = false;
export function scrollWait(): number {
  if (!on && typeof window !== 'undefined') {
    on = true;
    window.addEventListener('scroll', () => (until = performance.now() + 140), { passive: true });
  }
  return Math.max(0, until - performance.now());
}
