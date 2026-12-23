import type { DataIndex, SeriesFile } from './types.ts';
import type { Baselines } from '../engine/predictability.ts';

// Two ways to reach the derived files, both local: the dev server (npm run dev serves ./derived)
// or a folder the user picks in the browser. Nothing is uploaded anywhere.
export interface DataSource {
  label: string;
  index(): Promise<DataIndex>;
  series(id: string): Promise<SeriesFile>;
  /** league habit values written by scripts/build-baselines.ts; null when the file was not built */
  baselines(): Promise<Baselines | null>;
}

export function serverSource(base = './derived'): DataSource {
  const cache = new Map<string, Promise<SeriesFile>>();
  return {
    label: 'local dev server',
    async index() {
      const res = await fetch(`${base}/index.json`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`index.json: HTTP ${res.status}`);
      return res.json();
    },
    async baselines() {
      const res = await fetch(`${base}/baselines.json`, { cache: 'no-store' });
      return res.ok ? res.json() : null;
    },
    series(id) {
      if (!cache.has(id)) {
        cache.set(
          id,
          fetch(`${base}/series/${id}.json`).then((r) => {
            if (!r.ok) throw new Error(`series ${id}: HTTP ${r.status}`);
            return r.json();
          })
        );
      }
      return cache.get(id)!;
    }
  };
}

/** Files picked with <input webkitdirectory> pointing at the derived folder. */
export function folderSource(files: FileList): DataSource {
  const byName = new Map<string, File>();
  for (const f of Array.from(files)) {
    const path = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    const parts = path.split('/');
    const name = parts.slice(-2).join('/');
    byName.set(name, f);
    const last = parts[parts.length - 1];
    if (last === 'index.json' || last === 'baselines.json') byName.set(last, f);
  }
  const read = async (key: string) => {
    const f = byName.get(key);
    if (!f) throw new Error(`${key} not found in the chosen folder`);
    return JSON.parse(await f.text());
  };
  return {
    label: 'local folder',
    index: () => read('index.json'),
    baselines: () => (byName.has('baselines.json') ? read('baselines.json') : Promise.resolve(null)),
    series: (id) => read(`series/${id}.json`)
  };
}

export async function loadSeries(source: DataSource, ids: string[], onProgress?: (done: number) => void) {
  const out: SeriesFile[] = [];
  let done = 0;
  // A few at a time keeps a weak laptop responsive.
  const queue = ids.slice();
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const id = queue.shift()!;
      out.push(await source.series(id));
      onProgress?.(++done);
    }
  });
  await Promise.all(workers);
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
