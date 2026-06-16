import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { initDatabase, db } from './database';
import authRoutes from './routes/auth';
import eventRoutes from './routes/events';
import registrationRoutes from './routes/registrations';
import checkinRoutes from './routes/checkin';
import feedbackRoutes from './routes/feedback';
import adminRoutes from './routes/admin';
import userRoutes from './routes/user';
import { startScheduler } from './scheduler';
import { success, fail } from './utils/response';

const app = express();
const PORT = Number(process.env.PORT || 3001);

initDatabase();

const adminExists = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
if (!adminExists) {
  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role, avatar, bio, total_participations, badges, created_at, updated_at)
    VALUES (?, 'admin', 'admin@example.com', ?, 'admin', NULL, '系统管理员', 0, '[]', ?, ?)
  `).run(uuidv4(), passwordHash, now, now);
  console.log('[Init] Default admin created: admin / admin123');
}

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  success(res, { status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api', registrationRoutes);
app.use('/api', checkinRoutes);
app.use('/api', feedbackRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', userRoutes);

app.use((req, res) => {
  fail(res, `路由不存在: ${req.method} ${req.path}`, 404, 404);
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Unhandled Error]', err);
  fail(res, err.message || '服务器内部错误', 500, 500);
});

app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
  startScheduler();
});
