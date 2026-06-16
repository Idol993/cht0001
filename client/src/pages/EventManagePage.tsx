import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Tabs, Table, Tag, Button, Modal, Input, Space, Row, Col, Statistic, Progress,
  Avatar, Rate, Image, Empty, Tooltip, App, QRCode, Drawer, Form, Select, message as AntMessage
} from 'antd';
import {
  TeamOutlined, QrcodeOutlined, CheckCircleOutlined, CloseCircleOutlined,
  BarChartOutlined, ExportOutlined, EyeOutlined, CrownOutlined,
  CheckOutlined, StopOutlined, DownloadOutlined, UserOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import { get, post } from '../utils/request';
import { useAuthStore } from '../store/auth';
import { Event, Registration, REG_STATUS_TEXT, REG_STATUS_COLOR, CHECKIN_TEXT, CHECKIN_COLOR, EVENT_TYPES } from '../types';

const { TextArea } = Input;

export default function EventManagePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const app = App.useApp();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { message: antMessage, modal } = app;

  const [qrOpen, setQrOpen] = useState(false);
  const [checkUser, setCheckUser] = useState<any>(null);

  const { data: eventData } = useQuery({
    queryKey: ['event', id],
    queryFn: () => get<Event>(`/events/${id}`),
  });

  const { data: regsData, refetch: refetchRegs } = useQuery({
    queryKey: ['event-regs', id],
    queryFn: () => get<Registration[]>(`/events/${id}/registrations`),
    enabled: !!id,
  });

  const { data: statsData } = useQuery({
    queryKey: ['event-stats', id],
    queryFn: () => get<any>(`/events/${id}/stats`),
    enabled: !!id,
  });

  const { data: feedbackData } = useQuery({
    queryKey: ['event-feedbacks', id],
    queryFn: () => get<any[]>(`/events/${id}/feedbacks`),
    enabled: !!id,
  });

  const { data: qrData } = useQuery({
    queryKey: ['event-qr', id],
    queryFn: () => get<any>(`/events/${id}/qrcode`),
    enabled: qrOpen || undefined,
  });

  const event = eventData?.data;
  const regs = regsData?.data || [];
  const stats = statsData?.data;
  const feedbacks = feedbackData?.data || [];

  const approveMut = useMutation({
    mutationFn: (rid: string) => post(`/registrations/${rid}/approve`),
    onSuccess: () => {
      antMessage.success('已通过');
      refetchRegs();
      qc.invalidateQueries({ queryKey: ['event', id] });
    },
  });

  const rejectMut = useMutation({
    mutationFn: ({ rid, reason }: any) => post(`/registrations/${rid}/reject`, { reason }),
  });

  const checkinMut = useMutation({
    mutationFn: (payload: any) => post('/organizer-checkin', payload),
    onSuccess: (r) => { antMessage.success(r.data?.message || r.message); refetchRegs(); setCheckUser(null);
    }
  });

  const markAbsentMut = useMutation({
    mutationFn: () => post(`/events/${id}/mark-absentees`),
    onSuccess: (r) => antMessage.success(r.message)
  });

  const handleReject = (r: Registration) => {
    let reason = '';
    modal.confirm({
      title: '拒绝报名',
      content: (
        <TextArea rows={3} placeholder="请输入拒绝原因（可选）" onChange={(e) => (reason = e.target.value)} maxLength={200} />
      ),
      onOk: () => rejectMut.mutateAsync({ rid: r.id, reason }),
    });
  };

  const handleExport = async () => {
    const r = await get<any>(`/admin/events/${id}/export`);
    if (r.data) {
      const rows = r.data.registrations.map((x: any) => ({
        用户名: x.username,
        邮箱: x.email,
        报名状态: REG_STATUS_TEXT[x.status as keyof typeof REG_STATUS_TEXT],
        签到状态: CHECKIN_TEXT[x.check_in_status as keyof typeof CHECKIN_TEXT],
        签到时间: x.check_in_time || '',
        评分: x.rating || '',
        反馈: (x.feedback || '').replace(/[\r\n]/g, ' '),
        报名时间: dayjs(x.registered_at).format('YYYY-MM-DD HH:mm'),
      }));
      const csv = [
        Object.keys(rows[0]).join(','),
        ...rows.map((row: any) =>
          Object.values(row).map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
        ),
      ].join('\n');
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${r.data.event_title}-报名清单.csv`;
      a.click();
      URL.revokeObjectURL(url);
      antMessage.success('导出成功');
    }
  };

  const pendingRegs = regs.filter((r: Registration) => r.status === 'pending');
  const approvedRegs = regs.filter((r: Registration) => r.status === 'approved');

  const attendanceChart = stats ? {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: ['45%', '70%'],
      avoidLabelOverlap: false,
      itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
      label: { show: true, formatter: '{b}\n{d}%' },
      data: [
        { value: stats.attendance?.checked_in || 0, name: '准时到场', itemStyle: { color: '#52c41a' } },
        { value: stats.attendance?.late || 0, name: '迟到', itemStyle: { color: '#faad14' } },
        { value: stats.attendance?.absent || 0, name: '缺席', itemStyle: { color: '#ff4d4f' } },
      ].filter((x) => x.value > 0),
    }],
  } : null;

  const statusChart = stats ? {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: ['45%', '70%'],
      itemStyle: { borderRadius: 8 },
      label: { show: true, formatter: '{b}\n{d}%' },
      data: [
        { value: stats.basic?.approved || 0, name: '已通过', itemStyle: { color: '#52c41a' } },
        { value: stats.basic?.pending || 0, name: '待审核', itemStyle: { color: '#faad14' } },
        { value: stats.basic?.rejected || 0, name: '已拒绝', itemStyle: { color: '#ff4d4f' } },
        { value: stats.basic?.cancelled || 0, name: '已取消', itemStyle: { color: '#999' } },
      ].filter((x) => x.value > 0),
    }],
  } : null;

  if (!event) return <div className="page-container">加载中...</div>;

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>🎛️ 活动管理</h1>
          <div style={{ color: '#888', marginTop: 4 }}>
            <Link to={`/events/${id}`} style={{ color: '#722ed1' }}>{event.title}</Link>
            <Tag style={{ marginLeft: 8 }}>{EVENT_TYPES.find(t => t.value === event.type)?.label}</Tag>
          </div>
        </div>
        <Space wrap>
          <Button icon={<QrcodeOutlined />} onClick={() => setQrOpen(true)}>签到二维码</Button>
          <Button icon={<ExportOutlined />} onClick={handleExport}>导出报名清单</Button>
          <Link to={`/events/${id}/edit`}><Button icon={<EyeOutlined />}>编辑活动</Button></Link>
        </Space>
      </div>

      {stats && (
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={12} md={6}>
            <Card style={{ borderRadius: 12 }}>
              <Statistic title="报名转化率"
                value={Math.round((stats.conversion_rate || 0) * 100)}
                precision={0}
                suffix="%"
                valueStyle={{ color: '#722ed1' }}
                prefix={<BarChartOutlined />} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card style={{ borderRadius: 12 }}>
              <Statistic title="到场率"
                value={Math.round((stats.attendance?.attendance_rate || 0) * 100)}
                precision={0}
                suffix="%"
                valueStyle={{ color: '#52c41a' }}
                prefix={<CheckCircleOutlined />} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card style={{ borderRadius: 12 }}>
              <Statistic title="满意度评分"
                value={stats.satisfaction?.avg_rating || 0}
                precision={1}
                valueStyle={{ color: '#faad14' }}
                prefix={<CrownOutlined />} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card style={{ borderRadius: 12 }}>
              <Statistic title="报名人数 / 上限"
                value={`${stats.basic?.approved || 0}`}
                suffix={`/ ${stats.basic?.capacity}`}
                valueStyle={{ color: '#1890ff' }}
                prefix={<TeamOutlined />} />
            </Card>
          </Col>
        </Row>
      )}

      <Card style={{ borderRadius: 12, marginBottom: 24 }}>
        <Tabs
          items={[
            {
              key: 'pending',
              label: `⏳ 待审核 (${pendingRegs.length})`,
              children: pendingRegs.length ? (
                <Table
                  rowKey="id"
                  columns={[
                    { title: '用户', render: (_: any, r: any) => (
                      <Space>
                        <Avatar src={r.avatar} icon={<UserOutlined />} />
                        <div>
                          <div style={{ fontWeight: 600 }}>{r.username}</div>
                          <div style={{ color: '#999', fontSize: 12 }}>{r.email}</div>
                        </div>
                      </Space>
                    )},
                    { title: '报名时间', dataIndex: 'registered_at', width: 160,
                      render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm') },
                    {
                      title: '操作', width: 140,
                      render: (_: any, r: Registration) => (
                        <Space>
                          <Button type="primary" size="small" icon={<CheckOutlined />}
                            loading={approveMut.variables === r.id as any}
                            onClick={() => approveMut.mutate(r.id)}>通过</Button>
                          <Button danger size="small" icon={<StopOutlined />}
                            onClick={() => handleReject(r)}>拒绝</Button>
                        </Space>
                      )
                    }
                  ]}
                  dataSource={pendingRegs}
                  pagination={{ pageSize: 8 }}
                />
              ) : <Empty description="暂无待审核报名" />
            },
            {
              key: 'approved',
              label: `✅ 已通过 (${approvedRegs.length})`,
              children: approvedRegs.length ? (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="primary"
                      icon={<StopOutlined />}
                      onClick={() => modal.confirm({
                        title: '确认标记未签到者为缺席？',
                        onOk: () => markAbsentMut.mutate()
                      })}
                    >
                      标记缺席
                    </Button>
                  </div>
                  <Table
                    rowKey="id"
                    columns={[
                      { title: '用户', render: (_: any, r: any) => (
                        <Space>
                          <Avatar src={r.avatar} icon={<UserOutlined />} />
                          <div>
                            <div style={{ fontWeight: 600 }}>{r.username}</div>
                            <div style={{ color: '#999', fontSize: 12 }}>{r.email}</div>
                          </div>
                        </Space>
                      )},
                      { title: '签到状态', dataIndex: 'check_in_status', width: 120,
                        render: (s: any) => <Tag color={CHECKIN_COLOR[s] as any}>{CHECKIN_TEXT[s]}</Tag> },
                      { title: '签到时间', dataIndex: 'check_in_time', width: 160,
                        render: (t: string | null) => t ? dayjs(t).format('MM-DD HH:mm') : '-' },
                      { title: '评分', dataIndex: 'rating', width: 110,
                        render: (r: number | null) => r ? <Rate disabled value={r} style={{ fontSize: 14 }} /> : '-' },
                      {
                        title: '操作', width: 100,
                        render: (_: any, r: Registration) => (
                          <Button size="small" icon={<CheckCircleOutlined />}
                            onClick={() => setCheckUser(r)}>
                            核销签到
                          </Button>
                        )
                      }
                    ]}
                    dataSource={approvedRegs}
                    pagination={{ pageSize: 10 }}
                  />
                </div>
              ) : <Empty description="暂无通过的报名" />
            },
            {
              key: 'stats',
              label: '📊 数据统计',
              children: stats ? (
                <div>
                  <Row gutter={[24, 24]} style={{ marginTop: 16 }}>
                    <Col xs={24} md={12}>
                      <Card title="报名状态分布">
                        {statusChart && statusChart.series[0].data.length ? (
                          <ReactECharts option={statusChart} style={{ height: 280 }} />
                        ) : <Empty description="暂无数据" style={{ padding: 40 }} />}
                      </Card>
                    </Col>
                    <Col xs={24} md={12}>
                      <Card title="到场情况">
                        {attendanceChart && attendanceChart.series[0].data.length ? (
                          <ReactECharts option={attendanceChart} style={{ height: 280 }} />
                        ) : <Empty description="活动结束后统计" style={{ padding: 40 }} />}
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Card title="参与者反馈">
                        {feedbacks.length ? (
                          <div style={{ display: 'grid', gap: 12 }}>
                            {feedbacks.map((f: any, i: number) => (
                              <Card key={i} size="small" style={{ background: '#fafafa', borderRadius: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                                  <Space>
                                    <Avatar src={f.avatar} />
                                    <span style={{ fontWeight: 600 }}>{f.username}</span>
                                    <Rate disabled value={f.rating} style={{ fontSize: 14 }} />
                                  </Space>
                                  <span style={{ color: '#999', fontSize: 12 }}>
                                    {dayjs(f.feedback_submitted_at).format('MM-DD HH:mm')}
                                  </span>
                                </div>
                                <div style={{ color: '#444', lineHeight: 1.6 }}>{f.feedback}</div>
                              </Card>
                            ))}
                          </div>
                        ) : <Empty description="暂无反馈" />}
                      </Card>
                    </Col>
                    </Row>
                  </div>
                ) : <Empty />
            },
          ]}
        />
      </Card>

      <Modal
        title="📱 活动签到二维码"
        open={qrOpen}
        onCancel={() => setQrOpen(false)}
        footer={null}
        width={420}
      >
        {qrData?.data ? (
          <div style={{ textAlign: 'center' }}>
          <div style={{ marginBottom: 16 }}>
            <QRCode
              value={qrData.data.raw_url}
              size={260}
              style={{ margin: '0 auto' }}
            />
          </div>
          <div style={{ color: '#666', marginBottom: 8 }}>
            参与者打开活动页面，点击"扫码签到"即可使用
          </div>
          <div style={{ fontSize: 12, color: '#999', background: '#f5f5f5', padding: 8, borderRadius: 6, fontFamily: 'monospace' }}>
            签到密钥：{qrData.data.secret}
          </div>
        </div>
        ) : <div style={{ textAlign: 'center', padding: 40 }}>加载中...</div>}
      </Modal>

      <Modal
        title="核销签到"
        open={!!checkUser}
        onCancel={() => setCheckUser(null)}
        footer={[
          <Button onClick={() => setCheckUser(null)}>取消</Button>,
          <Button type="primary"
            loading={checkinMut.isPending}
            onClick={() => checkinMut.mutate({
              event_id: id,
              user_id: checkUser?.user_id,
              secret: event.qr_code_secret
            })}>
            确认核销
          </Button>
        ]}
      >
        {checkUser && (
          <div style={{ textAlign: 'center', padding: 16 }}>
            <Avatar size={64} src={checkUser.avatar} icon={<UserOutlined />} style={{ background: '#722ed1', marginBottom: 12 }} />
            <div style={{ fontSize: 18, fontWeight: 600 }}>{checkUser.username}</div>
            <div style={{ color: '#999' }}>{checkUser.email}</div>
            <div style={{ marginTop: 8 }}>
              <Tag color={CHECKIN_COLOR[checkUser.check_in_status] as any}>
                当前：{CHECKIN_TEXT[checkUser.check_in_status]}
              </Tag>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
