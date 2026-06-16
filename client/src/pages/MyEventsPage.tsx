import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Card, Table, Tag, Button, Row, Col, Statistic, Empty, Progress, Space, Tooltip
} from 'antd';
import {
  PlusOutlined, EyeOutlined, SettingOutlined, CalendarOutlined,
  UserOutlined, TeamOutlined, StarOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { get } from '../utils/request';
import { Event, EVENT_TYPES, STATUS_COLOR, STATUS_TEXT } from '../types';

export default function MyEventsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-organized-events'],
    queryFn: () => get<Event[]>('/events/my-organized'),
  });

  const events = data?.data || [];
  const typeInfo = (t: string) => EVENT_TYPES.find((e) => e.value === t) || EVENT_TYPES[7];

  const stats = {
    total: events.length,
    open: events.filter((e) => e.status === 'open').length,
    running: events.filter((e) => e.status === 'started').length,
    ended: events.filter((e) => e.status === 'ended').length,
    totalParticipants: events.reduce((s, e) => s + e.approved_count, 0),
  };

  const columns = [
    {
      title: '活动',
      dataIndex: 'title',
      render: (_: any, e: Event) => (
        <Link to={`/events/${e.id}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 52, height: 52, borderRadius: 10,
              background: typeInfo(e.type).color + '20',
              color: typeInfo(e.type).color,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 24, flexShrink: 0,
            }}>
              {typeInfo(e.type).label[0]}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#333', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {e.title}
              </div>
              <div style={{ color: '#999', fontSize: 12 }}>
                <CalendarOutlined /> {dayjs(e.start_time).format('YYYY-MM-DD HH:mm')}
              </div>
            </div>
          </div>
        </Link>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 100,
      render: (t: string) => {
        const ti = typeInfo(t);
        return <Tag color={ti.color} style={{ fontSize: 13 }}>{ti.label}</Tag>;
      },
    },
    {
      title: '报名进度',
      dataIndex: 'approved_count',
      width: 180,
      render: (_: any, e: Event) => {
        const p = Math.round((e.approved_count / e.capacity) * 100);
        return (
          <div style={{ width: 140 }}>
            <Progress percent={p} size="small"
              strokeColor={p >= 100 ? '#f5222d' : '#722ed1'} />
            <div style={{ fontSize: 12, color: '#888', textAlign: 'center' }}>
              {e.approved_count} / {e.capacity}
            </div>
          </div>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (s: any) => <Tag color={STATUS_COLOR[s] as any} style={{ fontSize: 13 }}>{STATUS_TEXT[s]}</Tag>,
    },
    {
      title: '报名模式',
      dataIndex: 'registration_mode',
      width: 100,
      render: (m: string) => m === 'free' ? <Tag color="blue">自由模式</Tag> : <Tag color="purple">审核模式</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_: any, e: Event) => (
        <Space size="small">
          <Link to={`/events/${e.id}`}>
            <Button type="link" icon={<EyeOutlined />} size="small">查看</Button>
          </Link>
          <Link to={`/events/${e.id}/manage`}>
            <Button type="link" icon={<SettingOutlined />} size="small">管理</Button>
          </Link>
        </Space>
      ),
    },
  ];

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>🎪 我发布的活动</h1>
        <Link to="/events/new">
          <Button type="primary" size="large" icon={<PlusOutlined />}>发布新活动</Button>
        </Link>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="总活动数" value={stats.total} prefix={<CalendarOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="报名中" value={stats.open} valueStyle={{ color: '#52c41a' }} prefix={<UserOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="进行中" value={stats.running} valueStyle={{ color: '#1890ff' }} prefix={<TeamOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="总参与人次" value={stats.totalParticipants} valueStyle={{ color: '#722ed1' }} prefix={<StarOutlined />} />
          </Card>
        </Col>
      </Row>

      <Card style={{ borderRadius: 12 }}>
        {events.length ? (
          <Table
            columns={columns}
            dataSource={events}
            rowKey="id"
            loading={isLoading}
            pagination={{ pageSize: 10, showSizeChanger: false }}
          />
        ) : (
          <Empty
            description={
              <div style={{ padding: 24 }}>
                <p style={{ marginBottom: 16 }}>还没有发布过活动</p>
                <Link to="/events/new">
                  <Button type="primary" icon={<PlusOutlined />}>立即发布</Button>
                </Link>
              </div>
            }
          />
        )}
      </Card>
    </div>
  );
}
