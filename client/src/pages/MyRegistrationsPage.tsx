import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Card, Table, Tag, Button, Tabs, Space, Tooltip, Avatar, Rate, Empty, Row, Col, Statistic
} from 'antd';
import {
  CalendarOutlined, EnvironmentOutlined, EyeOutlined, CheckCircleOutlined,
  ClockCircleOutlined, StopOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { get } from '../utils/request';
import {
  Registration, REG_STATUS_TEXT, REG_STATUS_COLOR,
  CHECKIN_TEXT, CHECKIN_COLOR, EVENT_TYPES
} from '../types';

export default function MyRegistrationsPage() {
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['my-registrations'],
    queryFn: () => get<Registration[]>('/my-registrations'),
  });

  const regs = data?.data || [];
  const typeInfo = (t: string) => EVENT_TYPES.find((e) => e.value === t) || EVENT_TYPES[7];

  const stats = {
    total: regs.length,
    approved: regs.filter((r) => r.status === 'approved').length,
    attended: regs.filter((r) => ['checked_in', 'late'].includes(r.check_in_status)).length,
    pending: regs.filter((r) => r.status === 'pending').length,
  };

  const columns = [
    {
      title: '活动信息',
      dataIndex: 'event_title',
      render: (_: any, r: Registration) => (
        <Link to={`/events/${r.event_id}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 48, height: 48, borderRadius: 10,
              background: typeInfo(r.event_type!).color + '20',
              color: typeInfo(r.event_type!).color,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 22, flexShrink: 0,
            }}>
              {typeInfo(r.event_type!).label[0]}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#333' }}>{r.event_title}</div>
              <div style={{ color: '#999', fontSize: 12 }}>
                <CalendarOutlined /> {dayjs(r.start_time as any).format('MM-DD HH:mm')} · {r.city as any}
              </div>
            </div>
          </div>
        </Link>
      ),
    },
    {
      title: '报名状态',
      dataIndex: 'status',
      width: 220,
      render: (s: any, r: Registration) => (
        <div>
          <Tag color={REG_STATUS_COLOR[s] as any} style={{ fontSize: 13 }}>{REG_STATUS_TEXT[s]}</Tag>
          {s === 'rejected' && r.reject_reason && (
            <div style={{ marginTop: 4, fontSize: 12, color: '#ff4d4f', paddingLeft: 4 }}>
              <StopOutlined /> 原因：{r.reject_reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: '签到状态',
      dataIndex: 'check_in_status',
      width: 110,
      render: (s: any) => <Tag color={CHECKIN_COLOR[s] as any} style={{ fontSize: 13 }}>{CHECKIN_TEXT[s]}</Tag>,
    },
    {
      title: '我的评分',
      dataIndex: 'rating',
      width: 130,
      render: (r: number | null) => r ? <Rate disabled value={r} style={{ fontSize: 14 }} /> : <span style={{ color: '#bbb' }}>未评价</span>,
    },
    {
      title: '报名时间',
      dataIndex: 'registered_at',
      width: 160,
      render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, r: Registration) => (
        <Link to={`/events/${r.event_id}`}>
          <Button type="link" icon={<EyeOutlined />}>查看</Button>
        </Link>
      ),
    },
  ];

  const pendingList = regs.filter((r) => r.status === 'pending');
  const approvedList = regs.filter((r) => r.status === 'approved');
  const historyList = regs.filter((r) => ['rejected', 'cancelled'].includes(r.status));

  return (
    <div className="page-container fade-in">
      <h1 style={{ margin: '0 0 24px', fontSize: 28 }}>📝 我的报名</h1>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="总报名数" value={stats.total} prefix={<CalendarOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="审核中" value={stats.pending} valueStyle={{ color: '#faad14' }} prefix={<ClockCircleOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="已通过" value={stats.approved} valueStyle={{ color: '#52c41a' }} prefix={<CheckCircleOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="已参加" value={stats.attended} valueStyle={{ color: '#722ed1' }} prefix={<StopOutlined />} />
          </Card>
        </Col>
      </Row>

      <Card style={{ borderRadius: 12 }}>
        <Tabs
          items={[
            {
              key: 'approved',
              label: `✅ 已通过 (${approvedList.length})`,
              children: approvedList.length ? (
                <Table
                  columns={columns}
                  dataSource={approvedList}
                  rowKey="id"
                  loading={isLoading}
                  pagination={{ pageSize: 10, showSizeChanger: false }}
                />
              ) : <Empty description="暂无通过的报名" />,
            },
            {
              key: 'pending',
              label: `⏳ 审核中 (${pendingList.length})`,
              children: pendingList.length ? (
                <Table
                  columns={columns}
                  dataSource={pendingList}
                  rowKey="id"
                  loading={isLoading}
                  pagination={{ pageSize: 10 }}
                />
              ) : <Empty description="暂无待审核的报名" />,
            },
            {
              key: 'history',
              label: `📦 历史记录 (${historyList.length})`,
              children: historyList.length ? (
                <Table
                  columns={columns}
                  dataSource={historyList}
                  rowKey="id"
                  loading={isLoading}
                  pagination={{ pageSize: 10 }}
                />
              ) : <Empty description="暂无历史记录" />,
            },
            {
              key: 'all',
              label: '📋 全部',
              children: regs.length ? (
                <Table
                  columns={columns}
                  dataSource={regs}
                  rowKey="id"
                  loading={isLoading}
                  pagination={{ pageSize: 10, showSizeChanger: false }}
                />
              ) : <Empty description="还没有报名过任何活动" />,
            },
          ]}
        />
      </Card>
    </div>
  );
}
