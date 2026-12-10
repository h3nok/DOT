import { useEffect, useMemo, useState } from "react";

const HOME_SECTIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: "threshold", label: "An invitation to examine experience" },
  { id: "consciousness-101", label: "The culture inside us" },
  { id: "possibility-field", label: "The conditions for Big C · a speculative account" },
  { id: "big-c", label: "An account of consciousness" },
  { id: "reality-frame", label: "A shared world" },
  { id: "little-c", label: "Your point of view" },
  { id: "choose-path", label: "Keep exploring" },
];

/**
 * A finite map of this page, kept peripheral until the reader asks for it. `writing` names the
 * screen of current writing after the hero, which is present only when there is a piece to show.
 */
export function HomeJourneyNav({ writing }: { writing?: string } = {}) {
  const sections = useMemo(
    () => (writing ? [HOME_SECTIONS[0], { id: "latest-writing", label: writing }, ...HOME_SECTIONS.slice(1)] : HOME_SECTIONS),
    [writing],
  );
  const [activeId, setActiveId] = useState<string>(HOME_SECTIONS[0].id);

  useEffect(() => {
    let frame = 0;

    const updateActiveSection = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const readingLine = window.innerHeight * 0.42;
        let current = sections[0].id;

        for (const section of sections) {
          const element = document.getElementById(section.id);
          if (element && element.getBoundingClientRect().top <= readingLine) {
            current = section.id;
          }
        }

        setActiveId(current);
      });
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [sections]);

  return (
    <nav className="home-journey-nav" aria-label="On this page">
      <div className="home-journey-nav__links">
        {sections.map((section) => {
          const active = section.id === activeId;
          return (
            <a
              key={section.id}
              href={`#${section.id}`}
              aria-label={section.label}
              aria-current={active ? "location" : undefined}
              title={section.label}
            >
              <span aria-hidden="true" />
            </a>
          );
        })}
      </div>
    </nav>
  );
}

export default HomeJourneyNav;
