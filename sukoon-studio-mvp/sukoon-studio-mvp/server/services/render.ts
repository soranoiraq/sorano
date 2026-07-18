import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { RenderJob, VideoProject } from '../../src/types/index.js';
import { config } from '../config.js';
import { findRecord, upsertRecord } from '../store/jsonStore.js';

const sizes = { '9:16': [1080, 1920], '16:9': [1920, 1080], '4:5': [1080, 1350], '1:1': [1080, 1080] } as const;
const colors = { emerald: '0x10261A', midnight: '0x0B1022', sand: '0x493A27', ivory: '0xD9D1C2' } as const;

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const p = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    p.stderr.on('data', d => { stderr += String(d); });
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve() : reject(new Error(stderr.slice(-4000) || `Process exited ${code}`)));
  });
}

function runCapture(command: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = '';
    p.stdout.on('data', d => { stdout += String(d); });
    p.stderr.on('data', d => { stderr += String(d); });
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve(stdout.trim()) : reject(new Error(stderr.slice(-4000) || `Process exited ${code}`)));
  });
}
async function mediaDuration(file: string) {
  const raw = await runCapture(config.ffprobePath, ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',file]);
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('تعذر تحديد مدة مقطع التلاوة.');
  return seconds;
}
async function existingFontDir() {
  const candidates = ['/usr/share/fonts/truetype/noto','/usr/share/fonts/opentype/noto'];
  for (const candidate of candidates) { try { await fs.access(candidate); return candidate; } catch { /* try next */ } }
  return undefined;
}
function filterPath(file: string) { return file.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'"); }

function assTime(seconds: number) { const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); const s = (seconds % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2,'0')}:${s}`; }
function escapeAss(text: string) { return text.replace(/\\/g, '\\\\').replace(/{/g, '\\{').replace(/}/g, '\\}').replace(/\n/g, '\\N'); }
async function download(url: string, file: string) {
  const parsed = new URL(url);
  if (!config.allowedMediaHosts.has(parsed.hostname)) throw new Error(`Audio host is not allowlisted: ${parsed.hostname}`);
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Audio download failed: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 50 * 1024 * 1024) throw new Error('Audio segment is too large');
  await fs.writeFile(file, bytes);
}

export async function processRender(jobId: string) {
  const job = await findRecord<RenderJob>('renders', jobId);
  if (!job) return;
  const project = await findRecord<VideoProject & { id: string }>('projects', job.projectId);
  if (!project) return fail(job, 'المشروع غير موجود.');
  try {
    await fs.mkdir(config.renderDir, { recursive: true });
    const work = path.join(config.renderDir, `${jobId}-work`); await fs.mkdir(work, { recursive: true });
    await update(job, 'preparing', 10);
    const audioFiles: string[] = [];
    const durations: number[] = [];
    for (let i = 0; i < project.verses.length; i += 1) {
      const url = project.verses[i].audioUrl;
      if (!url) throw new Error('لا توجد روابط صوت حقيقية. أضف بيانات Quran Foundation ثم أعد تحميل التلاوة.');
      const target = path.join(work, `${String(i).padStart(3,'0')}.mp3`);
      await download(url, target); audioFiles.push(target); durations.push(await mediaDuration(target));
      await update(job, 'preparing', 10 + Math.round(((i + 1) / project.verses.length) * 25));
    }
    const concatFile = path.join(work, 'concat.txt');
    await fs.writeFile(concatFile, audioFiles.map(f => `file '${f.replaceAll("'", "'\\''")}'`).join('\n'));
    const audioOut = path.join(work, 'audio.m4a');
    await run(config.ffmpegPath, ['-y','-f','concat','-safe','0','-i',concatFile,'-c:a','aac','-b:a','192k',audioOut]);
    const starts: number[] = []; let cursor = 0;
    for (const duration of durations) { starts.push(cursor); cursor += duration; }
    const [w,h] = sizes[project.ratio];
    const subtitle = path.join(work, 'verses.ass');
    const fontSize = Math.round(Math.min(w,h) * 0.052);
    const primary = project.template === 'ivory' ? '&H00252525' : '&H00FFFFFF';
    const events = project.verses.map((v,i) => `Dialogue: 0,${assTime(starts[i])},${assTime(starts[i] + durations[i])},Quran,,0,0,0,,${escapeAss(v.textUthmani)}${project.showVerseNumber ? `  ﴿${v.verseNumber}﴾` : ''}`).join('\n');
    await fs.writeFile(subtitle, `[Script Info]\nScriptType: v4.00+\nPlayResX: ${w}\nPlayResY: ${h}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: Quran,Noto Naskh Arabic,${fontSize},${primary},${primary},&H80000000,&H40000000,-1,0,0,0,100,100,0,0,1,3,1,5,80,80,200,1\n\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n${events}`,'utf8');
    await update(job, 'rendering', 50);
    const output = path.join(config.renderDir, `${jobId}.mp4`);
    const totalDuration = durations.reduce((sum, value) => sum + value, 0);
    const fontDir = await existingFontDir();
    const subtitleFilter = `subtitles='${filterPath(subtitle)}'${fontDir ? `:fontsdir='${filterPath(fontDir)}'` : ''}`;
    await run(config.ffmpegPath, ['-y','-f','lavfi','-i',`color=c=${colors[project.template]}:s=${w}x${h}:r=30:d=${totalDuration}`,'-i',audioOut,'-vf',subtitleFilter,'-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-shortest','-movflags','+faststart',output]);
    await fs.rm(work, { recursive: true, force: true });
    const done = { ...job, status: 'completed' as const, progress: 100, outputUrl: `/renders/${jobId}.mp4`, updatedAt: new Date().toISOString() };
    await upsertRecord('renders', done);
  } catch (e) { await fail(job, e instanceof Error ? e.message : 'فشل الرندر'); }
}
async function update(job: RenderJob, status: RenderJob['status'], progress: number) { Object.assign(job,{status,progress,updatedAt:new Date().toISOString()}); await upsertRecord('renders',job); }
async function fail(job: RenderJob, error: string) { Object.assign(job,{status:'failed',progress:100,error,updatedAt:new Date().toISOString()}); await upsertRecord('renders',job); }
