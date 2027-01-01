import express from 'express';
import { fileURLToPath } from 'node:url';
import { respond } from './src/respond.js';

const PORT = Number(process.env.PORT) || 3000;
// 버셀에서는 버셀이 서버를 켜고, public 폴더와 보안 헤더는 vercel.json이 맡는다.
const onVercel = Boolean(process.env.VERCEL);

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('Content-Security-Policy', "default-src 'self'");
  next();
});
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));
app.use(express.json({ limit: '10kb' }));

app.post('/api/chat', async (req, res) => {
  // 접속 주소 헤더는 버셀이 직접 넣은 것만 믿는다.
  const { status, json } = await respond(req.body, (onVercel && req.get('x-real-ip')) || req.socket.remoteAddress);
  res.status(status).json(json);
});

app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json({ error: '요청을 읽을 수 없어요.' });
});

if (!process.env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY가 없습니다. 예시 질문만 답할 수 있습니다.');
}
// 내 컴퓨터에서는 이 컴퓨터에서만 접속할 수 있게 연다.
if (!onVercel) {
  app.listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT} 에서 열렸습니다.`));
}

export default app;
