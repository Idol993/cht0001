import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Table, Tag, Button, Avatar, Input, Select, Pagination, App, Modal,
  Space, Tooltip
} from 'antd';
import {
  UserOutlined, SearchOutlined, CrownOutlined, SafetyCertificateOutlined,
  TeamOutlined, EditOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { get, patch } from '../../utils/request';
import { UserRole, BADGE_DEFINITIONS } from '../../types';

export default function AdminUsersPage() {
  const app = App.useApp();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['admin-users', page, keyword, roleFilter],
    queryFn: () => get<any[]>('/admin/users', { page, page_size: pageSize, keyword, role: roleFilter }),
  });

  const roleMut = useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) => patch<any>(`/admin/users/${id}/role`, { role }),
    onSuccess: (r) => { app.message.success(r.message); qc.invalidateQueries({ queryKey: ['admin-users'] }); }
  });

  const users = data?.data || [];
  const pagination = data?.pagination;

  const columns = [
    {
      title: '用户',
      dataIndex: 'username',
      render: (_: any, u: any) => (
        <Space>
          <Avatar src={u.avatar} icon={<UserOutlined />} style={{ background: '#722ed1' }} />
          <div>
            <div style={{ fontWeight: 600 }}>{u.username}</div>
            <div style={{ color: '#999', fontSize: 12 }}>{u.email}</div>
          </div>
        </Space>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 120,
      render: (role: UserRole) => {
        const color = role === 'admin' ? 'red' : role === 'organizer' ? 'purple' : 'blue';
        const icon = role === 'admin' ? <CrownOutlined /> : role === 'organizer' ? <SafetyCertificateOutlined /> : <UserOutlined />;
        const text = role === 'admin' ? '管理员' : role === 'organizer' ? '组织者' : '普通用户';
        return <Tag color={color} icon={icon} style={{ fontSize: 13 }}>{text}</Tag>;
      },
    },
    {
      title: '参加活动',
      dataIndex: 'total_participations',
      width: 100,
      render: (n: number) => <Space><TeamOutlined />{n} 场</Space>,
    },
    {
      title: '徽章',
      dataIndex: 'badges',
      render: (badges: string[]) => badges?.length ? (
        <Space wrap>
          {badges.slice(0, 6).map(id => {
            const b = BADGE_DEFINITIONS.find(x => x.id === id);
            return b ? (
              <Tooltip key={id} title={`${b.name}: ${b.description}`}>
                <span style={{ fontSize: 20 }}>{b.icon}</span>
              </Tooltip>
            ) : null;
          })}
          {badges.length > 6 && <Tag>+{badges.length - 6}</Tag>}
        </Space>
      ) : <span style={{ color: '#bbb' }}>无</span>,
    },
    {
      title: '注册时间',
      dataIndex: 'created_at',
      width: 160,
      render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_: any, u: any) => (
        <Space size="small">
          <Select
            size="small"
            value={u.role}
            style={{ width: 110 }}
            options={[
              { value: 'user', label: '普通用户' },
              { value: 'organizer', label: '组织者' },
              { value: 'admin', label: '管理员' },
            ]}
            onChange={(v) => Modal.confirm({
              title: '确认修改角色？',
              content: `将用户 ${u.username} 的角色从${u.role}改为${v}`,
              onOk: () => roleMut.mutate({ id: u.id, role: v })
            })}
          />
        </Space>
      ),
    },
  ];

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>👥 用户管理</h1>
      </div>

      <Card style={{ borderRadius: 12, marginBottom: 16 }}>
        <Space wrap>
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索用户名/邮箱"
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
            style={{ width: 260 }}
            allowClear
          />
          <Select
            value={roleFilter}
            onChange={setRoleFilter}
            style={{ width: 160 }}
            options={[
              { value: 'all', label: '全部角色' },
              { value: 'user', label: '普通用户' },
              { value: 'organizer', label: '组织者' },
              { value: 'admin', label: '管理员' },
            ]}
          />
          <Button type="primary" onClick={() => refetch()}>查询</Button>
        </Space>
      </Card>

      <Card style={{ borderRadius: 12 }}>
        <Table
          columns={columns as any}
          dataSource={users}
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
