import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { db } from '../database';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { success, fail, notFound, serverError } from '../utils/response';
import { BADGE_DEFINITIONS, SystemConfig, User, UserRole } from '../types';

const router = Router();

router.get('/config', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const config = db.prepare('SELECT * FROM system_config WHERE id = 1').get() as SystemConfig;
    return success(res, {
      max_daily_registrations: config.max_daily_registrations,
      max_event_capacity: config.max_event_capacity,
      late_threshold_minutes: config.late_threshold_minutes,
      enabled_badges: JSON.parse(config.enabled_badges || '[]'),
      all_badges: BADGE_DEFINITIONS,
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.put('/config', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { max_daily_registrations, max_event_capacity, late_threshold_minutes, enabled_badges } = req.body;
    const now = new Date().toISOString();

    const fields: string[] = [];
    const values: any[] = [];

    if (max_daily_registrations !== undefined) {
      if (max_daily_registrations < 1 || max_daily_registrations > 20) return fail(res, '单日报名上限应在1-20之间');
      fields.push('max_daily_registrations = ?');
      values.push(max_daily_registrations);
    }
    if (max_event_capacity !== undefined) {
      if (max_event_capacity < 2 || max_event_capacity > 1000) return fail(res, '单场人数上限应在2-1000之间');
      fields.push('max_event_capacity = ?');
      values.push(max_event_capacity);
    }
    if (late_threshold_minutes !== undefined) {
      if (late_threshold_minutes < 0 || late_threshold_minutes > 180) return fail(res, '迟到阈值应在0-180分钟');
      fields.push('late_threshold_minutes = ?');
      values.push(late_threshold_minutes);
    }
    if (enabled_badges !== undefined) {
      const valid: string[] = BADGE_DEFINITIONS.map(b => b.id);
      if (!Array.isArray(enabled_badges) || !enabled_badges.every((id: string) => valid.includes(id))) {
        return fail(res, '无效的徽章配置');
      }
      fields.push('enabled_badges = ?');
      values.push(JSON.stringify(enabled_badges));
    }

    if (fields.length === 0) return fail(res, '没有要更新的配置');

    fields.push('updated_at = ?');
    values.push(now, 1);

    db.prepare(`UPDATE system_config SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return success(res, null, '全局规则已更新');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/users', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { page = 1, page_size = 20, keyword = '', role = 'all' } = req.query;
    const conditions: string[] = [];
    const params: any[] = [];

    if (keyword) {
      conditions.push('(username LIKE ? OR email LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (role !== 'all') {
      conditions.push('role = ?');
      params.push(role);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = (db.prepare(`SELECT COUNT(*) as count FROM users ${where}`).get(...params) as { count: number }).count;
    const offset = (Number(page) - 1) * Number(page_size);

    const users = db.prepare(`
      SELECT id, username, email, role, avatar, bio, total_participations, badges, created_at
      FROM users ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, Number(page_size), offset).map((u: any) => ({ ...u, badges: JSON.parse(u.badges || '[]') }));

    return success(res, users, undefined, {
      page: Number(page),
      page_size: Number(page_size),
      total,
      total_pages: Math.ceil(total / Number(page_size)),
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.patch('/users/:id/role', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { role } = req.body as { role: UserRole };
    if (!['user', 'organizer', 'admin'].includes(role)) return fail(res, '无效的角色');
    if (req.params.id === req.user!.userId) return fail(res, '不能修改自己的角色');

    db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
      .run(role, new Date().toISOString(), req.params.id);
    return success(res, null, '用户角色已更新');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/events', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { page = 1, page_size = 20, keyword = '', status = 'all', city = '' } = req.query;
    const conditions: string[] = [];
    const params: any[] = [];

    if (keyword) {
      conditions.push('(title LIKE ? OR description LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (status !== 'all') {
      conditions.push('status = ?');
      params.push(status);
    }
    if (city) {
      conditions.push('city = ?');
      params.push(city);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = (db.prepare(`SELECT COUNT(*) as count FROM events ${where}`).get(...params) as { count: number }).count;
    const offset = (Number(page) - 1) * Number(page_size);

    const events = db.prepare(`
      SELECT e.*, u.username as organizer_name
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      ${where}
      ORDER BY e.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, Number(page_size), offset);

    return success(res, events, undefined, {
      page: Number(page),
      page_size: Number(page_size),
      total,
      total_pages: Math.ceil(total / Number(page_size)),
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/events/:id/take-down', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { reason = '' } = req.body;
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as (Event & { title: string; id: string }) | undefined;
    if (!event) return notFound(res, '活动不存在');
    const ev = event;

    db.prepare("UPDATE events SET status = 'taken_down', updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), req.params.id);

    const approvedUsers = db.prepare(`
      SELECT user_id FROM registrations WHERE event_id = ? AND status = 'approved'
    `).all(req.params.id) as { user_id: string }[];

    const now = new Date().toISOString();
    const stmt = db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
      VALUES (?, ?, 'system', ?, ?, ?, 0, ?)`);

    const trans = db.transaction((users: { user_id: string }[]) => {
      for (const u of users) {
        stmt.run(uuidv4(), u.user_id, '活动已下架',
          `您报名的活动《${ev.title}》已被管理员下架${reason ? '，原因：' + reason : ''}。`,
          ev.id, now);
      }
    });
    trans(approvedUsers);

    return success(res, null, '活动已下架');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/events/:id/export', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT organizer_id, title FROM events WHERE id = ?').get(req.params.id) as any;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限导出', 403, 403);
    }

    const registrations = db.prepare(`
      SELECT u.username, u.email, r.status, r.check_in_status, r.check_in_time,
             r.rating, r.feedback, r.registered_at, r.processed_at
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      WHERE r.event_id = ?
      ORDER BY r.registered_at ASC
    `).all(req.params.id);

    return success(res, {
      event_title: event.title,
      registrations,
      export_time: new Date().toISOString(),
      total: registrations.length,
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/platform-stats', authMiddleware, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const stats = {
      total_users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c,
      total_events: (db.prepare('SELECT COUNT(*) as c FROM events').get() as any).c,
      total_registrations: (db.prepare('SELECT COUNT(*) as c FROM registrations').get() as any).c,
      events_by_type: db.prepare(`SELECT type, COUNT(*) as count FROM events GROUP BY type`).all(),
      events_by_city: db.prepare(`SELECT city, COUNT(*) as count FROM events GROUP BY city ORDER BY count DESC LIMIT 10`).all(),
      events_by_status: db.prepare(`SELECT status, COUNT(*) as count FROM events GROUP BY status`).all(),
      users_by_role: db.prepare(`SELECT role, COUNT(*) as count FROM users GROUP BY role`).all(),
    };
    return success(res, stats);
  } catch (e) {
    return serverError(res, e);
  }
});

export default router;
