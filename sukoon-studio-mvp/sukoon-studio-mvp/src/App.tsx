import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, CirclePlay, Download, GitBranch, Loader2, Play, Save, Sparkles, Upload } from 'lucide-react';
import { api } from './lib/api';
import type { AspectRatio, Chapter, Reciter, RenderJob, TemplateId, Verse, VideoProject } from './types';
import { StatusPill } from './components/StatusPill';
import { VideoPreview } from './components/VideoPreview';

const templates: { id: TemplateId; name: string }[] = [
  { id: 'emerald', name: 'زمرد هادئ' }, { id: 'midnight', name: 'ليل روحاني' },
  { id: 'sand', name: 'رمال دافئة' }, { id: 'ivory', name: 'عاجي فاخر' }
];

export default function App() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [status, setStatus] = useState({ quranConfigured: false, youtubeConfigured: false, ffmpeg: false });
  const [chapterId, setChapterId] = useState(1);
  const [reciterId, setReciterId] = useState(7);
  const [fromVerse, setFromVerse] = useState(1);
  const [toVerse, setToVerse] = useState(7);
  const [ratio, setRatio] = useState<AspectRatio>('9:16');
  const [template, setTemplate] = useState<TemplateId>('emerald');
  const [watermark, setWatermark] = useState('سُكون التلاوة');
  const [showVerseNumber, setShowVerseNumber] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [job, setJob] = useState<RenderJob | null>(null);
  const [youtubeConnected, setYoutubeConnected] = useState(false);

  useEffect(() => {
    Promise.all([api.status(), api.chapters(), api.reciters(), api.youtubeStatus()]).then(([s, c, r, y]) => {
      setStatus(s); setChapters(c.chapters); setReciters(r.reciters); setYoutubeConnected(y.connected);
      if (c.chapters[0]) { setChapterId(c.chapters[0].id); setToVerse(Math.min(c.chapters[0].versesCount, 7)); }
      if (r.reciters[0]) setReciterId(r.reciters[0].id);
    }).catch(e => setMessage(e.message));
  }, []);

  const chapter = useMemo(() => chapters.find(c => c.id === chapterId), [chapters, chapterId]);
  const reciter = useMemo(() => reciters.find(r => r.id === reciterId), [reciters, reciterId]);

  async function loadVerses() {
    setLoading(true); setMessage('');
    try {
      const result = await api.verses(chapterId, reciterId, fromVerse, toVerse);
      setVerses(result.verses); setCurrentIndex(0);
      if (result.demo) setMessage('وضع العرض التجريبي: أضف بيانات Quran Foundation لتفعيل النصوص والصوت الكاملين.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'تعذر تحميل الآيات'); }
    finally { setLoading(false); }
  }

  async function saveAndRender() {
    if (!verses.length) return setMessage('حمّل الآيات أولاً.');
    setLoading(true); setMessage('');
    try {
      const project: VideoProject = {
        title: `${chapter?.nameArabic ?? 'تلاوة'} - ${reciter?.name ?? ''}`,
        chapterId, chapterName: chapter?.nameArabic ?? '', reciterId, reciterName: reciter?.name ?? '',
        fromVerse, toVerse, ratio, template, showVerseNumber, showTranslation: false, watermark, verses
      };
      const saved = await api.saveProject(project);
      const rendered = await api.render(saved.project.id);
      setJob(rendered.job);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'تعذر بدء الرندر'); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    if (!job || ['completed', 'failed'].includes(job.status)) return;
    const timer = setInterval(async () => {
      try { setJob((await api.job(job.id)).job); } catch { /* keep polling */ }
    }, 2000);
    return () => clearInterval(timer);
  }, [job]);

  function playPreview() {
    if (!verses.length) return;
    setCurrentIndex(i => (i + 1) % verses.length);
    const audio = verses[currentIndex]?.audioUrl;
    if (audio) new Audio(audio).play().catch(() => setMessage('المتصفح منع التشغيل التلقائي؛ اضغط مرة أخرى.'));
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">س</div><div><strong>سُكون ستوديو</strong><small>Quran Video Creator</small></div></div>
        <nav><button className="active"><Sparkles size={18}/>إنشاء فيديو</button><button><BookOpen size={18}/>المشاريع</button><button><CirclePlay size={18}/>يوتيوب</button></nav>
        <div className="system-card"><h4>حالة النظام</h4><StatusPill ok={status.quranConfigured} label="مكتبة القرآن"/><StatusPill ok={status.ffmpeg} label="محرك الفيديو"/><StatusPill ok={status.youtubeConfigured} label="إعدادات يوتيوب"/></div>
        <a className="github-link" href="https://github.com" target="_blank" rel="noreferrer"><GitBranch size={17}/>جاهز للرفع إلى GitHub</a>
      </aside>

      <main className="workspace">
        <header className="topbar"><div><h1>صانع فيديوهات التلاوة</h1><p>اختر التلاوة، صمّم المشهد، ثم صدّر الفيديو أو ارفعه إلى يوتيوب.</p></div><div className="top-actions">{youtubeConnected ? <span className="connected"><CheckCircle2 size={16}/>يوتيوب متصل</span> : <a className="btn ghost" href="/api/youtube/connect"><CirclePlay size={17}/>ربط يوتيوب</a>}</div></header>

        {!status.quranConfigured && <div className="notice"><strong>قبل الاستخدام الحقيقي:</strong> أضف <code>QF_CLIENT_ID</code> و<code>QF_CLIENT_SECRET</code> داخل ملف <code>.env</code>. الواجهة تعمل حالياً ببيانات عرض محدودة.</div>}
        {message && <div className="message">{message}</div>}

        <div className="editor-grid">
          <section className="controls-panel card">
            <h3>1. اختيار التلاوة</h3>
            <label>السورة<select value={chapterId} onChange={e => { const id = Number(e.target.value); setChapterId(id); const c = chapters.find(x => x.id === id); setFromVerse(1); setToVerse(Math.min(c?.versesCount ?? 7, 7)); }}>
              {chapters.map(c => <option key={c.id} value={c.id}>{c.id}. {c.nameArabic} — {c.versesCount} آية</option>)}</select></label>
            <label>القارئ<select value={reciterId} onChange={e => setReciterId(Number(e.target.value))}>{reciters.map(r => <option key={r.id} value={r.id}>{r.name}{r.style ? ` — ${r.style}` : ''}</option>)}</select></label>
            <div className="split"><label>من آية<input type="number" min="1" max={chapter?.versesCount} value={fromVerse} onChange={e => setFromVerse(Number(e.target.value))}/></label><label>إلى آية<input type="number" min={fromVerse} max={chapter?.versesCount} value={toVerse} onChange={e => setToVerse(Number(e.target.value))}/></label></div>
            <button className="btn primary full" onClick={loadVerses} disabled={loading}>{loading ? <Loader2 className="spin" size={18}/> : <BookOpen size={18}/>}تحميل التلاوة والآيات</button>

            <h3>2. إعدادات التصميم</h3>
            <label>المقاس<select value={ratio} onChange={e => setRatio(e.target.value as AspectRatio)}><option>9:16</option><option>16:9</option><option>4:5</option><option>1:1</option></select></label>
            <label>القالب<div className="template-grid">{templates.map(t => <button key={t.id} className={`template-swatch swatch-${t.id} ${template === t.id ? 'selected' : ''}`} onClick={() => setTemplate(t.id)}><i/>{t.name}</button>)}</div></label>
            <label>العلامة المائية<input value={watermark} onChange={e => setWatermark(e.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={showVerseNumber} onChange={e => setShowVerseNumber(e.target.checked)}/>إظهار رقم الآية</label>
          </section>

          <section className="preview-panel card">
            <div className="section-heading"><div><h3>المعاينة الحية</h3><p>{verses.length ? `${verses.length} آيات جاهزة` : 'لم تُحمّل التلاوة بعد'}</p></div><button className="icon-button" onClick={playPreview}><Play size={20}/></button></div>
            <VideoPreview ratio={ratio} template={template} verse={verses[currentIndex]} chapterName={chapter?.nameArabic ?? ''} reciterName={reciter?.name ?? ''} watermark={watermark} showVerseNumber={showVerseNumber}/>
            {verses.length > 0 && <div className="timeline"><div className="timeline-fill" style={{ width: `${((currentIndex + 1) / verses.length) * 100}%` }}/>{verses.map((v, i) => <button key={v.verseKey} className={i === currentIndex ? 'active' : ''} onClick={() => setCurrentIndex(i)}>{v.verseNumber}</button>)}</div>}
          </section>

          <section className="export-panel card">
            <h3>3. التصدير والنشر</h3><p>يتم إنشاء ملف MP4 على الخادم باستخدام FFmpeg من دون رفع ملفات صوت من جهازك.</p>
            <button className="btn primary full" onClick={saveAndRender} disabled={loading || !verses.length}><Save size={18}/>حفظ وبدء الرندر</button>
            {job && <div className="job-card"><div className="job-head"><strong>مهمة الرندر</strong><span>{job.status}</span></div><div className="progress"><i style={{ width: `${job.progress}%` }}/></div><small>{job.progress}%</small>{job.error && <p className="error">{job.error}</p>}</div>}
            {job?.status === 'completed' && job.outputUrl && <><a className="btn success full" href={job.outputUrl} download><Download size={18}/>تحميل MP4</a>{youtubeConnected && <button className="btn youtube full" onClick={async () => { try { const r = await api.uploadYouTube(job.id, `${chapter?.nameArabic} بصوت ${reciter?.name}`, 'تلاوة قرآنية من سُكون ستوديو', 'private'); window.open(r.url, '_blank'); } catch(e) { setMessage(e instanceof Error ? e.message : 'تعذر الرفع'); } }}><Upload size={18}/>رفع خاص إلى يوتيوب</button>}</>}
            <div className="export-notes"><span>H.264 MP4</span><span>30 FPS</span><span>{ratio}</span></div>
          </section>
        </div>
      </main>
    </div>
  );
}
