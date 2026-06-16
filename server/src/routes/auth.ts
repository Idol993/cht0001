import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../database';
import { authMiddleware, generateToken, AuthRequest } from '../middleware/auth';
import { success, fail, serverError } from '../utils/response';
import { User, UserRole } from '../types';

const router = Router();

const registerSchema = z.object({
  username: z.string().min(2, '用户名至少2个字符').max(20, '用户名最多20个字符'),
  email: z.string().email('请输入有效的邮箱地址'),
  password: z.string().min(6, '密码至少6个字符'),
});

const loginSchema = z.object({
  login: z.string(),
  password: z.string(),
});

router.post('/register', (req, res) => {
  try {
    const validated = registerSchema.safeParse(req.body);
    if (!validated.success) {
      return fail(res, validated.error.issues[0].message);
    }

    const { username, email, password } = validated.data;

    const existingUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existingUser) {
      return fail(res, '用户名或邮箱已被注册');
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, role, avatar, bio, total_participations, badges, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'user', NULL, NULL, 0, '[]', ?, ?)
    `).run(id, username, email, passwordHash, now, now);

    const token = generateToken({ userId: id, username, role: 'user' });
    return success(res, { token, user: { id, username, email, role: 'user', avatar: null, total_participations: 0, badges: [] } }, '注册成功');
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/login', (req, res) => {
  try {
    const validated = loginSchema.safeParse(req.body);
    if (!validated.success) {
      return fail(res, '请输入用户名/邮箱和密码');
    }

    const { login, password } = validated.data;
    const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(login, login) as User | undefined;

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return fail(res, '账号或密码错误');
    }

    const token = generateToken({ userId: user.id, username: user.username, role: user.role });
    const badges = JSON.parse(user.badges || '[]');

    return success(res, {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        total_participations: user.total_participations,
        badges,
      },
    }, '登录成功');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/me', authMiddleware, (req: AuthRequest, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.userId) as User | undefined;
    if (!user) return fail(res, '用户不存在', 404, 404);

    const badges = JSON.parse(user.badges || '[]');
    return success(res, {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      bio: user.bio,
      total_participations: user.total_participations,
      badges,
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.put('/profile', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { avatar, bio } = req.body;
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET avatar = COALESCE(?, avatar), bio = COALESCE(?, bio), updated_at = ? WHERE id = ?')
      .run(avatar ?? null, bio ?? null, now, req.user!.userId);
    return success(res, null, '个人资料已更新');
  } catch (e) {
    return serverError(res, e);
  }
});

export default router;
