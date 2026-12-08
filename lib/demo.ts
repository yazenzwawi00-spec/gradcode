/** Four ready-made fictional graduates for trying the site: different gender, degree and college. */
type G = { student_id: string | number; name: string; gender: string; degree: string; college_code: string; major: string; major_en?: unknown; degree_en?: unknown };
export interface DemoGrad { id: string; name: string; ar: string; en: string }

export function demoGrads(all: G[]): DemoGrad[] {
  const used = new Set<string>();
  const want: [(g: G) => boolean, string, string][] = [
    [(g) => g.gender === 'ذكر' && g.degree === 'بكالوريوس', 'خريج بكالوريوس', 'Male, bachelor'],
    [(g) => g.gender === 'أنثى' && g.degree === 'بكالوريوس', 'خريجة بكالوريوس', 'Female, bachelor'],
    [(g) => g.gender === 'ذكر' && g.degree !== 'بكالوريوس', 'خريج دراسات عليا', 'Male, postgraduate'],
    [(g) => g.gender === 'أنثى' && g.degree !== 'بكالوريوس', 'خريجة دراسات عليا', 'Female, postgraduate'],
  ];
  const out: DemoGrad[] = [];
  for (const [ok, ar, en] of want) {
    const g = all.find((x) => ok(x) && !used.has(x.college_code)) ?? all.find(ok);
    if (!g) continue;
    used.add(g.college_code);
    out.push({ id: String(g.student_id), name: g.name, ar: `${ar} · ${g.major}`, en: `${en} · ${String(g.major_en ?? g.major)}` });
  }
  return out;
}

/** One fictional graduate per gender × college × degree level, for the 4-tap demo start. */
export interface DemoPick { id: string; name: string; female: boolean; college: string; post: boolean }
export function demoPool(all: G[]): DemoPick[] {
  const seen = new Set<string>();
  const out: DemoPick[] = [];
  for (const g of all) {
    const female = g.gender === 'أنثى';
    const post = g.degree !== 'بكالوريوس';
    const k = `${female}|${g.college_code}|${post}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ id: String(g.student_id), name: g.name, female, college: g.college_code, post });
  }
  return out;
}
