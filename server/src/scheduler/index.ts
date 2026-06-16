import cron from 'node-cron';
import dayjs from 'dayjs';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../database';
import { Event } from '../types';

export function startScheduler() {
  cron.schedule('* * * * *', () => {
    try {
      checkAndSendReminders();
      checkAndCloseRegistrations();
      checkAndMarkEventStarted();
      checkAndMarkEventEnded();
    } catch (e) {
      console.error('[Scheduler Error]', e);
    }
  });

  console.log('[Scheduler] Started');
}

function checkAndSendReminders() {
  const now = dayjs();
  const cutoff24h = now.add(24, 'hour').toISOString();
  const cutoff23h = now.add(23, 'hour').toISOString();

  const events = db.prepare(`
    SELECT * FROM events
    WHERE status IN ('open', 'started')
      AND reminder_sent = 0
      AND start_time > ?
      AND start_time <= ?
  `).all(cutoff24h, cutoff23h) as Event[];

  for (const event of events) {
    const registrations = db.prepare(`
      SELECT user_id FROM registrations WHERE event_id = ? AND status = 'approved'
    `).all(event.id) as { user_id: string }[];

    const nowStr = new Date().toISOString();
    const stmt = db.prepare(`INSERT INTO notifications (id, user_id, type, title, content, related_id, read, created_at)
      VALUES (?, ?, 'reminder', ?, ?, ?, 0, ?)`);

    const trans = db.transaction((users: { user_id: string }[]) => {
      for (const u of users) {
        stmt.run(
          uuidv4(),
          u.user_id,
          '活动即将开始',
          `您报名的活动《${event.title}》将于24小时后开始，请准时参加！地点：${event.location}`,
          event.id,
          nowStr
        );
      }
    });
    trans(registrations);

    db.prepare('UPDATE events SET reminder_sent = 1 WHERE id = ?').run(event.id);
    console.log(`[Reminder] Sent for event: ${event.id} (${registrations.length} users)`);
  }
}

function checkAndCloseRegistrations() {
  const now = dayjs().toISOString();
  db.prepare(`
    UPDATE events
    SET status = 'closed', updated_at = ?
    WHERE status = 'open' AND start_time <= ?
  `).run(new Date().toISOString(), now);
}

function checkAndMarkEventStarted() {
  const now = dayjs().toISOString();
  db.prepare(`
    UPDATE events
    SET status = 'started', updated_at = ?
    WHERE status IN ('open', 'closed') AND start_time <= ? AND end_time > ?
  `).run(new Date().toISOString(), now, now);
}

function checkAndMarkEventEnded() {
  const now = dayjs().toISOString();
  const result = db.prepare(`
    UPDATE events
    SET status = 'ended', updated_at = ?
    WHERE status = 'started' AND end_time <= ?
  `).run(new Date().toISOString(), now);

  if (result.changes > 0) {
    console.log(`[Scheduler] Marked ${result.changes} events as ended`);
  }
}

export function markLateAbsentees() {
  const now = dayjs();
  const events = db.prepare(`
    SELECT id, start_time, late_threshold FROM events
    WHERE status = 'started'
  `).all() as Event[];

  for (const event of events) {
    const startTime = dayjs(event.start_time);
    const lateCutoff = startTime.add((event.late_threshold || 30) * 2, 'minute');
    if (now.isAfter(lateCutoff)) {
      db.prepare(`
        UPDATE registrations
        SET check_in_status = 'absent'
        WHERE event_id = ? AND status = 'approved' AND check_in_status = 'not_started'
      `).run(event.id);
    }
  }
}
