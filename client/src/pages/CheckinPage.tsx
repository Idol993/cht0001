import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Card, Button, Result, Spin, Tag, App, Space, Descriptions } from 'antd';
import {
  CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined,
  ExclamationCircleOutlined, LoginOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { get, post } from '../utils/request';
import { useAuthStore } from '../store/auth';
import { Event } from '../types';

export default function CheckinPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const secret = searchParams.get('secret') || '';
  const { message } = App.useApp();
  const { isLoggedIn, user } = useAuthStore();

  const [eventData, setEventData] = useState<Event | null>(null);
  const [checkinResult, setCheckinResult] = useState<any>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!id) return;
    get<Event>(`/events/${id}`)
      .then((r) => {
        setEventData(r.data ?? null);
      })
      .catch(() => {
        setLoadError('活动不存在');
      })
      .finally(() => setLoadingEvent(false));
  }, [id]);

  const checkinMut = useMutation({
    mutationFn: () => post<any>(`/checkin/${id}`, { secret }),
    onSuccess: (r) => {
      if (r.data) {
        setCheckinResult(r.data);
      }
      message.success(r.message);
    },
    onError: (err: any) => {
      const errMsg = err?.response?.data?.message || err?.message || '签到失败';
      setCheckinResult({ error: errMsg });
    },
  });

  if (!isLoggedIn()) {
    return (
      <div style={{ minHeight: '100vh', background: '#f5f5f7', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Card style={{ maxWidth: 420, width: '100%', borderRadius: 16, textAlign: 'center' }}>
          <ExclamationCircleOutlined style={{ fontSize: 48, color: '#faad14', marginBottom: 16 }} />
          <h2>请先登录</h2>
          <p style={{ color: '#666', marginBottom: 24 }}>签到前需要登录您的账号</p>
          <Button
            type="primary"
            size="large"
            icon={<LoginOutlined />}
            block
            onClick={() => navigate('/login', { state: { from: location } })}
          >
            去登录
          </Button>
        </Card>
      </div>
    );
  }

  if (!secret) {
    return (
      <div style={{ minHeight: '100vh', background: '#f5f5f7', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Result
          status="error"
          title="签到链接无效"
          subTitle="缺少签到密钥，请重新扫描二维码"
          extra={<Link to="/"><Button type="primary">返回首页</Button></Link>}
        />
      </div>
    );
  }

  if (loadingEvent) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" tip="加载活动信息..." />
      </div>
    );
  }

  if (loadError || !eventData) {
    return (
      <div style={{ minHeight: '100vh', background: '#f5f5f7', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Result
          status="404"
          title="活动不存在"
          subTitle="该活动可能已被删除"
          extra={<Link to="/"><Button type="primary">返回首页</Button></Link>}
        />
      </div>
    );
  }

  if (checkinResult) {
    if (checkinResult.error) {
      return (
        <div style={{ minHeight: '100vh', background: '#f5f5f7', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Card style={{ maxWidth: 420, width: '100%', borderRadius: 16, textAlign: 'center' }}>
            <CloseCircleOutlined style={{ fontSize: 56, color: '#ff4d4f', marginBottom: 16 }} />
            <h2>签到失败</h2>
            <p style={{ color: '#666', fontSize: 16, marginBottom: 24 }}>{checkinResult.error}</p>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Link to={`/events/${id}`}><Button block>查看活动详情</Button></Link>
              <Link to="/"><Button type="link">返回首页</Button></Link>
            </Space>
          </Card>
        </div>
      );
    }

    const isLate = checkinResult.status === 'late';
    return (
      <div style={{ minHeight: '100vh', background: '#f5f5f7', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Card style={{ maxWidth: 420, width: '100%', borderRadius: 16, textAlign: 'center' }}>
          {isLate ? (
            <ClockCircleOutlined style={{ fontSize: 56, color: '#faad14', marginBottom: 16 }} />
          ) : (
            <CheckCircleOutlined style={{ fontSize: 56, color: '#52c41a', marginBottom: 16 }} />
          )}
          <h2>{isLate ? '迟到签到' : '签到成功'}</h2>
          <Descriptions column={1} size="small" style={{ marginTop: 16, marginBottom: 16 }}>
            <Descriptions.Item label="活动名称">{eventData.title}</Descriptions.Item>
            <Descriptions.Item label="签到时间">
              {dayjs(checkinResult.check_in_time).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            <Descriptions.Item label="签到状态">
              <Tag color={isLate ? 'warning' : 'success'}>
                {isLate ? '迟到' : '准时'}
              </Tag>
            </Descriptions.Item>
            {isLate && checkinResult.message && (
              <Descriptions.Item label="备注">{checkinResult.message}</Descriptions.Item>
            )}
          </Descriptions>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Link to={`/events/${id}`}><Button block>查看活动详情</Button></Link>
            <Link to="/"><Button type="link">返回首页</Button></Link>
          </Space>
        </Card>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #722ed110, #1890ff10)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Card style={{ maxWidth: 420, width: '100%', borderRadius: 16 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🎯</div>
          <h2 style={{ margin: 0 }}>活动签到</h2>
        </div>

        <Descriptions column={1} bordered size="small" style={{ marginBottom: 24 }}>
          <Descriptions.Item label="活动名称">{eventData.title}</Descriptions.Item>
          <Descriptions.Item label="活动时间">
            {dayjs(eventData.start_time).format('YYYY-MM-DD HH:mm')}
          </Descriptions.Item>
          <Descriptions.Item label="活动地点">{eventData.location}</Descriptions.Item>
          <Descriptions.Item label="签到人">
            <Space>
              <span>{user?.username}</span>
              <Tag color="blue">{user?.email}</Tag>
            </Space>
          </Descriptions.Item>
        </Descriptions>

        <Button
          type="primary"
          size="large"
          block
          icon={<CheckCircleOutlined />}
          loading={checkinMut.isPending}
          onClick={() => checkinMut.mutate()}
          style={{ height: 48, fontSize: 16, fontWeight: 600 }}
        >
          确认签到
        </Button>

        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <Link to={`/events/${id}`} style={{ color: '#722ed1' }}>查看活动详情</Link>
        </div>
      </Card>
    </div>
  );
}
