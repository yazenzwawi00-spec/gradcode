# GradCode · حفل تخرج ٥٧

**[العربية](#بالعربي) · [English](#in-english)**

## بالعربي

موقع واحد لحفل تخرج الدفعة ٥٧ في جامعة الملك فهد للبترول والمعادن، له ثلاثة أبواب:

- **الخريج:** يدخل برقمه الجامعي (٩ أرقام). إذا كان في قائمة الخريجين يقول له "ألف مبروك" وينشئ حساب، ثم يشوف رحلته في **١١ محطة** تفتح على محطة اليوم، مع **استاد ثلاثي الأبعاد** فيه مقعده وطريقه والمسيرة، وبطاقة "الآن / التالي" تعدّ له الدقائق لين دور كليته، وبطاقة تخرج يقدر يشاركها.
- **الزائر:** الأهالي (المواقف، الحافلات، البوابات، "وين خريجي؟"، خريطة الزحام المباشرة، البث وكتيّب الخريجين) أو ضيوف الشرف (مواقفهم ومدخلهم ومقاعدهم).
- **المنظم:** يدخل إذا رقمه في قائمة المنظمين، ويختار فريقه. صفحة الفريق فيها المهام والشات والخطة والملاحظات، ولوحة **مباشر** ترسل التنبيهات، وتحدد مين على المنصة، وتغيّر حالة الزحام، وتعدّ الخريجين. كل تغيير يظهر فوراً عند الجميع.

**التشغيل:**

```bash
npm install
sudo service postgresql start     # أو أي PostgreSQL، وحط الرابط في DATABASE_URL
npm run db:migrate
npm run dev                        # http://localhost:3000
npm test                           # الاختبارات الآلية
```

**تغيير المحتوى بدون كود:** كل المحتوى في مجلد `data/`. غيّر تاريخ محطة في `stations.json`، أو أضف رقم منظم في `organizers.json`، أو عدّل دليل الزوار في `visitors.json`، والموقع يتحدث مباشرة.

**مزايا إضافية:** الوضع الليلي، يشتغل بدون إنترنت بعد أول فتح (PWA)، عربي وإنجليزي، رسائل خطأ واضحة مع الحل، بديل 2D تلقائي للجوالات الضعيفة، وشاشة "عن المشروع" للحكام.

كل الأسماء والأرقام وهمية للعرض.

## In English

A guided journey for graduates of batch 57: one page that leads each graduate through the **11 stations**, from checking graduation status to after the ceremony, opening on **today's station** (Riyadh time). Stations 8 to 10 show an interactive **3D stadium (Three.js)**: the graduate's college zone and seat, the walk from the gathering building to the East Gate and the seat, and the march past the stage. A light 2D map is the fallback on weak phones.

Built for the GradXthon tech track (6–8 Dec 2026) by team GradCode.

## Run it (5 minutes)

```bash
npm install
npm run dev          # http://localhost:3000
```

That is all the journey needs: it reads its content from `data/*.json`, no database.

Useful URLs: `/?g=G57-0001` (open a sample graduate), `/?date=2027-04-15T19:30:00%2B03:00` (preview any day), `/?lang=en`.

## Home page: three roles

`/` opens **حفل تخرج ٥٧** with three doors:

- **Graduate**: enter the 9-digit student ID (2 + entry year, e.g. `202180810`). On the list (`data/graduates.json`) → congratulations → create account (mobile, ID again, first and last name, password) → log in → your journey. Not on the list → "your graduation is not this year yet".
- **Visitor**: families (parking, buses, gates, seating, after the ceremony, agenda, stadium map) or guests of honor (reserved parking, entrance, official seats, hospitality). Content in `data/visitors.json`.
- **Organizer**: ID must be in `data/organizers.json`; sign up with a team from `data/teams.json`; the team page has tasks (ticked for the whole team), team chat, practice plan and notes.

Accounts, sessions, chat and task ticks are in Postgres (`db/migrations/003_portal.sql`, `server/services/portal.ts`, `/api/portal/*`). A shared family link `/?g=<graduate id>` still opens one graduate's journey without an account.

## Change the content, not the code

Everything the graduate sees comes from [`data/`](data/README.md):

| File | Content |
|---|---|
| `data/stations.json` | The 11 stations: question, open/close time, summary, steps, men/women notes, what to bring, next deadline |
| `data/graduates.json` | Graduate records (organizers' fields: seat_zone, seat_row, gathering_point, stadium_gate, …) |
| `data/colleges.json` | Colleges, colours and graduate counts, used to size each college's zone on the field |
| `data/stadium.json` | Stage, gates, exits, gathering buildings and the march path |

Edit a date in `stations.json` and reload: the journey moves to the right station. The files are validated on load, so a typo gives a clear error instead of a broken page. The current files are **fictional sample data** in the organizers' format; drop in the official files when available.

## How it is built

```
app/page.tsx                 server page: loads data/*.json, renders the journey
app/api/journey/graduate/    look up one graduate by ID (rate limited)
components/journey/          Journey (stations, navigation, motion), Welcome, DatePreview
components/stadium/          Stadium3D (Three.js), Stadium2D (SVG fallback), StadiumView (picks one)
lib/journey.ts               journey engine: which station is "today" (pure, unit tested)
lib/stadium.ts               stadium geometry: college zones, seat position, routes (pure)
lib/personalize.ts           links a graduate's record to each station
lib/i18n.ts                  Arabic / English strings
server/data/files.ts         data layer: reads, validates and caches data/*.json
```

Main decisions: Next.js (one codebase for pages and API, deploys to Vercel); Three.js loaded only on stadium stations so the first page stays light; device check (WebGL, data saver, memory) chooses 3D or 2D, and the user can switch; motion respects `prefers-reduced-motion`.

## Extra layer: ceremony operations (optional)

Beyond the hackathon scope, the repo also contains a ceremony management backend: PostgreSQL schema with the business rules enforced in the database, secure QR tickets, single-use atomic gate check-in, guest invitations with allowance limits, seating, audit log and role-based staff access (`db/`, `server/services/`, `app/api/`). It needs PostgreSQL:

```bash
cp .env.example .env            # set DATABASE_URL and TOKEN_KEY
npm run db:reset && npm run db:seed
npm test                        # journey engine + 22 business-rule tests (needs a gradcode_test database)
```

## Data and privacy

All names, IDs and dates in this repository are fictional, made for the hackathon.
