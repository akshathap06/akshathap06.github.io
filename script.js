document.addEventListener('DOMContentLoaded', () => {
  gsap.registerPlugin(ScrollTrigger);

  // ── Loader ──
  const loader = document.getElementById('loader');
  gsap.to(loader, {
    opacity: 0,
    duration: 0.5,
    delay: 0.9,
    ease: 'power2.inOut',
    onComplete: () => {
      loader.style.display = 'none';
      document.body.style.overflow = '';
      animateHero();
    }
  });

  // ── Hero entrance ──
  function animateHero() {
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

    tl.to('.hero-line', {
      y: 0,
      duration: 1.1,
      stagger: 0.12,
    })
    .to('.hero-meta', {
      opacity: 1,
      y: 0,
      duration: 0.8,
    }, '-=0.5')
    .to('.hero-tagline', {
      opacity: 1,
      y: 0,
      duration: 0.8,
    }, '-=0.5')
    .to('.scroll-indicator', {
      opacity: 1,
      duration: 0.6,
    }, '-=0.3');
  }

  // ── Nav scroll behavior ──
  const nav = document.getElementById('nav');
  let lastScroll = 0;

  window.addEventListener('scroll', () => {
    const currentScroll = window.scrollY;
    nav.classList.toggle('scrolled', currentScroll > 80);
    lastScroll = currentScroll;
  }, { passive: true });

  // ── Mobile nav toggle ──
  const navToggle = document.getElementById('nav-toggle');
  const navLinks = document.getElementById('nav-links');

  navToggle.addEventListener('click', () => {
    navToggle.classList.toggle('active');
    navLinks.classList.toggle('open');
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navToggle.classList.remove('active');
      navLinks.classList.remove('open');
    });
  });

  // ── Scroll-triggered reveals ──
  const reveals = document.querySelectorAll('.reveal');
  reveals.forEach(el => {
    gsap.to(el, {
      scrollTrigger: {
        trigger: el,
        start: 'top 85%',
        toggleActions: 'play none none none',
      },
      opacity: 1,
      y: 0,
      duration: 0.8,
      ease: 'power3.out',
    });
  });

  // ── Section header entrance ──
  document.querySelectorAll('.section-header').forEach(header => {
    gsap.from(header.querySelector('.section-num'), {
      scrollTrigger: {
        trigger: header,
        start: 'top 85%',
      },
      opacity: 0,
      x: -20,
      duration: 0.6,
      ease: 'power3.out',
    });

    gsap.from(header.querySelector('.section-line'), {
      scrollTrigger: {
        trigger: header,
        start: 'top 85%',
      },
      scaleX: 0,
      transformOrigin: 'left center',
      duration: 0.8,
      delay: 0.15,
      ease: 'power3.out',
    });

    gsap.from(header.querySelector('h2'), {
      scrollTrigger: {
        trigger: header,
        start: 'top 85%',
      },
      opacity: 0,
      x: -30,
      duration: 0.8,
      delay: 0.2,
      ease: 'power3.out',
    });
  });

  // ── Timeline items stagger ──
  gsap.utils.toArray('.timeline-item').forEach((item, i) => {
    gsap.to(item, {
      scrollTrigger: {
        trigger: item,
        start: 'top 85%',
      },
      opacity: 1,
      y: 0,
      duration: 0.7,
      delay: i * 0.08,
      ease: 'power3.out',
    });
  });

  // ── Project cards stagger ──
  gsap.utils.toArray('.project-card').forEach((card, i) => {
    gsap.to(card, {
      scrollTrigger: {
        trigger: card,
        start: 'top 88%',
      },
      opacity: 1,
      y: 0,
      duration: 0.7,
      delay: i * 0.1,
      ease: 'power3.out',
    });
  });

  // ── Skill tags pop-in ──
  document.querySelectorAll('.skill-group').forEach(group => {
    const tags = group.querySelectorAll('.tag');
    gsap.from(tags, {
      scrollTrigger: {
        trigger: group,
        start: 'top 85%',
      },
      opacity: 0,
      scale: 0.85,
      y: 10,
      duration: 0.4,
      stagger: 0.04,
      ease: 'power3.out',
    });
  });

  // ── Architecture diagram nodes stagger ──
  const archNodes = document.querySelectorAll('.arch-node');
  if (archNodes.length) {
    gsap.from(archNodes, {
      scrollTrigger: {
        trigger: '.arch-diagram',
        start: 'top 80%',
      },
      opacity: 0,
      x: -20,
      duration: 0.5,
      stagger: 0.08,
      ease: 'power3.out',
    });
  }

  // ── Smooth anchor scrolling (fallback for browsers without CSS smooth scroll) ──
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        const offset = 80;
        const top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });
});
