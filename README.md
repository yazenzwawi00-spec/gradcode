# GradCode · حفل تخرج ٥٧

**[العربية](#بالعربي) · [English](#in-english)**

<p align="center">
  <img src="docs/screenshots/1-ceremony-flow.png" width="180" alt="مجريات الحفل">
  <img src="docs/screenshots/2-home.png" width="180" alt="الصفحة الرئيسية">
  <img src="docs/screenshots/3-journey.png" width="180" alt="رحلة الخريج">
  <img src="docs/screenshots/4-all-steps.png" width="180" alt="كل المراحل">
</p>
<p align="center">
  <img src="docs/screenshots/5-stadium-seat.png" width="180" alt="الاستاد ثلاثي الأبعاد">
  <img src="docs/screenshots/6-campus-map-3d.png" width="180" alt="خريطة الجامعة ثلاثية الأبعاد">
  <img src="docs/screenshots/7-find-my-graduate-dark.png" width="180" alt="وين خريجي؟ الوضع الليلي">
  <img src="docs/screenshots/8-journey-english.png" width="180" alt="English">
</p>

## بالعربي

موقع واحد لحفل تخرج الدفعة ٥٧ في جامعة الملك فهد للبترول والمعادن. أول ما تفتحه يعرض لك **مجريات الحفل** (قبل وأثناء وبعد)، وبعدها تختار وش أنت:

- **خريج:** تكتب رقمك الجامعي. إذا اسمك في القائمة يقول لك "ألف مبروك" وينشئ حسابك (الاسم يجي تلقائياً). أول شي يطلع لك **قائمة الخريج**: طريق مسيرة تخرج فيه محطات مقسومة (قبل الحفل، يوم الحفل، بعد الحفل)، كل خطوة فعل واضح (قدّم على التخرج، استلم الزي، أرسل الدعوات). المفتوحة وحدة بس، والباقي باهت ومقفل. تضغطها، تسوي مهامها الصغيرة وتعلّم عليها، وفيها أزرار توريك كيف (رابط، خريطة، تقويم، الاستاد)، وبعدها شاشة "خلصت ✓" وترجع للقائمة وقبعة التخرج تنرمي للخطوة اللي بعدها. وعلى اليسار **الرسائل** (تنبيهات الجامعة وإعلانات اللجنة المباشرة). ومن "كل التفاصيل" تفتح رحلتك الكاملة في **١١ مرحلة** تفتح على مرحلة اليوم، وكل مرحلة **مقفلة لين يجي وقتها**. فيها:
  - **استاد ثلاثي الأبعاد** فيه مقعدك وطريقك من البوابة والمسيرة للمنصة.
  - **كل المراحل باختصار:** وش تسوي في كل مرحلة وتاريخها، ونسبة إنجازك، وبطاقة "يوم الحفل باختصار".
  - زر يضيف **كل المواعيد لتقويمك** مع تذكير قبلها بيوم.
  - بطاقة "الآن / التالي" تتحدث مباشرة، وبطاقة تخرج تقدر تشاركها.
- **زائر:** الأهالي أو ضيوف الشرف. الدليل، و**خريطة الجامعة ثلاثية الأبعاد** بمسارات الدخول والخروج والحافلات لكل فئة، و"وين خريجي؟"، وزحام الاستاد المباشر، والبث وكتيّب الخريجين.
- **منظم:** يدخل إذا رقمه في قائمة المنظمين. صفحة فريقه فيها المهام والشات والخطة والملاحظات، ولوحة **مباشر** ترسل تنبيه يوصل لكل الشاشات خلال ثواني، وتحدد مين على المنصة، وتغيّر حالة الزحام.

**يشتغل على كل جهاز:** جوال وكمبيوتر، عربي وإنجليزي (زر واضح في كل شاشة)، وضع ليلي، يشتغل بدون نت بعد أول فتح، وبديل 2D تلقائي للجوالات الضعيفة.

**للحكّام:** تحت الرحلة زر **"وضع العرض"**: ضغطة وحدة وتشوف يوم استلام الزي أو ليلة البروفة أو وقت الحفل. ورقم تجربة: `202173578`.

**تغيير المحتوى بدون كود:** كل شي في مجلد [`data/`](data/README.md). غيّر تاريخ مرحلة في `stations.json` والموقع يتحدث لحاله.

كل الأسماء والأرقام وهمية للعرض.

## In English

A companion site for KFUPM's batch 57 graduation (Thu 15 April 2027, 8 PM). It opens with the **ceremony flow** (before, during, after), then asks who you are:

| Role | What they get |
|---|---|
| **Graduate** | Student-ID check against the list → congrats → account (name filled in from the list) → a **Graduate checklist** first: a graduation-march road of milestones in three parts (before / during / after the ceremony), each item an action (Apply to graduate, Pick up your gown…). Only the next item is open; the rest are dimmed and locked. Tapping it walks through small tasks to tick, with buttons that show how (link, map, calendar, stadium), then a "done" screen; back on the map the item gets a ✓ and the graduation cap is tossed to the next one. A **messages panel** slides in from the left (university messages + organizers' live announcements, unread badge). Celebration sounds are made in code with the Web Audio API (no audio files or copyrighted music), with a sound on/off button. Also: a "your next step" card with time left to the deadline, one-tap reminders (every date into your calendar with alerts), share-with-family link, a ceremony-day mode (countdown, where to be now, "where do I go now?"), confetti per finished section, and a digital graduation card at the end. Designed with Shneiderman's eight golden rules (consistency, shortcuts, feedback, closure, error prevention, undo, user control, low memory load). "All details" opens the full **11-step journey** on that step. Future steps stay **locked until their date**. 3D stadium with your seat, route and the march; an "all steps at a glance" panel with your progress and a ceremony-day card; every date to your calendar with a reminder the day before; a live now/next card; a shareable graduation card. |
| **Visitor** | Families or guests of honor: the guide, a **3D campus map** with entry, exit and shuttle routes per group, "find my graduate" (best stand section), live stadium crowds, stream and booklet. |
| **Organizer** | Only IDs on the organizers' list. Team page with tasks, chat, plan and notes, plus a **live panel**: broadcast an alert to every screen in seconds, set who is on stage, mark crowded spots. |

Works on phone and desktop, Arabic and English on every screen, night mode, offline after the first visit (PWA), automatic 2D fallback on weak phones, link-preview image.

**For judges:** the **Demo** button under the journey jumps to gown day, rehearsal night or the ceremony in one tap. Sample graduate ID: `202173578`.

## Run it

```bash
npm install
npm run dev                        # http://localhost:3000
npm test                           # unit + database tests
```

That is all: with no database configured, the site runs on a built-in in-memory PostgreSQL (fallback for demos and tests; data resets on restart). For real use, set `DATABASE_URL` in `.env` (see `.env.example`); tables are created automatically on the first request. Details: [docs/DATABASE.md](docs/DATABASE.md).

**Deploy on Vercel:** import the repo. For saved accounts, add a Neon database from the project's **Storage** tab and redeploy; nothing else to run.

**Contributing / adding a feature:** see [CONTRIBUTING.md](CONTRIBUTING.md) (layers, rules, a worked example).

## Change the content, not the code

| File | Content |
|---|---|
| `data/stations.json` | The 12 steps: the question, open/close time, the answer line, an info card (`info`), and the checklist of real actions (`tasks`) |
| `data/graduates.json` | Graduate records in the organizers' fields (seat_zone, seat_row, gathering_point, stadium_gate, …) |
| `data/colleges.json`, `data/stadium.json` | Colleges and counts (zone sizes), stage, gates, exits, march path |
| `data/flow.json` | The ceremony-flow screen |
| `data/visitors.json`, `data/places.json` | Visitor guides and crowd-map spots |
| `data/organizers.json`, `data/teams.json` | Who may sign up as an organizer, teams, their tasks and plan |

Files are validated when loaded, so a typo gives a clear error instead of a broken page. Edit a date and reload: the journey moves.

## How it is built

```
app/page.tsx                  server page: loads data/*.json
app/api/**/route.ts           thin HTTP routes: validate input (zod) -> call a service -> JSON
app/api/portal/*              accounts (scrypt passwords, httpOnly cookie), team chat and tasks, password reset
app/api/live                  live state: public read, organizers write (row lock, one shared reducer)
app/api/assistant             «اسأل المساعد»: Claude answers only from our data; FAQ matching when no API key
server/config.ts, db.ts       environment, the one database pool (PostgreSQL, or in-memory PGlite fallback)
server/migrate.ts             applies db/migrations automatically on first use
server/services/              business rules: portal (accounts, sessions, teams), live, tickets
server/data/files.ts          reads and validates data/*.json (cached until the file changes)
server/http.ts                route wrapper: CSRF, rate limit, one error shape
components/portal/            home, ceremony flow, sign-up / log-in, visitor guides, team page
components/journey/           graduate app (GuidedJourney: home, steps, tickets, more), StepSheet (one step), cards, forms
components/ui/                shared pieces: Sheet, ShareSheet, buttons, loaders, FAST Matrix
components/stadium/           Stadium3D (Three.js, loaded only when needed), Stadium2D (SVG fallback)
components/live/              live banner, organizer panel, crowd map, find my graduate, booklet, 3D campus map
components/motion/            MotionProvider (Lenis smooth scroll on the GSAP ticker + ScrollTrigger section reveals), Count (count-up numbers)
components/bits/              React Bits components we use: BlurText (home title), LightRays (home hero), StarBorder (primary button)
public/campus-3d/             the 3D campus map page (scripts/import-campus3d.mjs)
lib/journey.ts                which step is "today", step state, calendar file (pure, unit tested)
lib/dayRoute.ts               ceremony-day route per graduate (gate, lot, bus, gathering) and Google Maps links
lib/live.ts                   live-state reducer shared by server and browser
lib/en.ts                     English for the organizers' Arabic-only fields
db/migrations/                SQL: accounts, sessions, team chat, task ticks, live state, ticket scans (docs/DATABASE.md)
tests/                        vitest: journey logic, gates, portal, live, tickets (run on the in-memory DB by default)
```

Decisions: Next.js (pages and API in one app, deploys to Vercel); plain SQL migrations with rules as constraints; polling every 4 s plus a browser channel for the live panel (works on serverless); Three.js loaded only on stadium steps; motion respects `prefers-reduced-motion`; a crash in a 3D view falls back to the 2D view.

## Motion

- `components/motion/MotionProvider.tsx` is mounted once (in `app/layout.tsx` and the preview entry). It starts Lenis and drives it from `gsap.ticker`, so Lenis and ScrollTrigger update on the same frame. It also fades in each top-level section that starts below the screen.
- What is already on screen when a page opens never waits for an animation.
- With `prefers-reduced-motion: reduce`, Lenis, the reveals, the count-ups and the light rays are all off, and the page looks as it does without motion.
- The React Bits files in `components/bits/` are copied from https://github.com/DavidHDev/react-bits (MIT + Commons Clause). The only change is an `as` prop on BlurText, so the home title stays an `<h1>`.

## Brand (KFUPM Brand Guidelines v1.2)

- Colours (6.1, 6.7): KFUPM Turquoise `#115F66` leads, KFUPM Beige `#ECE0C7` is the calm page base, KFUPM Yellow `#F0BA4F` is the accent for the main celebratory actions, KFUPM Green `#009767` marks finished steps. Web feedback colours for success, error, warning and info. Tokens live in `app/globals.css`.
- College colours (6.3) colour each college in the stats, stadium and seat maps (`data/colleges.json`).
- Type (7.3/7.4): IBM Plex Sans Arabic for Arabic and Latin, Segoe UI as the fallback. KFUPM Display is licensed and not public, so headings use Plex Bold.
- Logo (3.x): the official lockup and icon (`public/brand/`), top right in both languages, white on dark, turquoise on light.
- FAST Matrix (8.x) in `components/ui/FastMatrix.tsx`: the 5° skewed units. On the ID card they light up with your readiness, so the pattern carries meaning. Icons sit on the logo's octagon (11.1).
- Contrast: every screen passes axe-core WCAG 2.2 AA at 360 and 390 px, with no sideways scrolling.

## Data and privacy

All names, IDs and dates are fictional, made for the hackathon. Passwords are hashed with scrypt; sessions are random tokens stored only as hashes.
