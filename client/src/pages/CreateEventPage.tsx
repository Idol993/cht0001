import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Form, Input, Select, DatePicker, InputNumber, Button, Card as AntCard, Row, Col,
  Radio, App, Space, Alert
} from 'antd';
import { SaveOutlined, ArrowLeftOutlined, InfoCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { get, post, put } from '../utils/request';
import { EVENT_TYPES, CITIES, Event } from '../types';

const { RangePicker } = DatePicker;
const { TextArea } = Input;

export default function CreateEventPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = AntForm.useForm();
  const isEdit = !!id;

  const { data, isLoading } = useQuery({
    queryKey: ['event-edit', id],
    queryFn: () => get<Event>(`/events/${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    if (data?.data) {
      const e = data.data;
      form.setFieldsValue({
        title: e.title,
        description: e.description,
        type: e.type,
        timeRange: [dayjs(e.start_time), dayjs(e.end_time)],
        city: e.city,
        location: e.location,
        capacity: e.capacity,
        registration_mode: e.registration_mode,
        late_threshold: e.late_threshold,
      });
    }
  }, [data, form]);

  const submitMutation = useMutation({
    mutationFn: (values: any) => {
      const payload = {
        title: values.title,
        description: values.description,
        type: values.type,
        start_time: values.timeRange[0].toISOString(),
        end_time: values.timeRange[1].toISOString(),
        city: values.city,
        location: values.location,
        capacity: values.capacity,
        registration_mode: values.registration_mode,
        late_threshold: values.late_threshold,
      };
      return isEdit ? put<any>(`/events/${id}`, payload) : post<any>('/events', payload);
    },
    onSuccess: (r) => {
      message.success(r.message);
      qc.invalidateQueries({ queryKey: ['events'] });
      qc.invalidateQueries({ queryKey: ['my-organized-events'] });
      const eventId = isEdit ? id : r.data?.id;
      navigate(`/events/${eventId}`);
    },
  });

  const { data: configData } = useQuery({
    queryKey: ['system-config-limit'],
    queryFn: () => get<any>('/admin/config'),
    retry: false,
  });
  const maxCapacity = configData?.data?.max_event_capacity || 200;

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(-1)}
          style={{ marginRight: 16 }}
        />
        <h1 style={{ margin: 0, fontSize: 28 }}>
          {isEdit ? '✏️ 编辑活动' : '✨ 发布新活动'}
        </h1>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <AntCard style={{ borderRadius: 12 }}>
            <AntForm
              form={form}
              layout="vertical"
              onFinish={(v) => submitMutation.mutate(v)}
              initialValues={{
                type: 'tech',
                city: '北京',
                capacity: 30,
                registration_mode: 'free',
                late_threshold: 30,
              }}
              size="large"
              disabled={isLoading && isEdit}
            >
              <AntForm.Item
                name="title"
                label="活动标题"
                rules={[
                  { required: true, message: '请输入活动标题' },
                  { min: 3, max: 100, message: '标题长度3-100字符' },
                ]}
              >
                <Input placeholder="给活动起个吸引人的标题" maxLength={100} showCount />
              </AntForm.Item>

              <AntForm.Item
                name="type"
                label="活动类型"
                rules={[{ required: true, message: '请选择活动类型' }]}
              >
                <Radio.Group>
                  <Space wrap>
                    {EVENT_TYPES.map((t) => (
                      <Radio.Button key={t.value} value={t.value} style={{ padding: '8px 20px' }}>
                        <span style={{ color: t.color }}>●</span> {t.label}
                      </Radio.Button>
                    ))}
                  </Space>
                </Radio.Group>
              </AntForm.Item>

              <AntForm.Item
                name="description"
                label="活动详情"
                rules={[
                  { required: true, message: '请填写活动详情' },
                  { min: 10, message: '至少10个字符' },
                ]}
              >
                <TextArea
                  rows={8}
                  placeholder="详细描述活动内容、流程、亮点等信息..."
                  showCount
                  maxLength={2000}
                />
              </AntForm.Item>
            </AntForm>
          </AntCard>
        </Col>

        <Col xs={24} lg={8}>
          <AntCard style={{ borderRadius: 12, marginBottom: 16 }} title="📅 时间地点">
            <AntForm
              form={form}
              layout="vertical"
              onFinish={(v) => submitMutation.mutate(v)}
              size="large"
              disabled={isLoading && isEdit}
            >
              <AntForm.Item
                name="timeRange"
                label="活动时间"
                rules={[{ required: true, message: '请选择活动时间' }]}
              >
                <RangePicker showTime={{ format: 'HH:mm' }} style={{ width: '100%' }} />
              </AntForm.Item>

              <AntForm.Item
                name="city"
                label="活动城市"
                rules={[{ required: true, message: '请选择城市' }]}
              >
                <Select showSearch options={CITIES.map((c) => ({ value: c, label: c }))} />
              </AntForm.Item>

              <AntForm.Item
                name="location"
                label="详细地址"
                rules={[
                  { required: true, message: '请填写详细地址' },
                  { min: 2, message: '地址不能太短' },
                ]}
              >
                <Input placeholder="具体场地或地址" />
              </AntForm.Item>
            </AntForm>
          </AntCard>

          <AntCard style={{ borderRadius: 12, marginBottom: 16 }} title="👥 报名设置">
            <AntForm
              form={form}
              layout="vertical"
              onFinish={(v) => submitMutation.mutate(v)}
              size="large"
              disabled={isLoading && isEdit}
            >
              <AntForm.Item
                name="capacity"
                label={`人数上限（最大${maxCapacity}）`}
                rules={[
                  { required: true, message: '请填写人数上限' },
                  { type: 'number', min: 1, max: maxCapacity, message: `人数上限应为1-${maxCapacity}` },
                ]}
              >
                <InputNumber style={{ width: '100%' }} min={1} max={maxCapacity} />
              </AntForm.Item>

              <AntForm.Item
                name="registration_mode"
                label="报名模式"
                rules={[{ required: true }]}
              >
                <Radio.Group style={{ width: '100%' }}>
                  <Radio value="free" style={{ display: 'block', marginBottom: 8 }}>
                    <div style={{ fontWeight: 600 }}>🎯 自由模式</div>
                    <div style={{ color: '#888', fontSize: 12, marginLeft: 22 }}>
                      先到先得，报名即锁定名额，满员自动关闭
                    </div>
                  </Radio>
                  <Radio value="audit">
                    <div style={{ fontWeight: 600 }}>📝 审核模式</div>
                    <div style={{ color: '#888', fontSize: 12, marginLeft: 22 }}>
                      报名后需组织者确认，审核通过才算报名成功
                    </div>
                  </Radio>
                </Radio.Group>
              </AntForm.Item>

              <AntForm.Item
                name="late_threshold"
                label="迟到阈值（分钟）"
                rules={[{ required: true }, { type: 'number', min: 0, max: 180 }]}
                tooltip="超过活动开始时间后多少分钟算迟到"
              >
                <InputNumber style={{ width: '100%' }} min={0} max={180} />
              </AntForm.Item>
            </AntForm>
          </AntCard>

          <Alert
            type="info"
            showIcon
            icon={<InfoCircleOutlined />}
            message="提交后活动立即上线，您可在管理页面查看报名情况"
            style={{ marginBottom: 16 }}
          />

          <Button
            type="primary"
            size="large"
            block
            icon={<SaveOutlined />}
            onClick={() => form.submit()}
            loading={submitMutation.isPending}
            style={{ height: 48, fontSize: 16, fontWeight: 600 }}
          >
            {isEdit ? '保存修改' : '发布活动'}
          </Button>
        </Col>
      </Row>
    </div>
  );
}
