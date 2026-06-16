export type UserRole = 'user' | 'organizer' | 'admin';
export type RegistrationMode = 'free' | 'audit';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type CheckInStatus = 'not_started' | 'checked_in' | 'late' | 'absent';
export type EventStatus = 'draft' | 'open' | 'closed' | 'started' | 'ended' | 'taken_down';

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  avatar: string | null;
  bio: string | null;
  total_participations: number;
  badges: string[];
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
  organizer: {
    id: string;
    username: string;
    avatar: string | null;
  };
  approved_count: number;
  late_threshold: number;
  reminder_sent: boolean;
  qr_code_secret: string;
  created_at: string;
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
  reject_reason?: string | null;
  username?: string;
  email?: string;
  avatar?: string;
  event_title?: string;
  event_status?: EventStatus;
  event_type?: string;
  organizer_name?: string;
  start_time?: string;
  city?: string;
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

export interface Badge {
  id: string;
  name: string;
  icon: string;
  requirement: number;
  description: string;
}

export const EVENT_TYPES = [
  { value: 'tech', label: '技术分享', color: '#1890ff' },
  { value: 'reading', label: '读书会', color: '#52c41a' },
  { value: 'outdoor', label: '户外团建', color: '#faad14' },
  { value: 'parenting', label: '亲子手工', color: '#eb2f96' },
  { value: 'workshop', label: '工作坊', color: '#722ed1' },
  { value: 'seminar', label: '讲座沙龙', color: '#13c2c2' },
  { value: 'sports', label: '运动健身', color: '#f5222d' },
  { value: 'other', label: '其他', color: '#8c8c8c' },
];

export const CITIES = [
  '北京', '上海', '广州', '深圳', '杭州', '成都', '南京', '武汉',
  '西安', '重庆', '苏州', '天津', '长沙', '青岛', '厦门', '合肥',
  '其他',
];

export const BADGE_DEFINITIONS: Badge[] = [
  { id: 'novice', name: '新手达人', icon: '🌱', requirement: 1, description: '首次参加活动' },
  { id: 'explorer', name: '探索达人', icon: '🔍', requirement: 5, description: '累计参加5场活动' },
  { id: 'enthusiast', name: '活跃达人', icon: '⭐', requirement: 10, description: '累计参加10场活动' },
  { id: 'veteran', name: '资深达人', icon: '🏆', requirement: 25, description: '累计参加25场活动' },
  { id: 'master', name: '活动大师', icon: '👑', requirement: 50, description: '累计参加50场活动' },
  { id: 'legend', name: '传奇达人', icon: '💎', requirement: 100, description: '累计参加100场活动' },
];

export const STATUS_TEXT: Record<string, string> = {
  draft: '草稿',
  open: '报名中',
  closed: '已满员',
  started: '进行中',
  ended: '已结束',
  taken_down: '已下架',
};

export const STATUS_COLOR: Record<string, string> = {
  draft: 'default',
  open: 'success',
  closed: 'warning',
  started: 'processing',
  ended: 'default',
  taken_down: 'error',
};

export const REG_STATUS_TEXT: Record<string, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已拒绝',
  cancelled: '已取消',
};

export const REG_STATUS_COLOR: Record<string, string> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
  cancelled: 'default',
};

export const CHECKIN_TEXT: Record<string, string> = {
  not_started: '未签到',
  checked_in: '准时到场',
  late: '迟到',
  absent: '缺席',
};

export const CHECKIN_COLOR: Record<string, string> = {
  not_started: 'default',
  checked_in: 'success',
  late: 'warning',
  absent: 'error',
};
