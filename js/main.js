/**
 * Portfolio behaviour: theme, navigation, project filter, contact form, hero shape, back to top.
 */

document.addEventListener("DOMContentLoaded", () => {
  // ─── 1. THEME SWITCHER (Dark / Light) ──────────────────────────
  const themeToggleBtn = document.getElementById("theme-toggle");
  const htmlRoot = document.documentElement;

  function initTheme() {
    const savedTheme = localStorage.getItem("ma-theme");
    if (savedTheme) {
      if (savedTheme === "light") {
        htmlRoot.classList.add("light");
      } else {
        htmlRoot.classList.remove("light");
      }
    } else {
      const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
      if (prefersLight) {
        htmlRoot.classList.add("light");
      }
    }
  }

  function toggleTheme() {
    const applyTheme = () => {
      htmlRoot.classList.add("theming");
      const isLight = htmlRoot.classList.toggle("light");
      localStorage.setItem("ma-theme", isLight ? "light" : "dark");
      // Apply the new colours before hover transitions are allowed again.
      void getComputedStyle(htmlRoot).color;
      requestAnimationFrame(() => requestAnimationFrame(() => htmlRoot.classList.remove("theming")));
    };

    if (document.startViewTransition) {
      document.startViewTransition(applyTheme);
    } else {
      applyTheme();
    }
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", toggleTheme);
  }

  initTheme();

  // ─── 2. NAVBAR SCROLL & MOBILE CLOSE ───────────────────────────
  const navbar = document.getElementById("main-navbar");
  const navCollapse = document.getElementById("mainNav");
  const navLinks = document.querySelectorAll(".navbar-nav .nav-link");

  window.addEventListener("scroll", () => {
    if (window.scrollY > 40) {
      navbar.classList.add("scrolled");
    } else {
      navbar.classList.remove("scrolled");
    }
  }, { passive: true });

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (navCollapse && navCollapse.classList.contains("show")) {
        const bsCollapse = bootstrap.Collapse.getInstance(navCollapse);
        if (bsCollapse) {
          bsCollapse.hide();
        }
      }
    });
  });

  // ─── 3. PROJECT CATEGORY FILTERING ────────────────────────────
  const filterTabs = document.querySelectorAll(".filter-tab");
  const projectItems = document.querySelectorAll(".project-item");

  function setProjectFilter(category) {
    filterTabs.forEach((tab) => {
      const active = tab.dataset.filter === category;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    });

    projectItems.forEach((item) => {
      const itemCat = item.dataset.category;
      if (category === "all" || itemCat === category) {
        item.classList.remove("is-hidden");
      } else {
        item.classList.add("is-hidden");
      }
    });
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const filter = tab.dataset.filter || "all";
      setProjectFilter(filter);
    });
  });

  // ─── 4. CONTACT FORM ASYNC SUBMISSION ─────────────────────────
  const contactForm = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");

  // Sends through the Resend service first. FormSubmit is the backup if that service is unavailable.
  async function sendMessage(formData) {
    try {
      const response = await fetch("https://portfolio-contact-nu.vercel.app/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData)),
        signal: AbortSignal.timeout(9000),
      });
      if (response.ok) return {};
      if (response.status === 400 || response.status === 429) {
        const { error } = await response.json();
        return { error };
      }
    } catch {
      // Service unreachable: use the backup below.
    }

    const response = await fetch("https://formsubmit.co/ajax/mohammadabushehada2@gmail.com", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: formData,
    });
    const result = await response.json();
    if (!response.ok || result.success === "false") {
      throw new Error(result.message || "Failed to send message.");
    }
    return {};
  }

  if (contactForm) {
    contactForm.addEventListener("submit", async (event) => {
      const formData = new FormData(contactForm);
      const submitButton = contactForm.querySelector('button[type="submit"]');

      if (window.location.protocol === "file:") {
        if (formStatus) {
          formStatus.className = "form-feedback is-visible is-success";
          formStatus.textContent = "Running locally. Messages are sent only from the published site.";
        }
        return;
      }

      event.preventDefault();

      if (formStatus) {
        formStatus.className = "form-feedback is-visible";
        formStatus.textContent = "Sending your message…";
      }

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.innerHTML = `<span>Sending…</span>`;
      }

      try {
        const result = await sendMessage(formData);

        if (result.error) {
          if (formStatus) {
            formStatus.className = "form-feedback is-visible is-error";
            formStatus.textContent = result.error;
          }
          return;
        }

        if (formStatus) {
          formStatus.className = "form-feedback is-visible is-success";
          formStatus.textContent = "Message sent. I will reply by email.";
        }

        contactForm.reset();
      } catch (error) {
        const name = (formData.get("name") || "").toString().trim();
        const email = (formData.get("email") || "").toString().trim();
        const message = (formData.get("message") || "").toString().trim();
        const subject = encodeURIComponent(`Portfolio inquiry from ${name || "Visitor"}`);
        const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`);

        if (formStatus) {
          formStatus.className = "form-feedback is-visible is-error";
          formStatus.textContent = "The message could not be sent. Opening your email app so you can send it from there…";
        }

        setTimeout(() => {
          window.location.href = `mailto:mohammadabushehada2@gmail.com?subject=${subject}&body=${body}`;
        }, 1200);
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.innerHTML = `<span>Send Message</span> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`;
        }
      }
    });
  }

  // ─── 5. INTERACTIVE 3D HOLOGRAPHIC GEOMETRY ENGINE (60fps) ────
  const canvas = document.getElementById("hero-particle-canvas");
  if (canvas && window.matchMedia("(min-width: 992px)").matches) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let running = false;
    const ctx = canvas.getContext("2d");
    let width = (canvas.width = canvas.parentElement.offsetWidth);
    let height = (canvas.height = canvas.parentElement.offsetHeight);

    // 3D Geometry: Golden Icosahedron + Orbiting Satellites
    const phi = (1 + Math.sqrt(5)) / 2;
    const baseVertices = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
    ];

    const edges = [
      [0, 11], [0, 5], [0, 1], [0, 7], [0, 10],
      [1, 5], [1, 9], [1, 8], [1, 7],
      [2, 11], [2, 4], [2, 3], [2, 6], [2, 10],
      [3, 4], [3, 9], [3, 8], [3, 6],
      [4, 5], [4, 9], [4, 11],
      [5, 9], [5, 11],
      [6, 7], [6, 8], [6, 10],
      [7, 8], [7, 10],
      [8, 9],
      [10, 11]
    ];

    // Scale vertices
    const radius = Math.min(width, height) * (window.innerWidth < 768 ? 0.28 : 0.22);
    const vertices = baseVertices.map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return { x: (x / len) * radius, y: (y / len) * radius, z: (z / len) * radius };
    });

    // Add orbital 3D satellites
    const satelliteCount = window.innerWidth < 768 ? 16 : 28;
    const satellites = [];
    for (let i = 0; i < satelliteCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phiAngle = (Math.random() - 0.5) * Math.PI;
      const dist = radius * (1.2 + Math.random() * 0.9);
      satellites.push({
        x: dist * Math.cos(phiAngle) * Math.cos(theta),
        y: dist * Math.sin(phiAngle),
        z: dist * Math.cos(phiAngle) * Math.sin(theta),
        speed: (Math.random() * 0.006 + 0.003) * (Math.random() > 0.5 ? 1 : -1),
        orbitRadius: dist
      });
    }

    // 3D Rotation State & Inertia
    let rotX = 0.3;
    let rotY = 0.4;

    function rotate3D(v, rx, ry) {
      // Rotate around X
      const cosX = Math.cos(rx), sinX = Math.sin(rx);
      const y1 = v.y * cosX - v.z * sinX;
      const z1 = v.y * sinX + v.z * cosX;

      // Rotate around Y
      const cosY = Math.cos(ry), sinY = Math.sin(ry);
      const x2 = v.x * cosY + z1 * sinY;
      const z2 = -v.x * sinY + z1 * cosY;

      return { x: x2, y: y1, z: z2 };
    }

    function project3D(v, cx, cy) {
      const fov = 450;
      const zOffset = 380;
      const scale = fov / (fov + v.z + zOffset);
      return {
        x: cx + v.x * scale,
        y: cy + v.y * scale,
        scale: scale,
        z: v.z
      };
    }

    function render3D() {
      ctx.clearRect(0, 0, width, height);

      // Center of 3D universe: positioned towards the right side on desktop
      const cx = window.innerWidth < 992 ? width * 0.5 : width * 0.76;
      const cy = height * 0.5;

      rotX += 0.0012;
      rotY += 0.002;

      // Rotate and Project Core Vertices
      const projected = vertices.map(v => {
        const rotated = rotate3D(v, rotX, rotY);
        return project3D(rotated, cx, cy);
      });

      // Draw Core 3D Edges with Depth Shading
      edges.forEach(([i, j]) => {
        const p1 = projected[i];
        const p2 = projected[j];
        const avgZ = (p1.z + p2.z) / 2;
        const alpha = Math.max(0.08, Math.min(0.55, 0.32 + avgZ / (radius * 3)));

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = `rgba(212, 163, 115, ${alpha})`;
        ctx.lineWidth = Math.max(0.6, (p1.scale + p2.scale) * 0.85);
        ctx.stroke();
      });

      // Draw Core 3D Vertices
      projected.forEach(p => {
        const nodeAlpha = Math.max(0.2, Math.min(0.9, 0.5 + p.z / (radius * 2)));
        const nodeSize = Math.max(1.8, 3.2 * p.scale);

        ctx.beginPath();
        ctx.arc(p.x, p.y, nodeSize, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(212, 163, 115, ${nodeAlpha})`;
        ctx.fill();

        // Subtle glow on closer vertices
        if (p.z > 0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, nodeSize * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(212, 163, 115, ${nodeAlpha * 0.22})`;
          ctx.fill();
        }
      });

      // Orbit and Draw 3D Satellites
      satellites.forEach(s => {
        // Orbital drift
        const cosS = Math.cos(s.speed);
        const sinS = Math.sin(s.speed);
        const nextX = s.x * cosS - s.z * sinS;
        const nextZ = s.x * sinS + s.z * cosS;
        s.x = nextX;
        s.z = nextZ;

        const rotated = rotate3D(s, rotX * 0.8, rotY * 0.8);
        const p = project3D(rotated, cx, cy);
        const alpha = Math.max(0.1, Math.min(0.7, 0.4 + p.z / (radius * 3)));

        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, 2 * p.scale), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 183, 141, ${alpha})`;
        ctx.fill();
      });

      if (running) requestAnimationFrame(render3D);
    }

    window.addEventListener("resize", () => {
      width = canvas.width = canvas.parentElement.offsetWidth;
      height = canvas.height = canvas.parentElement.offsetHeight;
      if (reduceMotion) render3D();
    });

    // Draw one still frame for reduced motion; otherwise run only while the hero is on screen.
    if (reduceMotion || !("IntersectionObserver" in window)) {
      render3D();
    } else {
      new IntersectionObserver(([entry]) => {
        const wasRunning = running;
        running = entry.isIntersecting;
        if (running && !wasRunning) render3D();
      }).observe(canvas);
    }
  }

  // ─── 6. FLOATING BACK TO TOP WITH PROGRESS RING ───────────────
  const backToTopBtn = document.getElementById("back-to-top-btn");
  const progressCircle = document.getElementById("progress-ring-circle");
  const circumference = 2 * Math.PI * 20; // 125.66

  if (backToTopBtn && progressCircle) {
    window.addEventListener("scroll", () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const progressPercent = Math.min((scrollTop / (scrollHeight || 1)) * 100, 100);

      // Update ring offset
      const offset = circumference - (circumference * progressPercent) / 100;
      progressCircle.style.strokeDashoffset = `${offset}`;

      // Toggle button visibility
      if (scrollTop > 280) {
        backToTopBtn.classList.add("is-visible");
      } else {
        backToTopBtn.classList.remove("is-visible");
      }
    }, { passive: true });

    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0 });
    });
  }

  // ─── 7. NAVBAR SCROLLSPY ACTIVE LINK ──────────────────────────
  const sections = document.querySelectorAll("section[id]");
  window.addEventListener("scroll", () => {
    const scrollY = window.pageYOffset;
    sections.forEach((current) => {
      const sectionHeight = current.offsetHeight;
      const sectionTop = current.offsetTop - 120;
      const sectionId = current.getAttribute("id");
      const navLink = document.querySelector(`.navbar-nav a[href*="${sectionId}"]`);

      if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
        navLinks.forEach((link) => link.classList.remove("active"));
        if (navLink) navLink.classList.add("active");
      }
    });
  }, { passive: true });
});
