import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/events.db');
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const _db: Database.Database = new Database(dbPath);
_db.pragma('journal_mode = WAL');
_db.pragma('foreign_keys = ON');
export { _db as db };

export function initDatabase() {
  _db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      avatar TEXT,
      bio TEXT,
      total_participations INTEGER NOT NULL DEFAULT 0,
      badges TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      type TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT NOT NULL,
      city TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      registration_mode TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'draft',
      cover_image TEXT,
      organizer_id TEXT NOT NULL,
      qr_code_secret TEXT NOT NULL,
      reminder_sent INTEGER NOT NULL DEFAULT 0,
      late_threshold INTEGER NOT NULL DEFAULT 30,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      check_in_status TEXT NOT NULL DEFAULT 'not_started',
      check_in_time TEXT,
      rating INTEGER,
      feedback TEXT,
      feedback_submitted_at TEXT,
      registered_at TEXT NOT NULL,
      processed_at TEXT,
      processed_by TEXT,
      reject_reason TEXT,
      UNIQUE(event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'system',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      related_id TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_announcements (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      organizer_id TEXT NOT NULL,
      announcement_type TEXT NOT NULL DEFAULT 'normal',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      sent_count INTEGER NOT NULL DEFAULT 0,
      recipient_ids TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_config (
      id INTEGER PRIMARY KEY,
      max_daily_registrations INTEGER NOT NULL DEFAULT 3,
      max_event_capacity INTEGER NOT NULL DEFAULT 200,
      late_threshold_minutes INTEGER NOT NULL DEFAULT 30,
      enabled_badges TEXT NOT NULL DEFAULT '["novice","explorer","enthusiast","veteran","master","legend"]',
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
    CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
    CREATE INDEX IF NOT EXISTS idx_events_city ON events(city);
    CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
    CREATE INDEX IF NOT EXISTS idx_events_start_time ON events(start_time);
    CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id);
    CREATE INDEX IF NOT EXISTS idx_registrations_user ON registrations(user_id);
    CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
  `);

  const configExists = _db.prepare('SELECT id FROM system_config WHERE id = 1').get();
  if (!configExists) {
    _db.prepare(`
      INSERT INTO system_config (id, max_daily_registrations, max_event_capacity, late_threshold_minutes, enabled_badges, updated_at)
      VALUES (1, 3, 200, 30, ?, ?)
    `).run(
      JSON.stringify(['novice', 'explorer', 'enthusiast', 'veteran', 'master', 'legend']),
      new Date().toISOString()
    );
  }

  try {
    _db.prepare('ALTER TABLE registrations ADD COLUMN reject_reason TEXT').run();
  } catch {}
}
