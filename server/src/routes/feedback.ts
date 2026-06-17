import { Router } from 'express';
import dayjs from 'dayjs';
import { db } from '../database';
import { authMiddleware, requireRole, AuthRequest } from '../middleware/auth';
import { success, fail, notFound, serverError } from '../utils/response';
import { updateUserBadges } from '../utils/helpers';
import { Event, Registration } from '../types';

const router = Router();

router.post('/registrations/:id/feedback', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { rating, feedback } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return fail(res, '请给出1-5星的评分');
    }
    if (!feedback || feedback.length < 5) {
      return fail(res, '请至少填写5字反馈内容');
    }

    const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(req.params.id) as Registration | undefined;
    if (!reg) return notFound(res, '报名记录不存在');
    if (reg.user_id !== req.user!.userId) {
      return fail(res, '您没有权限提交反馈', 403, 403);
    }
    if (reg.status !== 'approved') return fail(res, '仅成功报名的活动可评价');
    if (reg.feedback_submitted_at) return fail(res, '您已提交过反馈');

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(reg.event_id) as Event;
    if (!dayjs().isAfter(dayjs(event.end_time))) {
      return fail(res, '活动未结束，暂不能提交反馈');
    }

    const now = new Date().toISOString();
    db.prepare(`UPDATE registrations SET rating = ?, feedback = ?, feedback_submitted_at = ? WHERE id = ?`)
      .run(rating, feedback, now, req.params.id);

    const participations = db.prepare(`
      SELECT COUNT(*) as count FROM registrations
      WHERE user_id = ? AND status = 'approved' AND (check_in_status = 'checked_in' OR check_in_status = 'late')
    `).get(req.user!.userId) as { count: number };

    db.prepare('UPDATE users SET total_participations = ? WHERE id = ?')
      .run(participations.count, req.user!.userId);

    const badges = updateUserBadges(req.user!.userId);

    return success(res, { badges }, '反馈提交成功，感谢您的评价！');
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/events/:id/stats', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限查看统计', 403, 403);
    }

    const stats = db.prepare(`
      SELECT
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_count,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_count,
        SUM(CASE WHEN check_in_status = 'checked_in' THEN 1 ELSE 0 END) as on_time_count,
        SUM(CASE WHEN check_in_status = 'late' THEN 1 ELSE 0 END) as late_count,
        SUM(CASE WHEN check_in_status = 'absent' THEN 1 ELSE 0 END) as absent_count,
        AVG(rating) as avg_rating,
        SUM(CASE WHEN feedback_submitted_at IS NOT NULL THEN 1 ELSE 0 END) as feedback_count,
        COUNT(*) as total_registrations
      FROM registrations WHERE event_id = ?
    `).get(req.params.id) as any;

    const totalApproved = stats.approved_count || 0;
    const totalRegistrations = stats.total_registrations || 0;
    const checkedIn = (stats.on_time_count || 0) + (stats.late_count || 0);
    const absent = stats.absent_count || 0;
    const attendanceBase = checkedIn + absent;

    const conversionRate = totalRegistrations === 0 ? 0 : totalApproved / totalRegistrations;
    const attendanceRate = attendanceBase === 0 ? 0 : checkedIn / attendanceBase;
    const satisfaction = stats.feedback_count === 0 ? 0 : (stats.avg_rating || 0);

    return success(res, {
      basic: {
        capacity: event.capacity,
        total_registrations: totalRegistrations,
        approved: totalApproved,
        pending: stats.pending_count || 0,
        rejected: stats.rejected_count || 0,
        cancelled: stats.cancelled_count || 0,
      },
      attendance: {
        checked_in: checkedIn,
        on_time: stats.on_time_count || 0,
        late: stats.late_count || 0,
        absent: absent,
        attendance_rate: attendanceRate,
      },
      conversion_rate: conversionRate,
      satisfaction: {
        avg_rating: satisfaction,
        feedback_count: stats.feedback_count || 0,
      },
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/events/:id/feedbacks', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT organizer_id FROM events WHERE id = ?').get(req.params.id) as { organizer_id: string } | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限查看反馈', 403, 403);
    }

    const rows = db.prepare(`
      SELECT r.rating, r.feedback, r.feedback_submitted_at, u.username, u.avatar
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      WHERE r.event_id = ? AND r.feedback_submitted_at IS NOT NULL
      ORDER BY r.feedback_submitted_at DESC
    `).all(req.params.id);

    return success(res, rows);
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/organizer/stats', authMiddleware, requireRole('organizer', 'admin'), (req: AuthRequest, res) => {
  try {
    const where = req.user!.role === 'admin' ? '' : 'WHERE e.organizer_id = ?';
    const params = req.user!.role === 'admin' ? [] : [req.user!.userId];

    const totalEvents = db.prepare(`SELECT COUNT(*) as count FROM events e ${where}`).get(...params) as { count: number };

    const eventStats = db.prepare(`
      SELECT e.id, e.title, e.start_time, e.capacity, e.type,
        SUM(CASE WHEN r.status = 'approved' THEN 1 ELSE 0 END) as approved_count,
        SUM(CASE WHEN r.check_in_status = 'checked_in' OR r.check_in_status = 'late' THEN 1 ELSE 0 END) as checked_in,
        SUM(CASE WHEN r.check_in_status = 'absent' THEN 1 ELSE 0 END) as absent,
        AVG(r.rating) as avg_rating
      FROM events e
      LEFT JOIN registrations r ON e.id = r.event_id
      ${where}
      GROUP BY e.id
      ORDER BY e.start_time DESC
    `).all(...params);

    const totalParticipants = eventStats.reduce((sum: number, e: any) => sum + (e.approved_count || 0), 0);
    const allRatings = eventStats.filter((e: any) => e.avg_rating !== null);
    const overallRating = allRatings.length ? allRatings.reduce((s: number, e: any) => s + e.avg_rating, 0) / allRatings.length : 0;

    return success(res, {
      total_events: totalEvents.count,
      total_participants: totalParticipants,
      average_rating: overallRating,
      event_stats: eventStats,
    });
  } catch (e) {
    return serverError(res, e);
  }
});

