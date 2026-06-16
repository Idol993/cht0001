import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Form, InputNumber, Checkbox, Button, App, Space, Row, Col, Statistic, Tag, Tooltip
} from 'antd';
import {
  SettingOutlined, UserOutlined, TeamOutlined, ClockCircleOutlined,
  SaveOutlined, TrophyOutlined
} from '@ant-design/icons';
import { get, put } from '../../utils/request';
import { BADGE_DEFINITIONS } from '../../types';

export default function AdminConfigPage() {
  const app = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['system-config'],
    queryFn: () => get<any>('/admin/config'),
  });

  useEffect(() => {
    if (data?.data) {
      form.setFieldsValue({
        max_daily_registrations: data.data.max_daily_registrations,
        max_event_capacity: data.data.max_event_capacity,
        late_threshold_minutes: data.data.late_threshold_minutes,
        enabled_badges: data.data.enabled_badges,
      });
    }
  }, [data, form]);

  const saveMut = useMutation({
    mutationFn: (v: any) => put('/admin/config', v),
    onSuccess: (r) => { app.message.success(r.message); qc.invalidateQueries({ queryKey: ['system-config'] }); }
  });

  const config = data?.data;

  return (
    <div className="page-container fade-in">
      <h1 style={{ margin: '0 0 24px', fontSize: 28 }}>
        <SettingOutlined style={{ color: '#722ed1' }} /> 全局规则配置
      </h1>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="每日报名上限" value={config?.max_daily_registrations} suffix="场"
              prefix={<UserOutlined />} valueStyle={{ color: '#722ed1' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="单场人数上限" value={config?.max_event_capacity} suffix="人"
              prefix={<TeamOutlined />} valueStyle={{ color: '#1890ff' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="迟到宽限阈值" value={config?.late_threshold_minutes} suffix="分钟"
              prefix={<ClockCircleOutlined />} valueStyle={{ color: '#faad14' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="启用徽章数" value={config?.enabled_badges?.length || 0} suffix="种"
              prefix={<TrophyOutlined />} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
      </Row>

      <Card
        style={{ borderRadius: 12 }}
        title="📋 平台规则"
        extra={
          <Button type="primary" icon={<SaveOutlined />} onClick={() => form.submit()} loading={saveMut.isPending}>
            保存配置
          </Button>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(v) => saveMut.mutate(v)}
          size="large"
          disabled={isLoading}
          style={{ maxWidth: 640 }}
        >
          <Form.Item
            name="max_daily_registrations"
            label="单用户每日最多报名场数"
            tooltip="限制每个用户每天可以报名的活动数量，防止刷票"
            rules={[{ required: true }]}
          >
            <InputNumber min={1} max={20} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="max_event_capacity"
            label="单场活动人数上限"
            tooltip="限制所有活动的最大容纳人数，创建活动时不能超过此值"
            rules={[{ required: true }]}
          >
            <InputNumber min={2} max={1000} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="late_threshold_minutes"
            label="默认迟到宽限时间（分钟）"
            tooltip="活动开始后多少分钟内仍可签到，超过则视为迟到；再超出后自动标记为缺席"
            rules={[{ required: true }]}
          >
            <InputNumber min={0} max={180} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="enabled_badges"
            label="启用的活动达人徽章"
            tooltip="勾选启用的徽章，用户根据累计参加活动场次自动获得"
          >
            <Checkbox.Group style={{ width: '100%' }}>
              <Space direction="vertical" style={{ width: '100%' }}>
                {BADGE_DEFINITIONS.map(b => (
                  <Checkbox key={b.id} value={b.id} style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
                    <Tooltip title={b.description}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 20 }}>{b.icon}</span>
                        <span style={{ fontWeight: 600 }}>{b.name}</span>
                        <Tag color="blue" style={{ marginLeft: 8 }}>累计参加 {b.requirement} 场</Tag>
                      </div>
                    </Tooltip>
                  </Checkbox>
                ))}
              </Space>
            </Checkbox.Group>
          </Form.Item>
        </Form>
      </Card>

      <Card style={{ borderRadius: 12, marginTop: 24 }} title="💡 配置说明">
        <div style={{ lineHeight: 1.8, color: '#555' }}>
          <p>• <b>每日报名上限：</b>建议设置为 3-5 场，避免用户囤积名额占用公共资源</p>
          <p>• <b>单场人数上限：</b>建议根据场地规模合理设置，线上活动可放宽至 500-1000</p>
          <p>• <b>迟到宽限时间：</b>建议 15-30 分钟，线下活动可适当延长</p>
          <p>• <b>徽章系统：</b>建议启用全部徽章，形成完整的用户成长激励体系</p>
          <p>• 配置修改后将立即生效，无需重启服务</p>
        </div>
      </Card>
    </div>
  );
}
