// Portfolio interactions: nav, scroll reveal, autoplaying demo videos, image
// swap, and the PickUp live-Postgres panel. No frameworks, no build step.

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

// ---- PickUp: run the repo's real SQL in PGlite (Postgres in WebAssembly) -------------
const PGLITE = "https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.1/dist/index.js";
const RIDER = "11111111-1111-4111-8111-111111111111";
const DANA = "22222222-2222-4222-8222-222222222222";
const SAM = "33333333-3333-4333-8333-333333333333";
const NAMES = { [RIDER]: "Riley (rider)", [DANA]: "Dana (driver)", [SAM]: "Sam (driver)" };
const FLOW = ["requested", "accepted", "en_route", "arrived", "in_progress", "completed"];

const panel = document.getElementById("pg-demo");
if (panel) {
  const log = panel.querySelector(".pg-log");
  const buttons = Object.fromEntries([...panel.querySelectorAll("[data-act]")].map((b) => [b.dataset.act, b]));
  const states = [...panel.querySelectorAll(".pg-states li")];
  let db = null;
  let rideId = null;
  let status = null;

  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const write = (cls, text) => {
    log.insertAdjacentHTML("beforeend", `<span class="${cls}">${esc(text)}</span>\n`);
    log.scrollTop = log.scrollHeight;
  };
  const showStatus = (s) => {
    status = s;
    const idx = FLOW.indexOf(s);
    states.forEach((li) => {
      const i = FLOW.indexOf(li.dataset.s);
      li.classList.toggle("now", li.dataset.s === s);
      li.classList.toggle("done", s !== "canceled" && i >= 0 && i < idx);
    });
    const open = !!rideId;
    buttons.race.disabled = !open || s !== "requested";
    buttons.advance.disabled = !open || !FLOW.includes(s) || s === "completed" || s === "requested";
    buttons.skip.disabled = !open || s === "completed" || s === "canceled";
    buttons.cancel.disabled = !open || s === "completed" || s === "canceled";
  };
  const as = (uid) => db.exec(`SELECT set_config('request.jwt.claim.sub', '${uid}', false)`);
  const run = async (who, sql) => {
    write("dim", `-- as ${NAMES[who]}`);
    write("sql", sql);
    await as(who);
    try {
      const r = await db.query(sql);
      const row = r.rows[0];
      write("ok", row ? `OK  ${JSON.stringify(row)}` : "OK");
      return row;
    } catch (e) {
      write("err", `ERROR:  ${e.message}`);
      return null;
    }
  };

  buttons.boot.addEventListener("click", async () => {
    const b = buttons.boot;
    b.disabled = true;
    b.textContent = "Downloading Postgres (WebAssembly, ~3 MB)…";
    log.textContent = "";
    try {
      const { PGlite } = await import(PGLITE);
      db = new PGlite();
      // Two-function stand-in for Supabase's auth schema (same shape as Supabase's own).
      await db.exec(`
        CREATE SCHEMA auth;
        CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
          $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'authenticated'::text $$;
        CREATE ROLE authenticated; CREATE ROLE anon;`);
      write("dim", "-- Postgres booted in your browser. Supabase auth stubbed (auth.uid, auth.role).");
      for (const f of ["schema.sql", "001_ride_lifecycle.sql"]) {
        const sql = await (await fetch(`assets/pickup/${f}`)).text();
        await db.exec(sql);
        write("ok", `-- ran ${f} from the repo, unmodified (${sql.split("\n").length} lines)`);
      }
      await db.exec(`
        INSERT INTO auth.users VALUES
          ('${RIDER}', '{"full_name":"Riley"}'), ('${DANA}', '{"full_name":"Dana"}'), ('${SAM}', '{"full_name":"Sam"}');
        UPDATE public.profiles SET role = 'driver' WHERE id IN ('${DANA}', '${SAM}');
        INSERT INTO public.driver_subscriptions (driver_id, status) VALUES ('${DANA}', 'active'), ('${SAM}', 'active');`);
      write("dim", "-- seeded: rider Riley; drivers Dana and Sam, both with active subscriptions");
      b.hidden = true;
      buttons.request.disabled = false;
      buttons.expire.disabled = false;
      showStatus(null);
      write("dim", "-- Now: request a ride, then try to break the rules.");
    } catch (e) {
      b.disabled = false;
      b.textContent = "Retry: boot Postgres";
      write("err", `Could not start Postgres in this browser: ${e.message}`);
    }
  });

  buttons.request.addEventListener("click", async () => {
    const row = await run(RIDER, `INSERT INTO public.rides (rider_id, origin, destination, est_price_cents)
VALUES ('${RIDER}', '{"address":"FSU Strozier Library"}', '{"address":"TLH Airport"}', 1840)
RETURNING id, status;`);
    if (row) {
      rideId = row.id;
      showStatus(row.status);
    }
  });

  buttons.race.addEventListener("click", async () => {
    write("dim", "-- Dana and Sam both tap Accept. accept_ride() only matches a ride that is");
    write("dim", "-- still 'requested' with no driver, so exactly one UPDATE can win.");
    const a = await run(DANA, `SELECT status, driver_id FROM public.accept_ride('${rideId}');`);
    await run(SAM, `SELECT status, driver_id FROM public.accept_ride('${rideId}');`);
    if (a) showStatus(a.status);
  });

  buttons.advance.addEventListener("click", async () => {
    const next = FLOW[FLOW.indexOf(status) + 1];
    const row = await run(DANA, `UPDATE public.rides SET status = '${next}' WHERE id = '${rideId}' RETURNING status;`);
    if (row) showStatus(row.status);
  });

  buttons.skip.addEventListener("click", async () => {
    const row = await run(DANA, `UPDATE public.rides SET status = 'completed' WHERE id = '${rideId}' RETURNING status;`);
    if (row) showStatus(row.status);
  });

  buttons.cancel.addEventListener("click", async () => {
    const row = await run(RIDER, `UPDATE public.rides SET status = 'canceled' WHERE id = '${rideId}' RETURNING status;`);
    if (row) showStatus(row.status);
  });

  buttons.expire.addEventListener("click", async () => {
    await run(SAM, `UPDATE public.driver_subscriptions SET status = 'expired' WHERE driver_id = '${SAM}' RETURNING status;`);
    buttons.expire.disabled = true;
    write("dim", "-- Request a new ride: Sam can no longer accept it.");
  });
}
