import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Row, Col, Card, Tag, Button, Input, Statistic, Space, Empty } from 'antd';
import { CalendarOutlined, EnvironmentOutlined, TeamOutlined, RightOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { get } from '../utils/request';
import { Event, EVENT_TYPES, STATUS_COLOR, STATUS_TEXT } from '../types';
import { useAuthStore } from '../store/auth';

export default function HomePage() {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuthStore();

  const { data: eventsData } = useQuery({
    queryKey: ['home-events'],
    queryFn: () => get<Event[]>('/events', { page: 1, page_size: 8, status: 'open' }),
  });

  const typeInfo = (t: string) => EVENT_TYPES.find((e) => e.value === t) || EVENT_TYPES[7];

  const events = eventsData?.data || [];

  return (
    <div className="fade-in">
      <div className="hero-gradient" style={{ padding: '80px 24px', textAlign: 'center', color: '#fff' }}>
        <h1 style={{ fontSize: 48, fontWeight: 800, margin: 0, letterSpacing: 2 }}>
          🎉 发现精彩活动
        </h1>
        <p style={{ fontSize: 18, marginTop: 16, opacity: 0.95 }}>
          技术分享 · 读书会 · 户外团建 · 亲子手工 · 更多精彩等你发现
        </p>
        <div style={{ maxWidth: 600, margin: '32px auto 0' }}>
          <Input.Search
            size="large"
            placeholder="搜索感兴趣的活动..."
            enterButton={<SearchOutlined />}
            onSearch={(v) => navigate(`/events?keyword=${encodeURIComponent(v)}`)}
            style={{ borderRadius: 999 }}
          />
        </div>
        {!isLoggedIn() && (
          <div style={{ marginTop: 24 }}>
            <Button type="primary" size="large" style={{ background: '#fff', color: '#722ed1', fontWeight: 600, borderRadius: 999, padding: '0 32px' }} onClick={() => navigate('/register')}>
              立即加入我们
            </Button>
          </div>
        )}
      </div>

      <div className="page-container">
        <Row gutter={[16, 16]} style={{ marginTop: -40, marginBottom: 40 }}>
          {[
            { icon: '📅', label: '丰富活动', value: '多种类型' },
            { icon: '🔒', label: '安全可靠', value: '实名认证' },
            { icon: '🏅', label: '成就系统', value: '累计徽章' },
            { icon: '📊', label: '数据驱动', value: '智能分析' },
          ].map((f) => (
            <Col xs={12} sm={6} key={f.label}>
              <Card style={{ borderRadius: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 36 }}>{f.icon}</div>
                <div style={{ fontWeight: 700, marginTop: 8, fontSize: 16 }}>{f.label}</div>
                <div style={{ color: '#999', fontSize: 13, marginTop: 4 }}>{f.value}</div>
              </Card>
            </Col>
          ))}
        </Row>

        <Row gutter={[16, 16]} style={{ marginBottom: 40 }}>
          <Col span={24}>
            <Card style={{ borderRadius: 12 }}>
              <Row gutter={[16, 16]} align="middle">
                {EVENT_TYPES.map((t) => (
                  <Col key={t.value} xs={8} sm={6} md={4} lg={3}>
                    <Link to={`/events?type=${t.value}`} style={{ display: 'block' }}>
                      <div style={{ textAlign: 'center', padding: '16px 8px', borderRadius: 8, transition: 'all 0.2s' }}
                           onMouseEnter={(e) => (e.currentTarget.style.background = t.color + '15')}
                           onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                        <div style={{
                          width: 56, height: 56, borderRadius: 16,
                          background: t.color + '20', color: t.color,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          margin: '0 auto 8px', fontSize: 24, fontWeight: 700
                        }}>
                          {t.label[0]}
                        </div>
                        <div style={{ fontWeight: 600, color: '#333' }}>{t.label}</div>
                      </div>
                    </Link>
                  </Col>
                ))}
              </Row>
            </Card>
          </Col>
        </Row>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>🔥 热门活动</h2>
          <Link to="/events" style={{ color: '#722ed1', fontWeight: 500 }}>
            查看全部 <RightOutlined />
          </Link>
        </div>

        {events.length === 0 ? (
          <Card style={{ borderRadius: 12 }}>
            <Empty description="暂无活动，快来发布第一个吧！" />
          </Card>
        ) : (
          <Row gutter={[16, 16]}>
            {events.map((e: Event) => {
              const ti = typeInfo(e.type);
              const progress = Math.round((e.approved_count / e.capacity) * 100);
              return (
                <Col xs={24} sm={12} lg={8} xl={6} key={e.id}>
                  <Link to={`/events/${e.id}`} style={{ color: 'inherit' }}>
                    <Card
                      hoverable
                      className="card-hover"
                      style={{ borderRadius: 12, overflow: 'hidden' }}
                      cover={
                        <div
                          style={{
                            height: 160,
                            background: e.cover_image
                              ? `url(${e.cover_image}) center/cover`
                              : `linear-gradient(135deg, ${ti.color}30, ${ti.color}10)`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            position: 'relative',
                          }}
                        >
                          {!e.cover_image && (
                            <div style={{ fontSize: 64 }}>
                              {ti.value === 'tech' ? '💻' : ti.value === 'reading' ? '📚' :
                               ti.value === 'outdoor' ? '🏕️' : ti.value === 'parenting' ? '👨‍👩‍👧' :
                               ti.value === 'workshop' ? '🔨' : ti.value === 'seminar' ? '🎤' :
                               ti.value === 'sports' ? '⚽' : '🎉'}
                            </div>
                          )}
                          <Tag color={ti.color} style={{ position: 'absolute', top: 12, left: 12, borderRadius: 999, padding: '2px 12px' }}>
                            {ti.label}
                          </Tag>
                          <Tag color={STATUS_COLOR[e.status] as any} style={{ position: 'absolute', top: 12, right: 12, borderRadius: 999 }}>
                            {STATUS_TEXT[e.status]}
                          </Tag>
                        </div>
                      }
                    >
                      <Card.Meta
                        title={<div style={{ fontWeight: 600, fontSize: 16 }}>{e.title}</div>}
                        description={
                          <div style={{ marginTop: 8 }}>
                            <div style={{ color: '#666', marginBottom: 4 }}>
                              <CalendarOutlined style={{ marginRight: 4 }} />
                              {dayjs(e.start_time).format('MM-DD HH:mm')}
                            </div>
                            <div style={{ color: '#666', marginBottom: 8 }}>
                              <EnvironmentOutlined style={{ marginRight: 4 }} />
                              {e.city} · {e.location.length > 10 ? e.location.slice(0, 10) + '...' : e.location}
                            </div>
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#999', marginBottom: 4 }}>
                                <span><TeamOutlined style={{ marginRight: 4 }} />已报名 {e.approved_count}/{e.capacity}</span>
                                <span>{progress}%</span>
                              </div>
                              <div style={{ height: 6, background: '#f0f0f0', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{
                                  width: `${progress}%`, height: '100%',
                                  background: progress >= 100 ? '#f5222d' : progress >= 80 ? '#faad14' : '#722ed1',
                                  borderRadius: 3, transition: 'width 0.3s'
                                }} />
                              </div>
                            </div>
                          </div>
                        }
                      />
                    </Card>
                  </Link>
                </Col>
              );
            })}
          </Row>
        )}
      </div>
    </div>
  );
}