router.get('/events/:id/chart-data', authMiddleware, (req: AuthRequest, res) => {
  try {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id) as Event | undefined;
    if (!event) return notFound(res, '活动不存在');
    if (event.organizer_id !== req.user!.userId && req.user!.role !== 'admin') {
      return fail(res, '您没有权限查看统计', 403, 403);
    }

    const regs = db.prepare(`
      SELECT status, check_in_status, rating, registered_at, check_in_time, feedback_submitted_at
      FROM registrations WHERE event_id = ?
    `).all(req.params.id) as any[];

    const registrationTrend: Record<string, number> = {};
    const checkinTrend: Record<string, number> = {};
    const ratingDist = [0, 0, 0, 0, 0];

    let totalApproved = 0, totalPending = 0, totalRejected = 0;
    let totalCheckedIn = 0, totalLate = 0, totalAbsent = 0;

    regs.forEach((r) => {
      if (r.status === 'approved') totalApproved++;
      else if (r.status === 'pending') totalPending++;
      else if (r.status === 'rejected') totalRejected++;

      if (r.check_in_status === 'checked_in') totalCheckedIn++;
      else if (r.check_in_status === 'late') { totalLate++; totalCheckedIn++; }
      else if (r.check_in_status === 'absent') totalAbsent++;

      if (r.registered_at) {
        const day = dayjs(r.registered_at).format('MM-DD');
        registrationTrend[day] = (registrationTrend[day] || 0) + 1;
      }
      if (r.check_in_time) {
        const hour = dayjs(r.check_in_time).format('HH:mm');
        checkinTrend[hour] = (checkinTrend[hour] || 0) + 1;
      }
      if (typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5) {
        ratingDist[r.rating - 1]++;
      }
    });

    const reviewDays = Object.keys(registrationTrend).sort();
    const checkinHours = Object.keys(checkinTrend).sort();

    let regCumulative = 0;
    const regTrendData = reviewDays.map((day) => {
      regCumulative += registrationTrend[day];
      return { day, count: registrationTrend[day], cumulative: regCumulative };
    });

    const approvalRate = (totalApproved + totalRejected) > 0 ? totalApproved / (totalApproved + totalRejected) : 0;
    const attendanceRate = (totalCheckedIn + totalAbsent) > 0 ? totalCheckedIn / (totalCheckedIn + totalAbsent) : 0;

    return success(res, {
      registration_trend: regTrendData,
      checkin_trend: checkinHours.map((hour) => ({ hour, count: checkinTrend[hour] })),
      rating_distribution: ratingDist.map((count, i) => ({ rating: i + 1, count })),
      approval_pie: [
        { name: '已通过', value: totalApproved },
        { name: '待审核', value: totalPending },
        { name: '已拒绝', value: totalRejected },
      ],
      checkin_pie: [
        { name: '准时到场', value: totalCheckedIn - totalLate },
        { name: '迟到', value: totalLate },
        { name: '缺席', value: totalAbsent },
      ],
      metrics: {
        total_registrations: regs.length,
        total_approved: totalApproved,
        approval_rate: approvalRate,
        total_checked_in: totalCheckedIn,
        attendance_rate: attendanceRate,
      }
    });
  } catch (e) {
    return serverError(res, e);
  }
});

export default router;
