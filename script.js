// Portfolio interactions: nav, scroll reveal, autoplaying demo videos, image
// swap. No frameworks, no build step.

// ---- Nav ---------------------------------------------------------------------
const nav = document.getElementById("nav");
const toggle = document.getElementById("nav-toggle");
const links = document.getElementById("nav-links");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 20);
onScroll();
addEventListener("scroll", onScroll, { passive: true });

const setMenu = (open) => {
  links.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));
links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));

// Highlight the nav link of the section in view.
const sections = [...document.querySelectorAll("main section[id]")];
const navFor = (id) => links.querySelector(`a[href="#${id}"]`);
const sectionObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.querySelectorAll("a").forEach((a) => a.classList.remove("active"));
      navFor(e.target.id)?.classList.add("active");
    }
  },
  { rootMargin: "-45% 0px -50% 0px" }
);
sections.forEach((s) => sectionObserver.observe(s));

// ---- Reveal on scroll -----------------------------------------------------------
const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        revealObserver.unobserve(e.target);
      }
    }
  },
  { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
);
document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

// ---- Demo videos: play only while visible ------------------------------------------
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const videoObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting && !reduceMotion) {
        if (v.preload === "none") v.preload = "auto";
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    }
  },
  { threshold: 0.35 }
);
document.querySelectorAll(".frame-video").forEach((v) => videoObserver.observe(v));

// ---- MusiStash: alternate the two screenshots -------------------------------------
document.querySelectorAll(".frame-swap").forEach((el) => {
  if (reduceMotion) return;
  setInterval(() => el.classList.toggle("alt"), 4200);
});
