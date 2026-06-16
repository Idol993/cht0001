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

export default router;
