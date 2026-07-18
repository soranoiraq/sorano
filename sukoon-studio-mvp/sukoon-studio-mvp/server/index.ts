import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { z } from 'zod';
import { config } from './config.js';
import { quranService } from './services/quran.js';
import { youtubeService } from './services/youtube.js';
import { processRender } from './services/render.js';
import { findRecord, insertRecord } from './store/jsonStore.js';
import type { RenderJob, VideoProject } from '../src/types/index.js';

await fs.mkdir(config.dataDir,{recursive:true}); await fs.mkdir(config.renderDir,{recursive:true});
const app = express();
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '1mb' }));
app.use('/renders', express.static(config.renderDir, { fallthrough: false }));

app.get('/api/health', (_req,res) => res.json({ ok:true, time:new Date().toISOString() }));
app.get('/api/status', (_req,res) => res.json({ quranConfigured:quranService.configured(), youtubeConfigured:youtubeService.configured(), ffmpeg:spawnSync(config.ffmpegPath,['-version']).status===0 }));
app.get('/api/quran/chapters', async (_req,res,next) => { try { res.json(await quranService.chapters()); } catch(e){next(e);} });
app.get('/api/quran/reciters', async (_req,res,next) => { try { res.json(await quranService.reciters()); } catch(e){next(e);} });
app.get('/api/quran/verses', async (req,res,next) => { try { const q=z.object({chapterId:z.coerce.number().int().min(1).max(114),reciterId:z.coerce.number().int().positive(),from:z.coerce.number().int().positive(),to:z.coerce.number().int().positive()}).parse(req.query); if(q.to<q.from||q.to-q.from>49) throw new Error('اختر نطاقاً من 50 آية أو أقل في النسخة الحالية.'); res.json(await quranService.verses(q.chapterId,q.reciterId,q.from,q.to)); } catch(e){next(e);} });

const verseSchema=z.object({id:z.number(),verseKey:z.string(),verseNumber:z.number(),textUthmani:z.string(),audioUrl:z.string().url().optional()});
const projectSchema=z.object({title:z.string().min(1).max(150),chapterId:z.number(),chapterName:z.string(),reciterId:z.number(),reciterName:z.string(),fromVerse:z.number(),toVerse:z.number(),ratio:z.enum(['9:16','16:9','4:5','1:1']),template:z.enum(['emerald','midnight','sand','ivory']),showVerseNumber:z.boolean(),showTranslation:z.boolean(),translationText:z.string().optional(),watermark:z.string().max(80).optional(),verses:z.array(verseSchema).min(1).max(50)});
app.post('/api/projects', async (req,res,next) => { try { const saved=await insertRecord('projects',projectSchema.parse(req.body)); res.status(201).json({project:saved}); } catch(e){next(e);} });
app.post('/api/renders', async (req,res,next) => { try { const {projectId}=z.object({projectId:z.string().uuid()}).parse(req.body); const project=await findRecord<VideoProject & {id:string}>('projects',projectId); if(!project) return res.status(404).json({message:'المشروع غير موجود.'}); const now=new Date().toISOString(); const job=await insertRecord<Omit<RenderJob,'id'>>('renders',{projectId,status:'queued',progress:0,createdAt:now,updatedAt:now}); void processRender(job.id); res.status(202).json({job}); } catch(e){next(e);} });
app.get('/api/renders/:id', async (req,res,next) => { try { const job=await findRecord<RenderJob>('renders',req.params.id); if(!job)return res.status(404).json({message:'مهمة الرندر غير موجودة.'}); res.json({job}); } catch(e){next(e);} });

app.get('/api/youtube/connect', async (_req,res,next) => { try { res.redirect(await youtubeService.connectUrl()); } catch(e){next(e);} });
app.get('/api/youtube/callback', async (req,res,next) => { try { const q=z.object({code:z.string(),state:z.string()}).parse(req.query); await youtubeService.callback(q.code,q.state); res.redirect('/?youtube=connected'); } catch(e){next(e);} });
app.get('/api/youtube/status', async (_req,res) => { try { res.json(await youtubeService.status()); } catch { res.json({connected:false}); } });
app.post('/api/youtube/upload', async (req,res,next) => { try { const b=z.object({renderId:z.string().uuid(),title:z.string().min(1).max(100),description:z.string().max(5000),privacyStatus:z.enum(['private','unlisted','public'])}).parse(req.body); res.json(await youtubeService.upload(b.renderId,b.title,b.description,b.privacyStatus)); } catch(e){next(e);} });

if (process.env.NODE_ENV === 'production') { const dist=path.resolve('dist'); app.use(express.static(dist)); app.use((_req,res)=>res.sendFile(path.join(dist,'index.html'))); }
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{ void _next; const message=err instanceof z.ZodError ? err.issues.map(i=>i.message).join('، ') : err instanceof Error ? err.message : 'خطأ غير متوقع'; console.error(err); res.status(err instanceof z.ZodError ? 400 : 500).json({message}); });
app.listen(config.port,()=>console.log(`Sukoon Studio running on ${config.appBaseUrl} (port ${config.port})`));
