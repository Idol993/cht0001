import { useQuery } from '@tanstack/react-query';
import {
  Card, Row, Col, Statistic, Empty, Space, Tag, Button, Progress
} from 'antd';
import {
  UserOutlined, CalendarOutlined, TeamOutlined, LineChartOutlined,
  BarChartOutlined, PieChartOutlined, CrownOutlined
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { get } from '../../utils/request';
import { EVENT_TYPES } from '../../types';

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['platform-stats'],
    queryFn: () => get<any>('/admin/platform-stats'),
  });

  const stats = data?.data;

  const typeChart = {
    tooltip: {},
    xAxis: {
      type: 'category',
      data: (stats?.events_by_type || []).map((d: any) => EVENT_TYPES.find((t: any) => t.value === d.type)?.label || d.type),
    },
    yAxis: { type: 'value' },
    series: [{
      type: 'bar',
      data: (stats?.events_by_type || []).map((d: any) => ({
        value: d.count,
        itemStyle: { color: EVENT_TYPES.find((t: any) => t.value === d.type)?.color || '#999' }
      })),
      barWidth: 40,
      label: { show: true, position: 'top' }
    }]
  };

  const cityChart = {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      itemStyle: { borderRadius: 6 },
      label: { show: true, formatter: '{b}\n{c}场' },
      data: (stats?.events_by_city || []).map((d: any) => ({
        value: d.count, name: d.city
      })),
      color: ['#722ed1', '#1890ff', '#52c41a', '#faad14', '#eb2f96', '#13c2c2', '#f5222d', '#2f54eb']
    }]
  };

  const statusChart = {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: '65%',
      itemStyle: { borderRadius: 6 },
      label: { formatter: '{b}: {c} ({d}%)' },
      data: (stats?.events_by_status || []).map((d: any) => {
        const colorMap: any = { open: '#52c41a', closed: '#faad14', started: '#1890ff', ended: '#999', draft: '#d9d9d9', taken_down: '#f5222d' };
        const labelMap: any = { open: '报名中', closed: '已满员', started: '进行中', ended: '已结束', draft: '草稿', taken_down: '已下架' };
        return { value: d.count, name: labelMap[d.status] || d.status, itemStyle: { color: colorMap[d.status] } };
      }),
    }]
  };

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>
          <CrownOutlined style={{ color: '#faad14' }} /> 管理员后台
        </h1>
        <Space>
          <Link to="/admin/users"><Button>用户管理</Button></Link>
          <Link to="/admin/events"><Button>活动管理</Button></Link>
          <Link to="/admin/config"><Button type="primary">全局配置</Button></Link>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg,#722ed110,#722ed105)' }}>
            <Statistic
              title="平台用户数"
              value={stats?.total_users ?? 0}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg,#1890ff10,#1890ff05)' }}>
            <Statistic
              title="活动总数"
              value={stats?.total_events ?? 0}
              prefix={<CalendarOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg,#52c41a10,#52c41a05)' }}>
            <Statistic
              title="报名总次数"
              value={stats?.total_registrations ?? 0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg,#faad1410,#faad1405)' }}>
            <Statistic
              title="用户/活动比"
              value={stats?.total_events ? (stats.total_users / stats.total_events).toFixed(1) : '0'}
              prefix={<LineChartOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={12}>
          <Card title={<><BarChartOutlined /> 活动类型分布</>} style={{ borderRadius: 12 }}>
            {stats?.events_by_type?.length ? (
              <ReactECharts option={typeChart} style={{ height: 300 }} />
            ) : <Empty style={{ padding: 40 }} />}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title={<><PieChartOutlined /> 热门城市TOP10</>} style={{ borderRadius: 12 }}>
            {stats?.events_by_city?.length ? (
              <ReactECharts option={cityChart} style={{ height: 300 }} />
            ) : <Empty style={{ padding: 40 }} />}
          </Card>
        </Col>
        <Col span={24}>
          <Card title={<><PieChartOutlined /> 活动状态分布</>} style={{ borderRadius: 12 }}>
            {stats?.events_by_status?.length ? (
              <Row gutter={[16, 16]} align="middle">
                <Col xs={24} md={12}>
                  <ReactECharts option={statusChart} style={{ height: 300 }} />
                </Col>
                <Col xs={24} md={12}>
                  {(stats?.events_by_status || []).map((d: any) => {
                    const labelMap: any = { open: '报名中', closed: '已满员', started: '进行中', ended: '已结束', draft: '草稿', taken_down: '已下架' };
                    const colorMap: any = { open: '#52c41a', closed: '#faad14', started: '#1890ff', ended: '#999', draft: '#d9d9d9', taken_down: '#f5222d' };
                    const total = stats?.events_by_status.reduce((s: number, x: any) => s + x.count, 0) || 1;
                    const pct = Math.round((d.count / total) * 100);
                    return (
                      <div key={d.status} style={{ marginBottom: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Tag color={colorMap[d.status]}>{labelMap[d.status] || d.status}</Tag>
                          <span style={{ fontWeight: 600 }}>{d.count} 场 ({pct}%)</span>
                        </div>
                        <Progress percent={pct} showInfo={false} strokeColor={colorMap[d.status]} />
                      </div>
                    );
                  })}
                </Col>
              </Row>
            ) : <Empty style={{ padding: 40 }} />}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
