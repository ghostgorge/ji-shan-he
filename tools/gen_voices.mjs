// 用 ElevenLabs 为对话台词批量生成配音。
//
// 用法（PowerShell）：
//   $env:ELEVENLABS_API_KEY = "你的 key"
//   node tools/gen_voices.mjs            # 只生成还没有的
//   node tools/gen_voices.mjs --force    # 全部重新生成
//   node tools/gen_voices.mjs --list     # 只列出台词，不调用接口
//
// 每个说话人用哪个声音，在 tools/voices.json 里填 ElevenLabs 的 voice_id（留空的说话人会跳过）。
// 生成的文件：assets/voice/<台词id>.mp3，以及 assets/voice/manifest.json（游戏据此决定播放哪些配音）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'assets', 'voice');
const { allLines, SPEAKERS } = await import(pathToFileURL(path.join(ROOT, 'src', 'dialogue.js')).href);
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'voices.json'), 'utf8'));
const args = new Set(process.argv.slice(2));
const lines = allLines();

if (args.has('--list')) {
  for (const l of lines) console.log(`${l.id}\t${SPEAKERS[l.who]?.name ?? l.who}\t${l.text}`);
  console.log(`共 ${lines.length} 句`);
  process.exit(0);
}

const key = process.env.ELEVENLABS_API_KEY;
if (!key) { console.error('请先设置环境变量 ELEVENLABS_API_KEY'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

let made = 0, skipped = 0;
for (const l of lines) {
  const voice = cfg.voices[l.who];
  const file = path.join(OUT, `${l.id}.mp3`);
  if (!voice) { skipped += 1; continue; }
  if (fs.existsSync(file) && !args.has('--force')) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: l.text, model_id: cfg.model ?? 'eleven_v4', language_code: 'zh', voice_settings: cfg.settings }),
  });
  if (!res.ok) { console.error(`✗ ${l.id}: ${res.status} ${await res.text()}`); continue; }
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  made += 1;
  console.log(`✓ ${l.id}  ${l.text}`);
}

// 清单：目录里实际存在的配音
const ids = fs.readdirSync(OUT).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(ids, null, 0));
console.log(`新生成 ${made} 句，未配置声音而跳过 ${skipped} 句，清单共 ${ids.length} 句`);
