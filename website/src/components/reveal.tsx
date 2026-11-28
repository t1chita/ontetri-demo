import { useEffect, useRef, type ReactNode } from "react";

export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          element.classList.add("is-visible");
          observer.disconnect();
        }
      },
      { threshold: 0.01 },
    );
    element.classList.add("reveal-ready");
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`}>
      {children}
    </div>
  );
}

export function AnimatedAmount({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const from = previous.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      element.textContent = value.toFixed(2);
      previous.current = value;
      return;
    }
    let frame = 0;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / 550, 1);
      const number = from + (value - from) * (1 - Math.pow(1 - progress, 3));
      element.textContent = number.toFixed(2);
      previous.current = number;
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span className="animated-amount">
      <span aria-hidden="true" ref={ref}>
        {value.toFixed(2)}
      </span>
      <span className="sr-only">{value.toFixed(2)}</span>
    </span>
  );
}
