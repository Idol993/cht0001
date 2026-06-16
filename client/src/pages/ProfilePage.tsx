import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Form, Input, Button, Row, Col, Avatar, Statistic, Tag, Progress, Space, Divider, App, Tabs
} from 'antd';
import { UserOutlined, CrownOutlined, TeamOutlined, CalendarOutlined, StarOutlined, SaveOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { get, put } from '../utils/request';
import { useAuthStore } from '../store/auth';
import { BADGE_DEFINITIONS } from '../types';

const { TextArea } = Input;

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const app = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();

  const { data } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: () => get<any>(`/users/${user!.id}/profile`),
    enabled: !!user?.id,
  });

  const updateMut = useMutation({
    mutationFn: (values: any) => put('/auth/profile', values),
    onSuccess: () => {
      app.message.success('保存成功');
      qc.invalidateQueries({ queryKey: ['user-profile', user?.id] });
      if (user) setUser({ ...user, avatar: form.getFieldValue('avatar'), bio: form.getFieldValue('bio') });
    },
  });

  const profile = data?.data?.profile;
  const stats = data?.data?.stats;
  const badgeDetails = data?.data?.badge_details || [];

  if (user && profile) {
    form.setFieldsValue({ avatar: profile.avatar, bio: profile.bio });
  }

  const nextBadge = BADGE_DEFINITIONS.find((b) => !profile?.badges?.includes?.(b.id));
  const nextProgress = nextBadge
    ? Math.round(((user?.total_participations || 0) / nextBadge.requirement) * 100)
    : 100;

  return (
    <div className="page-container fade-in">
      <h1 style={{ margin: '0 0 24px', fontSize: 28 }}>👤 个人中心</h1>

      <Row gutter={[24, 24]}>
        <Col xs={24} md={8}>
          <Card style={{ borderRadius: 12, textAlign: 'center' }}>
            <Avatar size={96} src={profile?.avatar} icon={<UserOutlined />}
              style={{ background: 'linear-gradient(135deg,#722ed1,#eb2f96)', margin: '16px auto', fontWeight: 700, fontSize: 32 }} />
            <h2 style={{ margin: 0 }}>{user?.username}</h2>
            <div style={{ color: '#888', marginTop: 4 }}>{user?.email}</div>
            <Space style={{ marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {user?.role === 'admin' && <Tag color="red" icon={<CrownOutlined />}>管理员</Tag>}
              {user?.role === 'organizer' && <Tag color="purple">活动组织者</Tag>}
              <Tag color="blue">普通用户</Tag>
            </Space>
            <Divider />
            <div style={{ textAlign: 'left' }}>
              <div style={{ marginBottom: 8, fontWeight: 600 }}>🏅 我的徽章</div>
              {badgeDetails.length ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {badgeDetails.map((b: any) => (
                    <Tooltip key={b.id} title={`${b.name} - ${b.description}`}>
                      <span className="badge-chip">
                        <span style={{ fontSize: 16 }}>{b.icon}</span>
                        {b.name}
                      </span>
                    </Tooltip>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#999', fontSize: 13 }}>还没有徽章，快去参加活动吧！</div>
              )}
              {nextBadge && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#666', marginBottom: 4 }}>
                    <span>{nextBadge.icon} 下一徽章：{nextBadge.name}</span>
                    <span>{user?.total_participations}/{nextBadge.requirement}</span>
                  </div>
                  <Progress percent={nextProgress} size="small" showInfo={false} />
                </div>
              )}
            </div>
          </Card>
        </Col>

        <Col xs={24} md={16}>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} sm={6}>
              <Card style={{ borderRadius: 12 }}>
                <Statistic title="累计参加" value={stats?.attended || 0} prefix={<CalendarOutlined />} valueStyle={{ color: '#722ed1' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ borderRadius: 12 }}>
                <Statistic title="报名成功" value={stats?.joined || 0} prefix={<CheckOutlined />} valueStyle={{ color: '#52c41a' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ borderRadius: 12 }}>
                <Statistic title="活动类型" value={stats?.type_diversity || 0} suffix="种" valueStyle={{ color: '#1890ff' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ borderRadius: 12 }}>
                <Statistic title="我的评分均值" value={stats?.avg_rating_given || 0} precision={1} prefix={<StarOutlined />} valueStyle={{ color: '#faad14' }} />
              </Card>
            </Col>
          </Row>

          <Card style={{ borderRadius: 12 }} title="⚙️ 个人资料设置">
            <Form
              form={form}
              layout="vertical"
              onFinish={(v) => updateMut.mutate(v)}
              size="large"
            >
              <Form.Item
                name="avatar"
                label="头像链接"
                tooltip="填写图片URL（可选）"
              >
                <Input placeholder="https://..." />
              </Form.Item>
              <Form.Item name="bio" label="个人简介" tooltip="简单介绍一下自己">
                <TextArea rows={4} placeholder="写点什么..." maxLength={200} showCount />
              </Form.Item>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={updateMut.isPending}>
                保存修改
              </Button>
            </Form>
          </Card>

          <Card style={{ borderRadius: 12, marginTop: 16 }} title="🎯 徽章成就系统">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {BADGE_DEFINITIONS.map((b: any) => {
                const earned = profile?.badges?.includes?.(b.id);
                const progress = Math.min(
                  100,
                  Math.round(((user?.total_participations || 0) / b.requirement) * 100)
                );
                return (
                  <div key={b.id} style={{
                    padding: 16,
                    borderRadius: 12,
                    background: earned ? 'linear-gradient(135deg,#faf5ff,#fff7e6)' : '#f5f5f5',
                    opacity: earned ? 1 : 0.6,
                    border: earned ? '1px solid #e9d8fd' : '1px solid #eee',
                  }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>{b.icon}</div>
                    <div style={{ fontWeight: earned ? 700 : 500 }}>{b.name}</div>
                    <div style={{ fontSize: 12, color: '#666', margin: '4px 0' }}>{b.description}</div>
                    <Progress percent={progress} size="small" showInfo={false} strokeColor={earned ? '#52c41a' : '#d9d9d9'} />
                    <div style={{ fontSize: 11, color: '#999', marginTop: 4 }}>
                      {user?.total_participations || 0} / {b.requirement}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

function CheckOutlined(props: any) {
  return <CrownOutlined {...props} />;
}

function Tooltip(props: any) {
  return <span title={props.title}>{props.children}</span>;
}
