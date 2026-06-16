import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Table, Tag, Button, Input, Select, Modal, App, Space, Progress,
  Avatar, Tooltip
} from 'antd';
import {
  SearchOutlined, CalendarOutlined, EyeOutlined, DeleteOutlined,
  CheckCircleOutlined, WarningOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { get, post } from '../../utils/request';
import { EVENT_TYPES, STATUS_COLOR, STATUS_TEXT } from '../../types';

export default function AdminEventsPage() {
  const app = App.useApp();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [city, setCity] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['admin-events', page, keyword, city, statusFilter],
    queryFn: () => get<any[]>('/admin/events', { page, page_size: pageSize, keyword, city, status: statusFilter }),
  });

  const takeDownMut = useMutation({
    mutationFn: ({ id, reason }: any) => post<any>(`/admin/events/${id}/take-down`, { reason }),
    onSuccess: (r) => { app.message.success(r.message); qc.invalidateQueries({ queryKey: ['admin-events'] }); }
  });

  const events = data?.data || [];
  const pagination = data?.pagination;

  const handleTakeDown = (e: any) => {
    let reason = '';
    Modal.confirm({
      title: (
        <span style={{ color: '#f5222d' }}>
          <WarningOutlined /> 确认下架此活动？
        </span>
      ),
      content: (
        <div>
          <p>活动：<b>{e.title}</b></p>
          <Input.TextArea
            rows={3}
            placeholder="请输入下架原因（将通知所有已报名用户）"
            onChange={ev => (reason = ev.target.value)}
            maxLength={200}
            style={{ marginTop: 8 }}
          />
        </div>
      ),
      okButtonProps: { danger: true },
      okText: '确认下架',
      onOk: () => takeDownMut.mutate({ id: e.id, reason }),
    });
  };

  const columns = [
    {
      title: '活动',
      dataIndex: 'title',
      render: (_: any, e: any) => (
        <Space>
          <div style={{
            width: 44, height: 44, borderRadius: 8,
            background: (EVENT_TYPES.find(t => t.value === e.type)?.color || '#999') + '20',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: EVENT_TYPES.find(t => t.value === e.type)?.color,
            fontSize: 18, flexShrink: 0,
          }}>
            {(EVENT_TYPES.find(t => t.value === e.type)?.label || '其')[0]}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {e.title}
            </div>
            <div style={{ color: '#999', fontSize: 12 }}>
              组织者：{e.organizer_name}
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 100,
      render: (t: string) => {
        const ti = EVENT_TYPES.find(x => x.value === t);
        return <Tag color={ti?.color} style={{ fontSize: 12 }}>{ti?.label}</Tag>;
      },
    },
    {
      title: '城市',
      dataIndex: 'city',
      width: 80,
    },
    {
      title: '开始时间',
      dataIndex: 'start_time',
      width: 150,
      render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '人数 / 容量',
      width: 160,
      render: (_: any, e: any) => {
        const pct = e.capacity ? Math.round(((e as any).approved_count || 0) / e.capacity * 100) : 0;
        return (
          <div style={{ width: 140 }}>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>
              {(e as any).approved_count || 0} / {e.capacity}
            </div>
            <Progress percent={pct} size="small" strokeColor={pct >= 100 ? '#f5222d' : '#722ed1'} />
          </div>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (s: any) => <Tag color={STATUS_COLOR[s] as any} style={{ fontSize: 12 }}>{STATUS_TEXT[s]}</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: any, e: any) => (
        <Space size="small">
          <Link to={`/events/${e.id}`}>
            <Button type="link" size="small" icon={<EyeOutlined />}>查看</Button>
          </Link>
          {e.status !== 'taken_down' && (
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => handleTakeDown(e)}
            >
              下架
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="page-container fade-in">
      <h1 style={{ margin: '0 0 24px', fontSize: 28 }}>🎪 活动管理</h1>

      <Card style={{ borderRadius: 12, marginBottom: 16 }}>
        <Space wrap>
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索活动关键词"
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
            style={{ width: 260 }}
            allowClear
          />
          <Input
            placeholder="城市"
            value={city}
            onChange={e => setCity(e.target.value)}
            style={{ width: 160 }}
            allowClear
          />
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 140 }}
            options={[
              { value: 'all', label: '全部状态' },
              { value: 'open', label: '报名中' },
              { value: 'started', label: '进行中' },
              { value: 'closed', label: '已满员' },
              { value: 'ended', label: '已结束' },
              { value: 'taken_down', label: '已下架' },
            ]}
          />
          <Button type="primary" onClick={() => refetch()}>查询</Button>
        </Space>
      </Card>

      <Card style={{ borderRadius: 12 }}>
        <Table
          columns={columns as any}
          dataSource={events}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: pagination?.page || 1,
            pageSize: pagination?.page_size || 20,
            total: pagination?.total || 0,
            onChange: (p) => setPage(p),
            showSizeChanger: false,
            showQuickJumper: true,
          }}
        />
      </Card>
    </div>
  );
}
