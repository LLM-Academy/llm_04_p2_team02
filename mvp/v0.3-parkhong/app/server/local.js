// 내 컴퓨터에서 서버를 켠다. 이 컴퓨터에서만 접속할 수 있다.
import { createServer } from 'node:http';
import { handle } from './src/handle.js';

const PORT = Number(process.env.PORT) || 3000;

createServer(async (req, res) => {
  if (req.url !== '/api/review') return res.writeHead(404).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
  const reply = await handle(new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers: req.headers, body }));
  res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(Buffer.from(await reply.arrayBuffer()));
}).listen(PORT, '127.0.0.1', () => {
  console.log(`http://localhost:${PORT}/api/review 에서 열렸습니다.`);
  if (!process.env.GEMINI_API_KEY) console.log('.env에 GEMINI_API_KEY가 없어서 AI 점검은 되지 않습니다.');
});
