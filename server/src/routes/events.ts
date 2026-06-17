import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';
import { db } from '../database';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { success, fail, notFound, serverError } from '../utils/response';
import { Event, RegistrationMode, EventStatus, EVENT_TYPES } from '../types';

const router = Router();

const eventSchema = z.object({
  title: z.string().min(3, '标题至少3个字符').max(100, '标题最多100个字符'),
  description: z.string().min(10, '描述至少10个字符'),
  type: z.enum(EVENT_TYPES.map(t => t.value) as any),
  start_time: z.string(),
  end_time: z.string(),
  location: z.string().min(2, '请填写详细地址'),
  city: z.string().min(2, '请选择城市'),
  capacity: z.number().int().positive('人数上限必须大于0'),
  registration_mode: z.enum(['free', 'audit']),
  cover_image: z.string().optional(),
  late_threshold: z.number().int().min(0).optional(),
});

function formatEventRow(row: Event & { organizer_name: string; organizer_avatar: string | null; approved_count: number }) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    start_time: row.start_time,
    end_time: row.end_time,
    location: row.location,
    city: row.city,
    capacity: row.capacity,
    registration_mode: row.registration_mode,
    status: row.status,
    cover_image: row.cover_image,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_id,
      username: row.organizer_name,
      avatar: row.organizer_avatar,
    },
    approved_count: row.approved_count,
    late_threshold: row.late_threshold,
    reminder_sent: row.reminder_sent === 1,
    qr_code_secret: row.qr_code_secret,
    created_at: row.created_at,
  };
}

router.get('/', (req, res) => {
  try {
    const {
      keyword = '',
      type = '',
      city = '',
      start_date = '',
      end_date = '',
      status = 'open',
      page = 1,
      page_size = 12,
    } = req.query;

    const conditions: string[] = [];
    const params: any[] = [];

    if (status === 'open') {
      conditions.push("e.status IN ('open', 'started')");
    } else if (status !== 'all') {
      conditions.push('e.status = ?');
      params.push(status);
    } else {
      conditions.push("e.status != 'draft'");
    }

    if (keyword) {
      conditions.push('(e.title LIKE ? OR e.description LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (type) {
      conditions.push('e.type = ?');
      params.push(type);
    }
    if (city) {
      conditions.push('e.city = ?');
      params.push(city);
    }
    if (start_date) {
      conditions.push('e.start_time >= ?');
      params.push(`${start_date}T00:00:00.000Z`);
    }
    if (end_date) {
      conditions.push('e.start_time <= ?');
      params.push(`${end_date}T23:59:59.999Z`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM events e ${where}`);
    const { total } = countStmt.get(...params) as { total: number };

    const offset = (Number(page) - 1) * Number(page_size);
    const events = db.prepare(`
      SELECT e.*, u.username as organizer_name, u.avatar as organizer_avatar,
        (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'approved') as approved_count
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      ${where}
      ORDER BY e.start_time ASC
      LIMIT ? OFFSET ?
    `).all(...params, Number(page_size), offset);

    const totalPages = Math.ceil(total / Number(page_size));
    return success(res, events.map((r: any) => formatEventRow(r)), undefined, {
      page: Number(page),
      page_size: Number(page_size),
      total,
      total_pages: totalPages,
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/my-organized', authMiddleware, (req: AuthRequest, res) => {
  try {
    const events = db.prepare(`
      SELECT e.*, u.username as organizer_name, u.avatar as organizer_avatar,
        (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'approved') as approved_count
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      WHERE e.organizer_id = ?
      ORDER BY e.start_time DESC
    `).all(req.user!.userId);

    return success(res, events.map((r: any) => formatEventRow(r)));
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/:id', (req, res) => {
  try {
    const row = db.prepare(`
      SELECT e.*, u.username as organizer_name, u.avatar as organizer_avatar,
        (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'approved') as approved_count
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      WHERE e.id = ?
    `).get(req.params.id);

    if (!row) return notFound(res, '活动不存在');
    return success(res, formatEventRow(row as any));
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/', authMiddleware, (req: AuthRequest, res) => {
  try {
    const validated = eventSchema.safeParse(req.body);
    if (!validated.success) {
      return fail(res, validated.error.issues[0].message);
    }

    const data = validated.data;

    if (dayjs(data.end_time).isBefore(dayjs(data.start_time))) {
      return fail(res, '活动结束时间必须晚于开始时间');
    }
    if (dayjs(data.end_time).isBefore(dayjs())) {
      return fail(res, '活动时间不能早于当前时间');
    }

    const config = db.prepare('SELECT max_event_capacity FROM system_config WHERE id = 1').get() as { max_event_capacity: number };
    if (data.capacity > config.max_event_capacity) {
      return fail(res, `单场活动人数上限不能超过${config.max_event_capacity}人`);
    }

    const id = uuidv4();
    const qrSecret = uuidv4().replace(/-/g, '');
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO events (id, title, description, type, start_time, end_time, location, city,
        capacity, registration_mode, status, cover_image, organizer_id, qr_code_secret, reminder_sent, late_threshold, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, 0, ?, ?, ?)
    `).run(
      id, data.title, data.description, data.type, data.start_time, data.end_time,
      data.location, data.city, data.capacity, data.registration_mode,
      data.cover_image || null, req.user!.userId, qrSecret,
      data.late_threshold ?? 30, now, now
    );

    const organizerId = req.user!.userId;
    if (req.user!.role === 'user') {
      db.prepare("UPDATE users SET role = 'organizer' WHERE id = ? AND role = 'user'").run(organizerId);
    }

    return success(res, { id, qr_code_secret: qrSecret }, '活动创建成功');
  } catch (e) {
    return serverError(res, e);
  }
});

router.put('/:id', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限编辑此活动', 403, 403);
    }

    const validated = eventSchema.partial().safeParse(req.body);
    if (!validated.success) {
      return fail(res, validated.error.issues[0].message);
    }

    const data = validated.data;
    const config = db.prepare('SELECT max_event_capacity FROM system_config WHERE id = 1').get() as { max_event_capacity: number };

    if (data.capacity && data.capacity > config.max_event_capacity) {
      return fail(res, `单场活动人数上限不能超过${config.max_event_capacity}人`);
    }

    const fields: string[] = [];
    const values: any[] = [];

    const allowedFields: (keyof typeof data)[] = ['title', 'description', 'type', 'start_time', 'end_time', 'location', 'city', 'capacity', 'registration_mode', 'cover_image', 'late_threshold'];
    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(data[field]);
      }
    }

    if (fields.length === 0) return fail(res, '没有要更新的字段');

    fields.push('updated_at = ?');
    values.push(new Date().toISOString(), req.params.id);

    db.prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return success(res, null, '活动已更新');
  } catch (e) {
    return serverError(res, e);
  }
});

