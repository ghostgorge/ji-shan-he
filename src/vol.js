// 卷：四卷书各自一张地图。地址 ?vol=2 打开第二卷（卷一不带参数）。
const params = new URLSearchParams(location.search);
const v = +params.get('vol');
export const VOL = [1, 2, 3, 4].includes(v) ? v : 1;
export const AUTOSTART = params.get('start') === '1';
// 卷四沿用卷一的地形与路线（冬天）
export const GEO = VOL === 4 ? 1 : VOL;
export const WINTER = VOL === 4;

export const VOLUMES = [
  { id: 1, n: '卷一', season: '春', title: '寄往海边的书', seal: 0 },
  { id: 2, n: '卷二', season: '盛夏', title: '弯河', seal: 1 },
  { id: 3, n: '卷三', season: '秋', title: '麦田与远山', seal: 2 },
  { id: 4, n: '卷四', season: '冬', title: '归', seal: 3 },
];

export function openVolume(n, start = true) {
  const q = new URLSearchParams();
  if (n !== 1) q.set('vol', n);
  if (start) q.set('start', '1');
  location.search = q.toString();
}

// 各卷存档分开；风物志与卷的完成情况放在共用的书架存档里
export const SAVE_KEY = VOL === 1 ? 'shanhai.save' : `shanhai.save.v${VOL}`;
export const SHELF_KEY = 'shanhai.shelf';
// 进度：第一次只能按卷一→卷四的顺序读；四卷读完后可以随意翻开任何一卷
export function volumeDone(n) {
  if ((readShelf().done || []).includes(n)) return true;
  // 早先的存档：卷一里已经为父亲点过灯，也算读完了卷一
  if (n === 1) { try { return (JSON.parse(localStorage.getItem('shanhai.save') || '{}').memories || []).includes(6); } catch { return false; } }
  return false;
}
export function cleared() { return volumeDone(4); }
export function isUnlocked(n) { return n === 1 || cleared() || volumeDone(n - 1); }
export function markDone(n) { const s = readShelf(); s.done = [...new Set([...(s.done || []), n])]; writeShelf(s); }
// 卷册页：某一卷补了几折（读那一卷自己的存档）
export function volumeProgress(n) {
  try {
    const s = JSON.parse(localStorage.getItem(n === 1 ? 'shanhai.save' : `shanhai.save.v${n}`) || 'null');
    if (!s) return { helped: 0, started: false };
    const h = new Set(s.helped || []);
    if (n === 1 && (s.memories || []).includes(6)) h.add('father');
    if (n === 3 && (s.flags || []).includes('v3done')) h.add('moon');
    return { helped: Math.min(7, h.size), started: true };
  } catch { return { helped: 0, started: false }; }
}
export function readShelf() { try { return JSON.parse(localStorage.getItem(SHELF_KEY) || '{}'); } catch { return {}; } }
export function writeShelf(s) { try { localStorage.setItem(SHELF_KEY, JSON.stringify(s)); } catch { /* 忽略 */ } }
