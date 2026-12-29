import { useEffect, useState } from "react";

/**
 * True while the reader moves down the page. Whatever floats over the words steps aside for them, and
 * returns on the way up or at either end (ADR-0071).
 */
export function useReadingDown() {
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const follow = () => {
      const now = window.scrollY;
      // Back before the last half screen: by then the reader is leaving the words for the footer.
      const ends = now < 96 || now + window.innerHeight * 1.5 > document.documentElement.scrollHeight;
      if (ends) setAway(false);
      else if (Math.abs(now - last) < 8) return;
      else setAway(now > last);
      last = now;
    };
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  }, []);
  return away;
}
