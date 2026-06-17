import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import QRCode from 'qrcode';
import dayjs from 'dayjs';
import { db } from '../database';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { success, fail, notFound, serverError } from '../utils/response';
import { Event, Registration } from '../types';

const router = Router();

router.get('/events/:id/qrcode', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限查看此签到码', 403, 403);
    }

    const frontendBase = process.env.FRONTEND_URL || 'http://localhost:5173';
    const checkInUrl = `${frontendBase}/checkin/${event.id}?secret=${event.qr_code_secret}`;
    const qrDataUrl = await QRCode.toDataURL(checkInUrl, { width: 300, margin: 2 });

    return success(res, {
      qr_code: qrDataUrl,
      raw_url: checkInUrl,
      secret: event.qr_code_secret,
      event_id: event.id,
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/checkin/:eventId', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { secret } = req.body;
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.eventId) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (secret !== event.qr_code_secret) return fail(res, '签到码无效，请检查是否扫描了正确的二维码');

    const reg = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?')
      .get(event.id, req.user!.userId) as Registration | undefined;
    if (!reg) return fail(res, '您未报名此活动，无法签到');
    if (reg.status !== 'approved') {
      if (reg.status === 'pending') return fail(res, '您的报名还在审核中，通过后才能签到');
      if (reg.status === 'rejected') return fail(res, '您的报名已被拒绝，无法签到');
      return fail(res, '您的报名状态不允许签到');
    }

    if (reg.check_in_status === 'absent') return fail(res, '您已被标记为缺席，无法签到');
    if (reg.check_in_status === 'checked_in' || reg.check_in_status === 'late') {
      return success(res, { status: reg.check_in_status, check_in_time: reg.check_in_time }, '您已完成签到');
    }

    const now = dayjs();
    const startTime = dayjs(event.start_time);
    const lateThreshold = event.late_threshold || 30;

    if (now.isBefore(startTime.subtract(1, 'hour'))) {
      return fail(res, `签到尚未开放，活动将于 ${startTime.format('YYYY-MM-DD HH:mm')} 开始，开始前1小时开放签到`);
    }

    const isLate = now.isAfter(startTime.add(lateThreshold, 'minute'));
    const status = isLate ? 'late' : 'checked_in';
    const nowStr = now.toISOString();

    db.prepare(`UPDATE registrations SET check_in_status = ?, check_in_time = ? WHERE id = ?`)
      .run(status, nowStr, reg.id);

    return success(res, {
      status,
      check_in_time: nowStr,
      message: isLate ? `您已迟到${now.diff(startTime, 'minute')}分钟` : '签到成功',
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/organizer-checkin', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { event_id, user_id, secret } = req.body;
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(event_id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限核销', 403, 403);
    }
    if (secret !== event.qr_code_secret) return fail(res, '签到码无效');

    const reg = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?')
      .get(event_id, user_id) as Registration | undefined;
    if (!reg) return fail(res, '该用户未报名此活动');
    if (reg.status !== 'approved') return fail(res, '该用户报名未通过审核');

    if (reg.check_in_status === 'absent') return fail(res, '该用户已被标记为缺席');
    if (reg.check_in_status === 'checked_in' || reg.check_in_status === 'late') {
      return success(res, { status: reg.check_in_status, check_in_time: reg.check_in_time }, '该用户已签到');
    }

    const now = dayjs();
    const startTime = dayjs(event.start_time);
    const lateThreshold = event.late_threshold || 30;

    const isLate = now.isAfter(startTime.add(lateThreshold, 'minute'));
    const status = isLate ? 'late' : 'checked_in';
    const nowStr = now.toISOString();

    db.prepare(`UPDATE registrations SET check_in_status = ?, check_in_time = ? WHERE id = ?`)
      .run(status, nowStr, reg.id);

    return success(res, {
      status,
      check_in_time: nowStr,
      message: isLate ? '迟到签到成功' : '核销成功',
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/events/:id/mark-absentees', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限操作', 403, 403);
    }

    const threshold = event.late_threshold || 30;
    const now = dayjs();
    const startTime = dayjs(event.start_time);

    if (!now.isAfter(startTime.add(threshold, 'minute'))) {
      return fail(res, `宽限期尚未结束（活动开始后${threshold}分钟），无法标记缺席`);
    }

    const result = db.prepare(`
      UPDATE registrations
      SET check_in_status = 'absent'
      WHERE event_id = ? AND status = 'approved' AND check_in_status = 'not_started'
    `).run(req.params.id);

    return success(res, { marked_count: result.changes }, `已标记${result.changes}人为缺席`);
  } catch (e) {
    return serverError(res, e);
  }
});

export default router;
