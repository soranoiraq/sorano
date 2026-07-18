import 'dotenv/config';
import path from 'node:path';

export const config = {
  port: Number(process.env.PORT ?? 8080),
  appBaseUrl: process.env.APP_BASE_URL ?? 'http://localhost:8080',
  dataDir: path.resolve(process.env.DATA_DIR ?? './data'),
  renderDir: path.resolve(process.env.RENDER_DIR ?? './renders'),
  ffmpegPath: process.env.FFMPEG_PATH ?? 'ffmpeg',
  ffprobePath: process.env.FFPROBE_PATH ?? 'ffprobe',
  qfClientId: process.env.QF_CLIENT_ID ?? '',
  qfClientSecret: process.env.QF_CLIENT_SECRET ?? '',
  qfEnv: process.env.QF_ENV === 'production' ? 'production' : 'prelive',
  googleClientId: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',
  googleClientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',
  googleRedirectUri: process.env.GOOGLE_OAUTH_REDIRECT_URI ?? 'http://localhost:8080/api/youtube/callback',
  youtubeDefaultPrivacy: process.env.YOUTUBE_DEFAULT_PRIVACY ?? 'private',
  allowedMediaHosts: new Set((process.env.ALLOWED_MEDIA_HOSTS ?? 'audio.qurancdn.com,download.quranicaudio.com').split(',').map(x => x.trim()).filter(Boolean))
};
