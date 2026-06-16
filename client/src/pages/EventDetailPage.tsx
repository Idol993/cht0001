import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Row, Col, Tag, Button, Descriptions, Avatar, Space, Modal,
  Rate, Input, Statistic, Progress, Badge, Tooltip, App, Divider
} from 'antd';
import {
  CalendarOutlined, EnvironmentOutlined, TeamOutlined, UserOutlined,
  EditOutlined, SettingOutlined, ClockCircleOutlined, AimOutlined,
  SendOutlined, StarFilled, CheckCircleFilled, ExclamationCircleFilled
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { get, post } from '../utils/request';
import { Event, EVENT_TYPES, STATUS_COLOR, STATUS_TEXT, REG_STATUS_TEXT, REG_STATUS_COLOR, BADGE_DEFINITIONS } from '../types';
import { useAuthStore } from '../store/auth';

const { TextArea } = Input;
const { confirm } = Modal;

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const { user, isLoggedIn } = useAuthStore();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: () => get<Event>(`/events/${id}`),
  });

  const { data: myRegData } = useQuery({
    queryKey: ['my-registrations'],
    queryFn: () => get<any[]>('/my-registrations'),
    enabled: isLoggedIn(),
  });

  const event = data?.data;
  const myReg = myRegData?.data?.find((r: any) => r.event_id === id);
  const isOrganizer = user && event && event.organizer_id === user.id;
  const isAdmin = user?.role === 'admin';
  const canEdit = isOrganizer || isAdmin;

  const typeInfo = (t: string) => EVENT_TYPES.find((e) => e.value === t) || EVENT_TYPES[7];

  const registerMutation = useMutation({
    mutationFn: () => post<any>(`/events/${id}/register`),
    onSuccess: (r) => {
      message.success(r.message);
      qc.invalidateQueries({ queryKey: ['my-registrations'] });
      qc.invalidateQueries({ queryKey: ['event', id] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => post<any>(`/registrations/${myReg.id}/cancel`),
    onSuccess: (r) => {
      message.success(r.message);
      qc.invalidateQueries({ queryKey: ['my-registrations'] });
      qc.invalidateQueries({ queryKey: ['event', id] });
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: () => post<any>(`/registrations/${myReg.id}/feedback`, {
      rating: feedbackRating,
      feedback: feedbackText,
    }),
    onSuccess: (r) => {
      message.success(r.message);
      const newBadges = r.data?.badges || [];
      if (newBadges.length) {
        const earnedNames = newBadges.map((id: string) => BADGE_DEFINITIONS.find((b) => b.id === id)?.name).filter(Boolean);
        Modal.success({
          title: '🎊 恭喜获得新徽章！',
          content: <div>您已获得：{earnedNames.map((n: any, i: any) => <Badge key={i} status="success" text={n} style={{ marginRight: 8 }} />)}</div>,
        });
      }
      setFeedbackOpen(false);
      qc.invalidateQueries({ queryKey: ['my-registrations'] });
    },
  });

  if (isLoading) return <div className="page-container">加载中...</div>;
  if (!event) return <div className="page-container"><Card>活动不存在</Card></div>;

  const ti = typeInfo(event.type);
  const progress = Math.round((event.approved_count / event.capacity) * 100);
  const isEnded = dayjs(event.end_time).isBefore(dayjs());
  const isStarted = dayjs(event.start_time).isBefore(dayjs());
  const canRegister = !isStarted && ['open'].includes(event.status) && !isOrganizer;
  const isFull = event.approved_count >= event.capacity;

  const handleRegister = () => {
    if (!isLoggedIn()) {
      navigate('/login');
      return;
    }
    if (event.registration_mode === 'audit') {
      confirm({
        title: '确认报名',
        icon: <ExclamationCircleFilled />,
        content: '此活动需要组织者审核，提交后请耐心等待审核结果',
        onOk: () => registerMutation.mutate(),
      });
    } else {
      registerMutation.mutate();
    }
  };

  return (
    <div className="page-container fade-in">
      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <Card
            style={{ borderRadius: 12, overflow: 'hidden', marginBottom: 16 }}
            bodyStyle={{ padding: 0 }}
          >
            <div
              style={{
                height: 280,
                background: event.cover_image
                  ? `url(${event.cover_image}) center/cover`
                  : `linear-gradient(135deg, ${ti.color}40, ${ti.color}15)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              {!event.cover_image && <div style={{ fontSize: 96 }}>
                {ti.value === 'tech' ? '💻' : ti.value === 'reading' ? '📚' :
                 ti.value === 'outdoor' ? '🏕️' : ti.value === 'parenting' ? '👨‍👩‍👧' :
                 ti.value === 'workshop' ? '🔨' : ti.value === 'seminar' ? '🎤' :
                 ti.value === 'sports' ? '⚽' : '🎉'}
              </div>}
              <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 8 }}>
                <Tag color={ti.color} style={{ borderRadius: 999, padding: '4px 14px', fontSize: 14 }}>
                  {ti.label}
                </Tag>
                <Tag color={STATUS_COLOR[event.status] as any} style={{ borderRadius: 999, padding: '4px 14px', fontSize: 14 }}>
                  {STATUS_TEXT[event.status]}
                </Tag>
                <Tag color="purple" style={{ borderRadius: 999, padding: '4px 14px', fontSize: 14 }}>
                  {event.registration_mode === 'free' ? '🎯 自由报名' : '📝 审核报名'}
                </Tag>
              </div>
              {canEdit && (
                <Space style={{ position: 'absolute', top: 16, right: 16 }}>
                  <Link to={`/events/${id}/manage`}>
                    <Button type="primary" icon={<SettingOutlined />}>管理</Button>
                  </Link>
                  <Link to={`/events/${id}/edit`}>
                    <Button icon={<EditOutlined />}>编辑</Button>
                  </Link>
                </Space>
              )}
            </div>

            <div style={{ padding: '24px 32px' }}>
              <h1 style={{ fontSize: 28, fontWeight: 700, margin: '0 0 16px' }}>{event.title}</h1>

              <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
                <Col xs={24} sm={12}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#555' }}>
                    <CalendarOutlined style={{ color: '#722ed1' }} />
                    <span>开始：{dayjs(event.start_time).format('YYYY-MM-DD HH:mm')}</span>
                  </div>
                </Col>
                <Col xs={24} sm={12}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#555' }}>
                    <ClockCircleOutlined style={{ color: '#722ed1' }} />
                    <span>结束：{dayjs(event.end_time).format('YYYY-MM-DD HH:mm')}</span>
                  </div>
                </Col>
                <Col xs={24} sm={12}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#555' }}>
                    <EnvironmentOutlined style={{ color: '#722ed1' }} />
                    <span>{event.city}</span>
                  </div>
                </Col>
                <Col xs={24} sm={12}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#555' }}>
                    <AimOutlined style={{ color: '#722ed1' }} />
                    <span>{event.location}</span>
                  </div>
                </Col>
              </Row>

              <Divider style={{ margin: '20px 0' }} />

              <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>📖 活动详情</h3>
              <div style={{ lineHeight: 1.8, color: '#444', whiteSpace: 'pre-wrap', fontSize: 15 }}>
                {event.description}
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card style={{ borderRadius: 12, marginBottom: 16 }}>
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>报名进度</span>
                <span style={{ color: progress >= 100 ? '#f5222d' : '#722ed1', fontWeight: 600 }}>
                  {event.approved_count} / {event.capacity}
                </span>
              </div>
              <Progress
                percent={progress}
                status={progress >= 100 ? 'exception' : 'active'}
                strokeColor={{ '0%': '#722ed1', '100%': '#eb2f96' }}
              />
            </div>

            {isOrganizer && (
              <Alert type="info" showIcon message="您是该活动组织者" />
            )}

            {myReg && (
              <div style={{ marginBottom: 16, padding: 12, background: '#faf5ff', borderRadius: 8 }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>我的报名状态</div>
                <Tag color={REG_STATUS_COLOR[myReg.status] as any} style={{ fontSize: 14 }}>
                  {REG_STATUS_TEXT[myReg.status]}
                </Tag>
                {myReg.status === 'approved' && isEnded && !myReg.feedback_submitted_at && (
                  <Button
                    type="primary"
                    block
                    style={{ marginTop: 8 }}
                    icon={<SendOutlined />}
                    onClick={() => setFeedbackOpen(true)}
                  >
                    提交评价反馈
                  </Button>
                )}
                {myReg.status === 'approved' && !isStarted && (
                  <Button
                    danger
                    block
                    style={{ marginTop: 8 }}
                    onClick={() => confirm({
                      title: '确认取消报名？',
                      onOk: () => cancelMutation.mutate(),
                    })}
                    loading={cancelMutation.isPending}
                  >
                    取消报名
                  </Button>
                )}
              </div>
            )}

            {canRegister && !myReg && (
              <Button
                type="primary"
                block
                size="large"
                disabled={isFull}
                onClick={handleRegister}
                loading={registerMutation.isPending}
                style={{ height: 48, fontSize: 16, fontWeight: 600, marginBottom: 8 }}
              >
                {isFull ? '名额已满' : event.registration_mode === 'audit' ? '提交报名（待审核）' : '立即报名'}
              </Button>
            )}

            {!canRegister && !isOrganizer && !myReg && event.status !== 'taken_down' && (
              <Alert
                type="warning"
                showIcon
                message={isStarted ? '活动已开始，报名已关闭' : '报名通道已关闭'}
              />
            )}

            {event.status === 'taken_down' && (
              <Alert type="error" showIcon message="该活动已被管理员下架" />
            )}

            {!isLoggedIn() && (
              <Button block style={{ marginTop: 8 }} onClick={() => navigate('/login')}>
                登录后可报名
              </Button>
            )}
          </Card>

          <Card style={{ borderRadius: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 12 }}>🎤 组织者</div>
            <Link to={`/users/${event.organizer.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar size={48} src={event.organizer.avatar} icon={<UserOutlined />} style={{ background: '#722ed1' }} />
              <div>
                <div style={{ fontWeight: 600, color: '#333' }}>{event.organizer.username}</div>
                <div style={{ color: '#999', fontSize: 12 }}>查看Ta的主页 →</div>
              </div>
            </Link>
          </Card>
        </Col>
      </Row>

      <Modal
        title="活动评价反馈"
        open={feedbackOpen}
        onCancel={() => setFeedbackOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setFeedbackOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" icon={<SendOutlined />}
                  loading={feedbackMutation.isPending}
                  disabled={!feedbackText || feedbackText.length < 5}
                  onClick={() => feedbackMutation.mutate()}>
            提交评价
          </Button>,
        ]}
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>整体评分</div>
          <Rate value={feedbackRating} onChange={setFeedbackRating} style={{ fontSize: 28 }} />
          <span style={{ marginLeft: 12, color: '#faad14', fontWeight: 600 }}>{feedbackRating} 星</span>
        </div>
        <div>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>活动反馈（至少5字）</div>
          <TextArea
            rows={4}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="分享您的参与感受和建议..."
            showCount
            maxLength={500}
          />
        </div>
      </Modal>
    </div>
  );
}

function Alert({ type, message, showIcon }: any) {
  const iconMap: any = {
    info: <CheckCircleFilled />,
    warning: <ExclamationCircleFilled />,
    error: <ExclamationCircleFilled />,
  };
  const colorMap: any = {
    info: '#e6f7ff',
    warning: '#fffbe6',
    error: '#fff1f0',
  };
  const textColorMap: any = {
    info: '#1890ff',
    warning: '#faad14',
    error: '#f5222d',
  };
  return (
    <div style={{
      padding: 12, background: colorMap[type], color: textColorMap[type],
      borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8,
    }}>
      {showIcon && iconMap[type]}
      <span>{message}</span>
    </div>
  );
}
