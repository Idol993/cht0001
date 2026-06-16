import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Tabs, Table, Tag, Button, Modal, Input, Space, Row, Col, Statistic, Progress,
  Avatar, Rate, Image, Empty, Tooltip, App, QRCode, Drawer, Form, Select, Checkbox, List, Typography, Alert
} from 'antd';
import {
  TeamOutlined, QrcodeOutlined, CheckCircleOutlined, CloseCircleOutlined,
  BarChartOutlined, ExportOutlined, EyeOutlined, CrownOutlined,
  CheckOutlined, StopOutlined, DownloadOutlined, UserOutlined, BellOutlined, SendOutlined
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
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announceForm] = Form.useForm();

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

  const { data: announcementsData, refetch: refetchAnnouncements } = useQuery({
    queryKey: ['event-announcements', id],
    queryFn: () => get<any[]>(`/events/${id}/announcements`),
    enabled: !!id,
  });

  const announceMut = useMutation({
    mutationFn: (payload: any) => post(`/events/${id}/announce`, payload),
    onSuccess: (r) => {
      antMessage.success(r.message);
      refetchAnnouncements();
      setAnnounceOpen(false);
      announceForm.resetFields();
    },
  });

  const batchApproveMut = useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map((rid) => post(`/registrations/${rid}/approve`))),
    onSuccess: () => {
      antMessage.success(`已通过 ${selectedRowKeys.length} 位报名者`);
      setSelectedRowKeys([]);
      refetchRegs();
      qc.invalidateQueries({ queryKey: ['event', id] });
    },
  });

  const batchRejectMut = useMutation({
    mutationFn: ({ ids, reason }: { ids: string[]; reason: string }) =>
      Promise.all(ids.map((rid) => post(`/registrations/${rid}/reject`, { reason }))),
    onSuccess: () => {
      antMessage.success(`已拒绝 ${selectedRowKeys.length} 位报名者`);
      setSelectedRowKeys([]);
      refetchRegs();
    },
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

  const handleBatchReject = () => {
    if (selectedRowKeys.length === 0) return;
    let reason = '';
    modal.confirm({
      title: `批量拒绝 ${selectedRowKeys.length} 位报名者`,
      content: (
        <TextArea rows={3} placeholder="请输入拒绝原因（可选）" onChange={(e) => (reason = e.target.value)} maxLength={200} />
      ),
      onOk: () => batchRejectMut.mutate({ ids: selectedRowKeys as string[], reason }),
    });
  };

  const handleExport = async () => {
    const r = await get<any>(`/events/${id}/export-summary`);
    if (r.data) {
      const { summary, registrations } = r.data;
      const typeLabels: Record<string, string> = {};
      EVENT_TYPES.forEach((t: any) => { typeLabels[t.value] = t.label; });

      const summaryLines: string[][] = [
        ['======= 活动复盘汇总 ======='],
        ['活动标题', summary.event_title],
        ['活动类型', typeLabels[summary.event_type] || summary.event_type],
        ['活动城市', summary.event_city],
        ['活动地点', summary.event_location],
        ['开始时间', dayjs(summary.start_time).format('YYYY-MM-DD HH:mm')],
        ['结束时间', dayjs(summary.end_time).format('YYYY-MM-DD HH:mm')],
        ['人数上限', summary.capacity],
        ['报名模式', summary.registration_mode === 'free' ? '自由模式' : '审核模式'],
        [''],
        ['报名总人数', summary.total_registrations],
        ['通过人数', summary.approved_count],
        ['报名转化率', `${Math.round(summary.conversion_rate * 100)}%`],
        ['准时到场', summary.checked_in_count - summary.late_count],
        ['迟到人数', summary.late_count],
        ['缺席人数', summary.absent_count],
        ['到场率', `${Math.round(summary.attendance_rate * 100)}%`],
        ['平均评分', summary.avg_rating ? summary.avg_rating.toFixed(1) : '未评分'],
        ['满意度（≥4分）', summary.feedback_count ? `${Math.round(summary.satisfaction_rate * 100)}%` : 'N/A'],
        ['反馈人数', summary.feedback_count],
        [''],
        ['======= 参与者明细 ======='],
      ];

      const detailHeaders = [
        '用户名', '邮箱', '报名状态', '签到状态', '迟到分钟数',
        '签到时间', '评分', '反馈', '反馈时间', '报名时间', '拒绝原因'
      ];
      const detailRows = registrations.map((x: any) => [
        x.username,
        x.email,
        REG_STATUS_TEXT[x.status as keyof typeof REG_STATUS_TEXT] || x.status,
        CHECKIN_TEXT[x.check_in_status as keyof typeof CHECKIN_TEXT] || x.check_in_status,
        x.late_minutes != null ? x.late_minutes : '',
        x.check_in_time ? dayjs(x.check_in_time).format('YYYY-MM-DD HH:mm') : '',
        x.rating || '',
        (x.feedback || '').replace(/[\r\n,]/g, ' '),
        x.feedback_submitted_at ? dayjs(x.feedback_submitted_at).format('YYYY-MM-DD HH:mm') : '',
        dayjs(x.registered_at).format('YYYY-MM-DD HH:mm'),
        x.reject_reason || '',
      ]);

      const escapeCsv = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [
        ...summaryLines.map((row) => row.map(escapeCsv).join(',')),
        detailHeaders.map(escapeCsv).join(','),
        ...detailRows.map((row: any) => row.map(escapeCsv).join(',')),
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${summary.event_title}-活动复盘数据.csv`;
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
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ color: '#666' }}>
                      已选 <b>{selectedRowKeys.length}</b> 人
                    </div>
                    <Space>
                      <Button
                        type="primary"
                        icon={<CheckOutlined />}
                        disabled={selectedRowKeys.length === 0}
                        loading={batchApproveMut.isPending}
                        onClick={() => batchApproveMut.mutate(selectedRowKeys as string[])}
                      >
                        批量通过
                      </Button>
                      <Button
                        danger
                        icon={<StopOutlined />}
                        disabled={selectedRowKeys.length === 0}
                        loading={batchRejectMut.isPending}
                        onClick={handleBatchReject}
                      >
                        批量拒绝
                      </Button>
                    </Space>
                  </div>
                  <Table
                    rowKey="id"
                    rowSelection={{
                      selectedRowKeys,
                      onChange: setSelectedRowKeys,
                    }}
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
              </div>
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
            {
              key: 'announcements',
              label: '📢 活动公告',
              children: (
                <div style={{ marginTop: 8 }}>
                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ color: '#666' }}>
                      公告会推送给所有已通过报名的参与者（已通过 {approvedRegs.length} 人）
                    </div>
                    <Button type="primary" icon={<SendOutlined />} onClick={() => setAnnounceOpen(true)}>
                      发布新公告
                    </Button>
                  </div>
                  {announcementsData?.data && announcementsData.data.length > 0 ? (
                    <List
                      itemLayout="vertical"
                      dataSource={announcementsData.data}
                      renderItem={(item: any) => (
                        <List.Item style={{ padding: '16px 0', borderBottom: '1px solid #f0f0f0' }}>
                          <List.Item.Meta
                            avatar={<BellOutlined style={{ fontSize: 24, color: '#722ed1' }} />}
                            title={
                              <Space>
                                <span style={{ fontWeight: 600, fontSize: 16 }}>{item.title}</span>
                                <Tag color="blue">已发送 {item.sent_count} 人</Tag>
                                <span style={{ color: '#999', fontSize: 12 }}>
                                  {dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}
                                </span>
                              </Space>
                            }
                            description={
                              <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginTop: 8, color: '#444' }}>
                                {item.content}
                              </Typography.Paragraph>
                            }
                          />
                        </List.Item>
                      )}
                    />
                  ) : (
                    <Empty description="暂无公告记录" />
                  )}
                </div>
              )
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
              secret: event?.qr_code_secret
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
      <Modal
        title="发布活动公告"
        open={announceOpen}
        onCancel={() => setAnnounceOpen(false)}
        footer={[
          <Button onClick={() => setAnnounceOpen(false)}>取消</Button>,
          <Button type="primary" icon={<SendOutlined />}
            loading={announceMut.isPending}
            onClick={() => announceForm.submit()}>
            发送公告
          </Button>
        ]}
        width={560}
      >
        <Form
          form={announceForm}
          layout="vertical"
          onFinish={(v) => announceMut.mutate(v)}
          initialValues={{ title: `活动公告：${event?.title || ''}` }}
        >
          <Form.Item name="title" label="公告标题" rules={[{ required: true, message: '请输入标题' }, { max: 100 }]}>
            <Input placeholder="简短描述公告主题" maxLength={100} />
          </Form.Item>
          <Form.Item name="content" label="公告内容" rules={[{ required: true, message: '请输入公告内容' }, { min: 1, max: 2000 }]}>
            <TextArea rows={6} placeholder="输入要通知所有参与者的内容..." maxLength={2000} showCount />
          </Form.Item>
          <Alert type="info" showIcon message={`公告将发送给当前已通过报名的 ${approvedRegs.length} 位参与者`} />
        </Form>
      </Modal>
    </div>
  );
}
