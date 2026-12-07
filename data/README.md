# Journey data

The whole guided journey is driven by these files. Change a date, a college or a text here and the site updates. No code change.

| File | What it is | Source |
|---|---|---|
| `stations.json` | The 11 stations, in order, with open/close times (Riyadh) | **Placeholder in the organizers' format** until their `stations.json` is dropped in. Each station also has `ask` (`q`, `yes`, `no`): the simple guide's yes/no question, what to say for each answer, and `how` buttons (`link`, `map`, `calendar`, `detail`) |
| `graduates.json` | 151 fictional graduates | **Generated placeholder** in the organizers' field format (`npm run data:graduates`) |
| `colleges.json` | Colleges, codes, colors, graduate counts per group (batch 56) | Track guide, section 03. Business code is a guess |
| `messages.json` | Messages from the university shown in the graduate's messages panel once their time comes (live announcements from the organizer panel are added to the same list) | **Sample text** |
| `contacts.json` | "Need help?" screen: who to contact and where graduation emails arrive | Registrar and directory links are KFUPM's public sites; the committee email is a **sample** (`example.com`) until the organizers give the real one |
| `stadium.json` | Field, stage, gates, exits, gathering buildings, march path | Track guide sections 03, 04, 08. Positions are approximate, not to scale |

Text fields may be a plain string (Arabic) or `{ "ar": "...", "en": "..." }`.
When the organizers' real files arrive, replace `stations.json` and `graduates.json` with them; the loader validates them on startup and reports any problem.
