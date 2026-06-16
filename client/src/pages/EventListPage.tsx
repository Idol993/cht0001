import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Row, Col, Card, Tag, Input, Select, DatePicker, Button, Pagination, Space, Empty } from 'antd';
import { CalendarOutlined, EnvironmentOutlined, TeamOutlined, SearchOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { get } from '../utils/request';
import { Event, EVENT_TYPES, CITIES, STATUS_COLOR, STATUS_TEXT } from '../types';
import { useAuthStore } from '../store/auth';

const { RangePicker } = DatePicker;

export default function EventListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isLoggedIn } = useAuthStore();
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [pageSize] = useState(12);
  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '');
  const [type, setType] = useState(searchParams.get('type') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [status, setStatus] = useState(searchParams.get('status') || 'open');
  const [dateRange, setDateRange] = useState<any>(null);

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['events', page, keyword, type, city, status, dateRange],
    queryFn: () => get<Event[]>('/events', {
      keyword, type, city, status,
      page, page_size: pageSize,
      start_date: dateRange?.[0]?.format('YYYY-MM-DD') || '',
      end_date: dateRange?.[1]?.format('YYYY-MM-DD') || '',
    }),
  });

  useEffect(() => {
    const params: any = {};
    if (keyword) params.keyword = keyword;
    if (type) params.type = type;
    if (city) params.city = city;
    if (status) params.status = status;
    if (page > 1) params.page = String(page);
    setSearchParams(params, { replace: true });
  }, [keyword, type, city, status, page]);

  const typeInfo = (t: string) => EVENT_TYPES.find((e) => e.value === t) || EVENT_TYPES[7];
  const events = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>📋 全部活动</h1>
        {isLoggedIn() && (
          <Link to="/events/new">
            <Button type="primary" size="large" icon={<PlusOutlined />}>
              发布活动
            </Button>
          </Link>
        )}
      </div>

      <Card style={{ borderRadius: 12, marginBottom: 24 }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} md={6}>
            <Input
              size="large"
              prefix={<SearchOutlined />}
              placeholder="搜索活动关键词"
              value={keyword}
              onChange={(e) => { setKeyword(e.target.value); setPage(1); }}
              allowClear
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              size="large"
              style={{ width: '100%' }}
              placeholder="活动类型"
              allowClear
              value={type || undefined}
              onChange={(v) => { setType(v || ''); setPage(1); }}
              options={EVENT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              size="large"
              style={{ width: '100%' }}
              placeholder="活动城市"
              allowClear
              showSearch
              value={city || undefined}
              onChange={(v) => { setCity(v || ''); setPage(1); }}
              options={CITIES.map((c) => ({ value: c, label: c }))}
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              size="large"
              style={{ width: '100%' }}
              placeholder="活动状态"
              value={status}
              onChange={(v) => { setStatus(v); setPage(1); }}
              options={[
                { value: 'open', label: '报名中' },
                { value: 'started', label: '进行中' },
                { value: 'ended', label: '已结束' },
                { value: 'taken_down', label: '已下架' },
                { value: 'all', label: '全部' },
              ]}
            />
          </Col>
          <Col xs={24} md={6}>
            <RangePicker
              size="large"
              style={{ width: '100%' }}
              value={dateRange}
              onChange={(v) => { setDateRange(v); setPage(1); }}
            />
          </Col>
          <Col xs={24} md={2}>
            <Button size="large" block onClick={() => refetch()}>查询</Button>
          </Col>
        </Row>
      </Card>

      {events.length === 0 ? (
        <Card style={{ borderRadius: 12 }}>
          <Empty description="没有找到符合条件的活动" />
        </Card>
      ) : (
        <>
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
                            height: 140,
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
                            <div style={{ fontSize: 54 }}>
                              {ti.value === 'tech' ? '💻' : ti.value === 'reading' ? '📚' :
                               ti.value === 'outdoor' ? '🏕️' : ti.value === 'parenting' ? '👨‍👩‍👧' :
                               ti.value === 'workshop' ? '🔨' : ti.value === 'seminar' ? '🎤' :
                               ti.value === 'sports' ? '⚽' : '🎉'}
                            </div>
                          )}
                          <Tag color={ti.color} style={{ position: 'absolute', top: 8, left: 8, borderRadius: 999 }}>
                            {ti.label}
                          </Tag>
                          <Tag color={STATUS_COLOR[e.status] as any} style={{ position: 'absolute', top: 8, right: 8, borderRadius: 999 }}>
                            {STATUS_TEXT[e.status]}
                          </Tag>
                        </div>
                      }
                    >
                      <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 15, minHeight: 44 }}>{e.title}</div>
                      <div style={{ fontSize: 12, color: '#666' }}>
                        <div style={{ marginBottom: 2 }}>
                          <CalendarOutlined style={{ marginRight: 4 }} />
                          {dayjs(e.start_time).format('YYYY-MM-DD HH:mm')}
                        </div>
                        <div style={{ marginBottom: 6 }}>
                          <EnvironmentOutlined style={{ marginRight: 4 }} />
                          {e.city}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                          <span><TeamOutlined /> {e.approved_count}/{e.capacity}</span>
                          <span>{progress}%</span>
                        </div>
                        <div style={{ height: 4, background: '#f0f0f0', borderRadius: 2 }}>
                          <div style={{
                            width: `${progress}%`, height: '100%',
                            background: progress >= 100 ? '#f5222d' : '#722ed1',
                            borderRadius: 2
                          }} />
                        </div>
                      </div>
                    </Card>
                  </Link>
                </Col>
              );
            })}
          </Row>

          {pagination && pagination.total_pages > 1 && (
            <div style={{ textAlign: 'center', marginTop: 32 }}>
              <Pagination
                current={pagination.page}
                pageSize={pagination.page_size}
                total={pagination.total}
                showSizeChanger={false}
                showQuickJumper
                onChange={(p) => setPage(p)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
