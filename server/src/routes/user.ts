import { Router } from 'express';
import { db } from '../database';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { success, fail, notFound, serverError } from '../utils/response';
import { BADGE_DEFINITIONS, User } from '../types';

const router = Router();

router.get('/notifications', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { unread_only = '0', type, page = 1, page_size = 50 } = req.query;
    const conditions = ['user_id = ?'];
    const params: any[] = [req.user!.userId];

    if (unread_only === '1') {
      conditions.push('read = 0');
    }
    if (type && typeof type === 'string' && type !== 'all') {
      if (type === 'announcement') {
        conditions.push(`(type = 'announcement' OR type = 'reschedule')`);
      } else if (type === 'audit') {
        conditions.push(`(type = 'audit_approved' OR type = 'audit_rejected')`);
      } else {
        conditions.push('type = ?');
        params.push(type);
      }
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const total = (db.prepare(`SELECT COUNT(*) as c FROM notifications ${where}`).get(...params) as any).c;
    const offset = (Number(page) - 1) * Number(page_size);

    const rows = db.prepare(`
      SELECT * FROM notifications ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, Number(page_size), offset);

    const unreadCount = (db.prepare(`SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND read = 0`)
      .get(req.user!.userId) as any).c;

    return success(res, {
      list: rows,
      unread_count: unreadCount,
    }, undefined, {
      page: Number(page),
      page_size: Number(page_size),
      total,
      total_pages: Math.ceil(total / Number(page_size)),
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/notifications/mark-read', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { ids, all = false } = req.body;
    if (all) {
      db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user!.userId);
    } else if (Array.isArray(ids) && ids.length) {
      const placeholders = ids.map(() => '?').join(',');
      db.prepare(`UPDATE notifications SET read = 1 WHERE user_id = ? AND id IN (${placeholders})`)
        .run(req.user!.userId, ...ids);
    }
    return success(res, null, '已标记为已读');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/users/:id/profile', (req, res) => {
  try {
    const user = db.prepare('SELECT id, username, email, role, avatar, bio, total_participations, badges, created_at FROM users WHERE id = ?')
      .get(req.params.id) as (User & { badges: string }) | undefined;
    if (!user) return notFound(res, '用户不存在');

    const badges = JSON.parse(user.badges || '[]');
    const badgeDetails = badges
      .map((id: string) => BADGE_DEFINITIONS.find(b => b.id === id))
      .filter(Boolean);

    const activityStats = db.prepare(`
      SELECT
        SUM(CASE WHEN r.status = 'approved' THEN 1 ELSE 0 END) as joined,
        SUM(CASE WHEN r.check_in_status = 'checked_in' OR r.check_in_status = 'late' THEN 1 ELSE 0 END) as attended,
        AVG(r.rating) as avg_rating_given,
        COUNT(DISTINCT e.type) as type_diversity
      FROM registrations r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE r.user_id = ? AND r.status = 'approved'
    `).get(req.params.id) as any;

    const organizedEvents = db.prepare(`
      SELECT COUNT(*) as count FROM events WHERE organizer_id = ? AND status != 'draft'
    `).get(req.params.id) as { count: number };

    return success(res, {
      profile: { ...user, badges },
      badge_details: badgeDetails,
      stats: {
        joined: activityStats.joined || 0,
        attended: activityStats.attended || 0,
        avg_rating_given: activityStats.avg_rating_given || 0,
        type_diversity: activityStats.type_diversity || 0,
        organized: organizedEvents.count,
      },
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/badge-definitions', (_req, res) => {
  success(res, BADGE_DEFINITIONS);
});

export default router;
