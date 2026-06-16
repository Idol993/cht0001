export type UserRole = 'user' | 'organizer' | 'admin';

export type RegistrationMode = 'free' | 'audit';

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type CheckInStatus = 'not_started' | 'checked_in' | 'late' | 'absent';

export type EventStatus = 'draft' | 'open' | 'closed' | 'started' | 'ended' | 'taken_down';

export interface User {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  role: UserRole;
  avatar: string | null;
  bio: string | null;
  total_participations: number;
  badges: string;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  type: string;
  start_time: string;
  end_time: string;
  location: string;
  city: string;
  capacity: number;
  registration_mode: RegistrationMode;
  status: EventStatus;
  cover_image: string | null;
  organizer_id: string;
  qr_code_secret: string;
  reminder_sent: number;
  late_threshold: number;
  created_at: string;
  updated_at: string;
}

export interface Registration {
  id: string;
  event_id: string;
  user_id: string;
  status: RegistrationStatus;
  check_in_status: CheckInStatus;
  check_in_time: string | null;
  rating: number | null;
  feedback: string | null;
  feedback_submitted_at: string | null;
  registered_at: string;
  processed_at: string | null;
  processed_by: string | null;
}

export interface SystemConfig {
  id: number;
  max_daily_registrations: number;
  max_event_capacity: number;
  late_threshold_minutes: number;
  enabled_badges: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  content: string;
  related_id: string | null;
  read: number;
  created_at: string;
}

export interface JwtPayload {
  userId: string;
  role: UserRole;
  username: string;
}

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data?: T;
  pagination?: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export const BADGE_DEFINITIONS = [
  { id: 'novice', name: '新手达人', icon: '🌱', requirement: 1, description: '首次参加活动' },
  { id: 'explorer', name: '探索达人', icon: '🔍', requirement: 5, description: '累计参加5场活动' },
  { id: 'enthusiast', name: '活跃达人', icon: '⭐', requirement: 10, description: '累计参加10场活动' },
  { id: 'veteran', name: '资深达人', icon: '🏆', requirement: 25, description: '累计参加25场活动' },
  { id: 'master', name: '活动大师', icon: '👑', requirement: 50, description: '累计参加50场活动' },
  { id: 'legend', name: '传奇达人', icon: '💎', requirement: 100, description: '累计参加100场活动' },
] as const;

export const EVENT_TYPES = [
  { value: 'tech', label: '技术分享', color: '#1890ff' },
  { value: 'reading', label: '读书会', color: '#52c41a' },
  { value: 'outdoor', label: '户外团建', color: '#faad14' },
  { value: 'parenting', label: '亲子手工', color: '#eb2f96' },
  { value: 'workshop', label: '工作坊', color: '#722ed1' },
  { value: 'seminar', label: '讲座沙龙', color: '#13c2c2' },
  { value: 'sports', label: '运动健身', color: '#f5222d' },
  { value: 'other', label: '其他', color: '#8c8c8c' },
] as const;
