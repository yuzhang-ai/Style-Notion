(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bar = document.getElementById("progressBar");
  const onScrollProgress = () => {
    if (!bar) return;
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? h.scrollTop / max : 0;
    bar.style.transform = "scaleX(" + Math.min(1, Math.max(0, p)) + ")";
  };
  window.addEventListener("scroll", onScrollProgress, { passive: true });
  onScrollProgress();

  const reveals = document.querySelectorAll(".reveal");
  if (reduce) {
    reveals.forEach((el) => el.classList.add("in"));
  } else if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in"));
  }

  const tocLinks = Array.from(document.querySelectorAll("#tocNav a"));
  const sections = tocLinks
    .map((a) => document.getElementById(a.dataset.id))
    .filter(Boolean);

  const syncToc = () => {
    if (!tocLinks.length) return;
    let current = sections[0];
    for (const s of sections) {
      if (s.getBoundingClientRect().top <= 120) current = s;
    }
    if (!current) return;
    tocLinks.forEach((a) => a.classList.toggle("active", a.dataset.id === current.id));
  };
  window.addEventListener("scroll", syncToc, { passive: true });
  syncToc();

  document.querySelectorAll(".swatch-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const hex = btn.getAttribute("data-hex");
      const label = btn.querySelector("span");
      const prev = label ? label.textContent : "";
      try {
        await navigator.clipboard.writeText(hex);
        if (label) label.textContent = "已复制 " + hex;
        btn.style.background = "var(--accent-soft)";
        setTimeout(() => {
          if (label) label.textContent = prev;
          btn.style.background = "";
        }, 1400);
      } catch (_) {
        if (label) label.textContent = hex;
      }
    });
  });
})();
