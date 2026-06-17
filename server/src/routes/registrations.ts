import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';
import { db } from '../database';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { success, fail, notFound, serverError } from '../utils/response';
import { getUserDailyRegistrationCount, getEventApprovedCount } from '../utils/helpers';
import { Event, Registration, RegistrationStatus, EventStatus } from '../types';

const router = Router();

router.post('/events/:id/register', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');

    if (!['open', 'started'].includes(event.status as string)) {
      return fail(res, '活动当前不接受报名');
    }
    if (event.organizer_id === req.user!.userId) {
      return fail(res, '活动组织者不能报名自己的活动');
    }
    if (event.status === 'ended' || event.status === 'taken_down') {
      return fail(res, '活动已结束或已下架，无法报名');
    }

    const existing = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?')
      .get(event.id, req.user!.userId) as Registration | undefined;
    if (existing) {
      if (existing.status === 'cancelled') {
        return fail(res, '您已取消过报名，请联系组织者');
      }
      return fail(res, '您已经报名过此活动');
    }

    const config = db.prepare('SELECT max_daily_registrations FROM system_config WHERE id = 1').get() as { max_daily_registrations: number };
    const todayCount = getUserDailyRegistrationCount(req.user!.userId, new Date().toISOString());
    if (todayCount >= config.max_daily_registrations) {
      return fail(res, `您今天已经报名了${config.max_daily_registrations}场活动，已达上限`);
    }

    const approvedCount = getEventApprovedCount(event.id);
    if (event.registration_mode === 'free') {
      if (approvedCount >= event.capacity) {
        return fail(res, '活动名额已满');
      }
    }

    const now = new Date().toISOString();
    const id = uuidv4();

    const initialStatus: RegistrationStatus = event.registration_mode === 'free' ? 'approved' : 'pending';
    db.prepare(`
      INSERT INTO registrations (id, event_id, user_id, status, check_in_status, check_in_time, rating, feedback, feedback_submitted_at, registered_at, processed_at, processed_by)
      VALUES (?, ?, ?, ?, 'not_started', NULL, NULL, NULL, NULL, ?, ?, ?)
    `).run(id, event.id, req.user!.userId, initialStatus, now,
      event.registration_mode === 'free' ? now : null,
      event.registration_mode === 'free' ? req.user!.userId : null
    );

    if (event.registration_mode === 'free' && approvedCount + 1 >= event.capacity) {
      db.prepare("UPDATE events SET status = 'closed', updated_at = ? WHERE id = ?")
        .run(new Date().toISOString(), event.id);
    }

    const notifId = uuidv4();
    if (event.registration_mode === 'audit') {
      db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
        VALUES (?, ?, 'system', '有新的报名待审核', '用户 ${req.user!.username} 报名了您的活动《${event.title}》，请及时审核', ?, 0, ?)`)
        .run(notifId, event.organizer_id, event.id, now);
    } else {
      db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
        VALUES (?, ?, 'system', '报名成功', '您已成功报名活动《${event.title}》，请准时参加！', ?, 0, ?)`)
        .run(notifId, req.user!.userId, event.id, now);
    }

    return success(res, { id, status: initialStatus },
      event.registration_mode === 'audit' ? '报名已提交，等待组织者审核' : '报名成功！');
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/registrations/:id/cancel', authMiddleware, (req: AuthRequest, res) => {
  try {
    const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(req.params.id) as Registration | undefined;
    if (!reg) return notFound(res, '报名记录不存在');
    if (reg.user_id !== req.user!.userId) {
      return fail(res, '您没有权限操作此报名', 403, 403);
    }
    if (reg.status !== 'approved' && reg.status !== 'pending') {
      return fail(res, '当前状态无法取消报名');
    }

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(reg.event_id) as Event;
    if (dayjs(event.start_time).isBefore(dayjs())) {
      return fail(res, '活动已开始，无法取消报名');
    }

    const wasApproved = reg.status === 'approved';
    db.prepare(`UPDATE registrations SET status = 'cancelled', processed_at = ?, processed_by = ? WHERE id = ?`)
      .run(new Date().toISOString(), req.user!.userId, req.params.id);

    if (wasApproved && event.status === 'closed') {
      const currentApproved = getEventApprovedCount(event.id);
      if (currentApproved < event.capacity) {
        db.prepare("UPDATE events SET status = 'open', updated_at = ? WHERE id = ?")
          .run(new Date().toISOString(), event.id);
      }
    }

    return success(res, null, '已取消报名');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/events/:id/registrations', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT organizer_id FROM events WHERE id = ?').get(req.params.id) as { organizer_id: string } | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限查看报名列表', 403, 403);
    }

    const { status = 'all' } = req.query;
    let where = 'r.event_id = ?';
    const params: any[] = [req.params.id];
    if (status !== 'all') {
      where += ' AND r.status = ?';
      params.push(status);
    }

    const rows = db.prepare(`
      SELECT r.*, u.username, u.email, u.avatar
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      WHERE ${where}
      ORDER BY r.registered_at ASC
    `).all(...params);

    return success(res, rows);
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/registrations/:id/approve', authMiddleware, (req: AuthRequest, res) => {
  try {
    const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(req.params.id) as Registration | undefined;
    if (!reg) return notFound(res, '报名记录不存在');

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(reg.event_id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限审核此报名', 403, 403);
    }
    if (reg.status !== 'pending') return fail(res, '当前状态无法审核');

    const approvedCount = getEventApprovedCount(event.id);
    if (approvedCount >= event.capacity) {
      return fail(res, '活动名额已满，无法通过审核');
    }

    const now = new Date().toISOString();
    db.prepare(`UPDATE registrations SET status = 'approved', processed_at = ?, processed_by = ? WHERE id = ?`)
      .run(now, req.user!.userId, req.params.id);

    if (approvedCount + 1 >= event.capacity) {
      db.prepare("UPDATE events SET status = 'closed', updated_at = ? WHERE id = ?")
        .run(now, event.id);
    }

    const notifId = uuidv4();
    db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
      VALUES (?, ?, 'audit_approved', '报名审核通过', '恭喜！您报名的活动《${event.title}》已通过审核，请准时参加！', ?, 0, ?)`)
      .run(notifId, reg.user_id, event.id, now);

    return success(res, null, '已通过审核');
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/registrations/:id/reject', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { reason = '' } = req.body;
    const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(req.params.id) as Registration | undefined;
    if (!reg) return notFound(res, '报名记录不存在');

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(reg.event_id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限审核此报名', 403, 403);
    }
    if (reg.status !== 'pending') return fail(res, '当前状态无法审核');

    const now = new Date().toISOString();
    db.prepare(`UPDATE registrations SET status = 'rejected', processed_at = ?, processed_by = ?, reject_reason = ? WHERE id = ?`)
      .run(now, req.user!.userId, reason || null, req.params.id);

    const notifId = uuidv4();
    db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
      VALUES (?, ?, 'audit_rejected', '报名未通过', '很遗憾，您报名的活动《${event.title}》未通过审核${reason ? '，原因：' + reason : ''}。', ?, 0, ?)`)
      .run(notifId, reg.user_id, event.id, now);

    return success(res, null, '已拒绝报名');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/my-registrations', authMiddleware, (req: AuthRequest, res) => {
  try {
    const rows = db.prepare(`
      SELECT r.*, e.title as event_title, e.start_time, e.end_time, e.location, e.city, e.type,
        e.status as event_status, u.username as organizer_name
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      JOIN users u ON e.organizer_id = u.id
      WHERE r.user_id = ?
      ORDER BY r.registered_at DESC
    `).all(req.user!.userId);

    return success(res, rows);
  } catch (e) {
    return serverError(res, e);
  }
});

export default router;
