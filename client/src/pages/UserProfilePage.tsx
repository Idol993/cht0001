import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, Avatar, Row, Col, Statistic, Tag, Progress, Empty } from 'antd';
import { UserOutlined, CalendarOutlined, CheckCircleOutlined, StarOutlined, CrownOutlined } from '@ant-design/icons';
import { get } from '../utils/request';
import { BADGE_DEFINITIONS } from '../types';

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['user-public', id],
    queryFn: () => get<any>(`/users/${id}/profile`),
  });

  const profile = data?.data?.profile;
  const stats = data?.data?.stats;
  const badgeDetails = data?.data?.badge_details || [];

  if (isLoading) return <div className="page-container">加载中...</div>;
  if (!profile) return <div className="page-container"><Card>用户不存在</Card></div>;

  return (
    <div className="page-container fade-in">
      <Card style={{ borderRadius: 12, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <Avatar size={100} src={profile.avatar} icon={<UserOutlined />} style={{ fontWeight: 700, fontSize: 36, background: 'linear-gradient(135deg,#722ed1,#eb2f96)' }} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <h1 style={{ margin: 0, fontSize: 28 }}>{profile.username}</h1>
            <div style={{ color: '#888', marginTop: 4 }}>
              <Tag color={profile.role === 'admin' ? 'red' : profile.role === 'organizer' ? 'purple' : 'blue'}>
                {profile.role === 'admin' ? '管理员' : profile.role === 'organizer' ? '活动组织者' : '普通用户'}
              </Tag>
              <Tag>注册于 {profile.created_at?.slice(0, 10)}</Tag>
            </div>
            {profile.bio && <div style={{ marginTop: 8, color: '#555' }}>{profile.bio}</div>}
          </div>
        </div>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="参加活动" value={stats?.attended || 0} valueStyle={{ color: '#722ed1' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="报名成功" value={stats?.joined || 0} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="组织活动" value={stats?.organized || 0} valueStyle={{ color: '#1890ff' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="平均评分" value={stats?.avg_rating_given || 0} precision={1} valueStyle={{ color: '#faad14' }} />
          </Card>
        </Col>
      </Row>

      <Card style={{ borderRadius: 12 }} title="🏅 获得的徽章">
        {badgeDetails.length ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {badgeDetails.map((b: any) => (
            <div key={b.id} className="badge-chip" style={{ padding: '10px 20px', fontSize: 14 }}>
              <span style={{ fontSize: 22, marginRight: 6 }}>{b.icon}</span>
              <span style={{ fontWeight: 600 }}>{b.name}</span>
            </div>
          ))}
          </div>
        ) : (
          <Empty description="该用户还没有获得徽章" />
        )}
      </Card>
    </div>
  );
}
