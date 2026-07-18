import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { google } from 'googleapis';
import { config } from '../config.js';
import { readCollection, writeCollection, findRecord } from '../store/jsonStore.js';
import type { RenderJob } from '../../src/types/index.js';

type TokenRow = { id: string; tokens: Record<string, unknown>; createdAt: string };
const stateStore = new Map<string, number>();
function configured() { return Boolean(config.googleClientId && config.googleClientSecret && config.googleRedirectUri); }
function oauth() { return new google.auth.OAuth2(config.googleClientId, config.googleClientSecret, config.googleRedirectUri); }

export const youtubeService = {
  configured,
  async connectUrl() {
    if (!configured()) throw new Error('إعدادات Google OAuth غير مكتملة.');
    const state = crypto.randomBytes(24).toString('hex'); stateStore.set(state, Date.now() + 10 * 60_000);
    return oauth().generateAuthUrl({ access_type: 'offline', prompt: 'consent', state, scope: ['https://www.googleapis.com/auth/youtube.upload','https://www.googleapis.com/auth/youtube.readonly'] });
  },
  async callback(code: string, state: string) {
    const expires = stateStore.get(state); stateStore.delete(state);
    if (!expires || expires < Date.now()) throw new Error('OAuth state غير صالح أو منتهي.');
    const client = oauth(); const { tokens } = await client.getToken(code);
    await writeCollection<TokenRow>('youtube-tokens', [{ id: 'default', tokens: tokens as Record<string, unknown>, createdAt: new Date().toISOString() }]);
  },
  async client() {
    const row = (await readCollection<TokenRow>('youtube-tokens'))[0];
    if (!row) return null;
    const client = oauth(); client.setCredentials(row.tokens); client.on('tokens', async t => { await writeCollection<TokenRow>('youtube-tokens', [{ ...row, tokens: { ...row.tokens, ...t } }]); });
    return client;
  },
  async status() {
    const auth = await this.client(); if (!auth) return { connected: false };
    const youtube = google.youtube({ version: 'v3', auth });
    const result = await youtube.channels.list({ part: ['snippet'], mine: true });
    const channel = result.data.items?.[0];
    return channel ? { connected: true, channel: { title: channel.snippet?.title ?? 'YouTube', thumbnail: channel.snippet?.thumbnails?.default?.url ?? undefined } } : { connected: false };
  },
  async upload(renderId: string, title: string, description: string, privacyStatus: 'private'|'unlisted'|'public') {
    const auth = await this.client(); if (!auth) throw new Error('اربط قناة يوتيوب أولاً.');
    const job = await findRecord<RenderJob>('renders', renderId);
    if (!job || job.status !== 'completed') throw new Error('الفيديو غير جاهز للرفع.');
    const file = path.join(config.renderDir, `${renderId}.mp4`);
    const youtube = google.youtube({ version: 'v3', auth });
    const response = await youtube.videos.insert({ part: ['snippet','status'], requestBody: { snippet: { title: title.slice(0,100), description, categoryId: '22' }, status: { privacyStatus, selfDeclaredMadeForKids: false } }, media: { body: fs.createReadStream(file) } });
    const videoId = response.data.id; if (!videoId) throw new Error('لم يُرجع يوتيوب معرف الفيديو.');
    return { videoId, url: `https://youtu.be/${videoId}` };
  }
};
