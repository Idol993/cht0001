import { db } from '../database';
import { BADGE_DEFINITIONS } from '../types';

export function computeBadges(totalParticipations: number): string[] {
  const earned: string[] = [];
  for (const badge of BADGE_DEFINITIONS) {
    if (totalParticipations >= badge.requirement) {
      earned.push(badge.id);
    }
  }
  return earned;
}

export function updateUserBadges(userId: string) {
  const user = db.prepare('SELECT total_participations FROM users WHERE id = ?').get(userId) as { total_participations: number } | undefined;
  if (!user) return;

  const badges = computeBadges(user.total_participations);
  db.prepare('UPDATE users SET badges = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify(badges),
    new Date().toISOString(),
    userId
  );
  return badges;
}

export function getUserDailyRegistrationCount(userId: string, date: string): number {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const result = db.prepare(`
    SELECT COUNT(*) as count FROM registrations
    WHERE user_id = ? AND registered_at >= ? AND registered_at < ? AND status != 'cancelled'
  `).get(userId, start.toISOString(), end.toISOString()) as { count: number };

  return result.count;
}

export function getEventApprovedCount(eventId: string): number {
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM registrations
    WHERE event_id = ? AND status = 'approved'
  `).get(eventId) as { count: number };
  return result.count;
}