router.patch('/:id/status', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['draft', 'open', 'closed', 'taken_down'];
    if (!validStatuses.includes(status)) return fail(res, '无效的活动状态');

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');

    if (status === 'taken_down' && req.user!.role !== 'admin') {
      return fail(res, '只有管理员可以下架活动', 403, 403);
    }

    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限操作此活动', 403, 403);
    }

    db.prepare('UPDATE events SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, new Date().toISOString(), req.params.id);
    return success(res, null, '活动状态已更新');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/:id/recipients', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限', 403, 403);
    }

    const recipients = db.prepare(`
      SELECT u.id, u.username, u.email, u.avatar
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      WHERE r.event_id = ? AND r.status = 'approved'
      ORDER BY r.registered_at DESC
    `).all(req.params.id);

    return success(res, recipients);
  } catch (e) {
    return serverError(res, e);
  }
});

router.post('/:id/announce', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { title, content, announcement_type } = req.body as { title?: string; content?: string; announcement_type?: string };
    if (!content || content.trim().length < 1) return fail(res, '公告内容不能为空');
    const validTypes = ['normal', 'reminder', 'reschedule'];
    const finalType = validTypes.includes(announcement_type || '') ? announcement_type! : 'normal';

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限发布公告', 403, 403);
    }

    const recipients = db.prepare(`
      SELECT user_id FROM registrations WHERE event_id = ? AND status = 'approved'
    `).all(req.params.id) as { user_id: string }[];

    if (recipients.length === 0) {
      return fail(res, '当前没有已通过报名的参与者');
    }

    const nowStr = new Date().toISOString();
    const typePrefix: Record<string, string> = { normal: '【公告】', reminder: '【提醒】', reschedule: '【改期】' };
    const finalTitle = (title || `${typePrefix[finalType]}${event.title}`).slice(0, 100);
    const finalContent = content.trim().slice(0, 2000);
    const recipientIds = recipients.map((r) => r.user_id);
    const recipientIdsStr = JSON.stringify(recipientIds);
    const notifType = finalType === 'reschedule' ? 'reschedule' : 'announcement';
    const announcementId = uuidv4();

    const insertNotif = db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)`);

    const trans = db.transaction(() => {
      db.prepare(`INSERT INTO event_announcements
        (id, event_id, organizer_id, announcement_type, title, content, sent_count, recipient_ids, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        announcementId, req.params.id, req.user!.userId, finalType,
        finalTitle, finalContent, recipients.length, recipientIdsStr, nowStr
      );
      for (const u of recipients) {
        insertNotif.run(uuidv4(), u.user_id, notifType, finalTitle, finalContent, req.params.id, nowStr);
      }
    });
    trans();

    return success(res, {
      id: announcementId,
      sent_count: recipients.length,
      created_at: nowStr,
      title: finalTitle,
      content: finalContent,
      announcement_type: finalType,
    }, `公告已发送给 ${recipients.length} 位参与者`);
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/:id/announcements', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限查看公告历史', 403, 403);
    }

    const list = db.prepare(`
      SELECT ea.*, u.username as organizer_name
      FROM event_announcements ea
      JOIN users u ON ea.organizer_id = u.id
      WHERE ea.event_id = ?
      ORDER BY ea.created_at DESC
    `).all(req.params.id) as any[];

    return success(res, list.map((a) => ({
      id: a.id,
      title: a.title,
      content: a.content,
      announcement_type: a.announcement_type,
      sent_count: a.sent_count,
      created_at: a.created_at,
      organizer_name: a.organizer_name,
      recipient_ids: JSON.parse(a.recipient_ids || '[]'),
    })));
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/:id/export-summary', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限导出', 403, 403);
    }

    const rows = db.prepare(`
      SELECT r.*, u.username, u.email, u.avatar
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      WHERE r.event_id = ?
      ORDER BY r.registered_at DESC
    `).all(req.params.id) as any[];

    let totalApproved = 0, totalCheckedIn = 0, totalLate = 0, totalAbsent = 0;
    let totalRating = 0, ratingCount = 0;
    const registrations = rows.map((r) => {
      if (r.status === 'approved') totalApproved++;
      if (r.check_in_status === 'checked_in') totalCheckedIn++;
      if (r.check_in_status === 'late') { totalLate++; totalCheckedIn++; }
      if (r.check_in_status === 'absent') totalAbsent++;
      if (typeof r.rating === 'number') { totalRating += r.rating; ratingCount++; }
      let lateMinutes: number | null = null;
      if ((r.check_in_status === 'late' || r.check_in_status === 'checked_in') && r.check_in_time) {
        lateMinutes = Math.max(0, Math.round(dayjs(r.check_in_time).diff(dayjs(event.start_time), 'minute', true)));
      }
      return {
        username: r.username,
        email: r.email,
        status: r.status,
        check_in_status: r.check_in_status,
        late_minutes: lateMinutes,
        check_in_time: r.check_in_time,
        rating: r.rating,
        feedback: r.feedback,
        feedback_submitted_at: r.feedback_submitted_at,
        registered_at: r.registered_at,
        reject_reason: r.reject_reason,
      };
    });

    const summary = {
      event_title: event.title,
      event_type: event.type,
      event_city: event.city,
      event_location: event.location,
      start_time: event.start_time,
      end_time: event.end_time,
      capacity: event.capacity,
      registration_mode: event.registration_mode,
      total_registrations: rows.length,
      approved_count: totalApproved,
      conversion_rate: rows.length > 0 ? totalApproved / rows.length : 0,
      attendance_rate: totalApproved > 0 ? totalCheckedIn / totalApproved : 0,
      checked_in_count: totalCheckedIn,
      late_count: totalLate,
      absent_count: totalAbsent,
      avg_rating: ratingCount > 0 ? totalRating / ratingCount : 0,
      feedback_count: ratingCount,
      satisfaction_rate: ratingCount > 0 ? registrations.filter((r: any) => (r.rating || 0) >= 4).length / ratingCount : 0,
    };

    return success(res, { event, summary, registrations });
  } catch (e) {
    return serverError(res, e);
  }
});

export default router;
