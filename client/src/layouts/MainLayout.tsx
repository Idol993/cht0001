import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { Layout, Menu, Avatar, Badge, Dropdown, Button, Tooltip, Space } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HomeOutlined,
  CalendarOutlined,
  PlusCircleOutlined,
  UserOutlined,
  NotificationOutlined,
  LogoutOutlined,
  CrownOutlined,
  TeamOutlined,
  SettingOutlined,
  AppstoreOutlined,
  DashboardOutlined,
  FileDoneOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../store/auth';
import { get } from '../utils/request';
import { BADGE_DEFINITIONS } from '../types';

const { Header, Content, Footer } = Layout;

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isLoggedIn } = useAuthStore();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications', 'all'],
    queryFn: () => get<{ unread_count: number }>('/notifications'),
    enabled: isLoggedIn(),
    refetchOnWindowFocus: false,
  });

  const unread = data?.data?.unread_count || 0;

  const menuItems = [
    { key: '/', icon: <HomeOutlined />, label: <Link to="/">首页</Link> },
    { key: '/events', icon: <CalendarOutlined />, label: <Link to="/events">发现活动</Link> },
  ];

  if (user && (user.role === 'organizer' || user.role === 'admin')) {
    menuItems.push({ key: '/events/new', icon: <PlusCircleOutlined />, label: <Link to="/events/new">发布活动</Link> });
    menuItems.push({ key: '/my/events', icon: <AppstoreOutlined />, label: <Link to="/my/events">我发布的</Link> });
  }

  if (isLoggedIn() && user?.role === 'user') {
    menuItems.push({ key: '/events/new', icon: <PlusCircleOutlined />, label: <Link to="/events/new">发布活动</Link> });
  }

  if (isLoggedIn()) {
    menuItems.push({ key: '/my/registrations', icon: <FileDoneOutlined />, label: <Link to="/my/registrations">我的报名</Link> });
  }

  if (user?.role === 'admin') {
    menuItems.push({ key: '/admin', icon: <DashboardOutlined />, label: <Link to="/admin">管理后台</Link> });
  }

  const userMenu = {
    items: [
      { key: 'profile', icon: <UserOutlined />, label: <Link to="/my/profile">个人主页</Link> },
      { key: 'notifications', icon: <NotificationOutlined />, label: <Link to="/my/notifications">消息通知</Link> },
      ...(user?.role === 'admin' ? [
        { type: 'divider' as const },
        { key: 'admin', icon: <DashboardOutlined />, label: <Link to="/admin">数据看板</Link> },
        { key: 'admin-users', icon: <TeamOutlined />, label: <Link to="/admin/users">用户管理</Link> },
        { key: 'admin-events', icon: <CalendarOutlined />, label: <Link to="/admin/events">活动管理</Link> },
        { key: 'admin-config', icon: <SettingOutlined />, label: <Link to="/admin/config">全局配置</Link> },
      ] : []),
      { type: 'divider' as const },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
    ],
    onClick: ({ key }: { key: string }) => {
      if (key === 'logout') {
        logout();
        navigate('/login');
      }
    },
  };

  const selectedKey = menuItems
    .map((m) => m.key)
    .filter((k) => location.pathname === k || (k !== '/' && location.pathname.startsWith(k)))
    .sort((a, b) => b.length - a.length)[0] || '/';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '0 24px',
          background: '#fff',
          boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <Link
          to="/"
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: '#722ed1',
            marginRight: 40,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontSize: 24 }}>🎉</span>
          <span>活动派</span>
        </Link>

        <Menu
          mode="horizontal"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ flex: 1, borderBottom: 'none' }}
        />

        <Space size={16}>
          {isLoggedIn() ? (
            <>
              <Tooltip title="消息通知">
                <Badge count={unread} size="small">
                  <Button
                    type="text"
                    icon={<NotificationOutlined style={{ fontSize: 18 }} />}
                    onClick={() => navigate('/my/notifications')}
                  />
                </Badge>
              </Tooltip>
              <Dropdown menu={userMenu} placement="bottomRight">
                <Space style={{ cursor: 'pointer', padding: '4px 8px', borderRadius: 8 }}>
                  <Avatar src={user?.avatar} icon={<UserOutlined />} style={{ background: '#722ed1' }} />
                  <span style={{ color: '#333', fontWeight: 500 }}>
                    {user?.username}
                    {user?.role === 'admin' && <CrownOutlined style={{ color: '#faad14', marginLeft: 4 }} />}
                  </span>
                  {user?.badges?.slice(0, 1).map((id) => {
                    const b = BADGE_DEFINITIONS.find((x) => x.id === id);
                    return b ? (
                      <span key={id} title={b.name} style={{ fontSize: 16 }}>
                        {b.icon}
                      </span>
                    ) : null;
                  })}
                </Space>
              </Dropdown>
            </>
          ) : (
            <Space>
              <Button onClick={() => navigate('/login')}>登录</Button>
              <Button type="primary" onClick={() => navigate('/register')}>
                注册
              </Button>
            </Space>
          )}
        </Space>
      </Header>

      <Content style={{ background: '#f5f5f7' }}>
        <Outlet />
      </Content>

      <Footer style={{ textAlign: 'center', background: '#fff', borderTop: '1px solid #f0f0f0' }}>
        🎉 活动派 - 活动策划与参与者管理平台 © {new Date().getFullYear()} Created with ❤️
      </Footer>
    </Layout>
  );
}
