import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, List, Tag, Button, Empty, Space, Checkbox, App, Tabs } from 'antd';
import { BellOutlined, CheckOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import { get, post } from '../utils/request';
import { Notification } from '../types';

export default function NotificationsPage() {
  const app = App.useApp();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const [filterType, setFilterType] = useState<string>('all');

  const { data, refetch } = useQuery({
    queryKey: ['notifications', filterType],
    queryFn: () => get<any>(`/notifications?type=${filterType}`),
  });

  const readMut = useMutation({
    mutationFn: (payload: any) => post('/notifications/mark-read', payload),
    onSuccess: () => {
      app.message.success('已标记为已读');
      refetch();
      qc.invalidateQueries({ queryKey: ['notifications'] });
      setSelected([]);
    }
  });

  const notifs = data?.data?.list || [];
  const unreadCount = data?.data?.unread_count || 0;

  const toggleSelect = (id: string) => {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const typeIcon = (type: string) => {
    if (type === 'reminder') return '⏰';
    if (type === 'announcement' || type === 'reschedule') return '📢';
    if (type === 'audit_approved') return '✅';
    if (type === 'audit_rejected') return '❌';
    return '🔔';
  };

  const typeTextMap: Record<string, string> = {
    all: '全部',
    unread: '未读',
    announcement: '公告',
    audit: '审核结果',
    reminder: '活动提醒',
  };

  const filteredNotifs = useMemo(() => {
    if (filterType === 'unread') {
      return notifs.filter((n: Notification) => !n.read);
    }
    if (filterType === 'audit') {
      return notifs.filter((n: Notification) =>
        n.type === 'audit_approved' || n.type === 'audit_rejected'
      );
    }
    if (filterType === 'announcement') {
      return notifs.filter((n: Notification) =>
        n.type === 'announcement' || n.type === 'reschedule'
      );
    }
    return notifs;
  }, [notifs, filterType]);

  return (
    <div className="page-container fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>🔔 消息通知 <Tag color="red" style={{ marginLeft: 8 }}>{unreadCount} 条未读</Tag></h1>
        <Space>
          <Button onClick={() => readMut.mutate({ ids: selected })} disabled={!selected.length}>
            标记已读
          </Button>
          <Button type="primary" icon={<CheckOutlined />} onClick={() => readMut.mutate({ all: true })}>
            全部已读
          </Button>
        </Space>
      </div>

      <Card style={{ borderRadius: 12 }} bodyStyle={{ padding: 0 }}>
        <Tabs
          activeKey={filterType}
          onChange={setFilterType}
          style={{ padding: '0 24px' }}
          items={[
            { key: 'all', label: `全部 (${notifs.length})` },
            { key: 'unread', label: `未读 (${notifs.filter((n: Notification) => !n.read).length})` },
            { key: 'announcement', label: '📢 公告' },
            { key: 'audit', label: '📋 审核结果' },
            { key: 'reminder', label: '⏰ 活动提醒' },
          ]}
        />
        <div style={{ padding: '0 24px 24px' }}>
          {filteredNotifs.length ? (
            <List
              dataSource={filteredNotifs}
              renderItem={(item: Notification) => (
                <List.Item
                  style={{
                    padding: '16px 12px',
                    borderBottom: '1px solid #f0f0f0',
                    background: item.read ? '#fff' : '#fafbff',
                    borderRadius: 8,
                    marginBottom: 4,
                    opacity: item.read ? 0.75 : 1,
                  }}
                  onClick={() => toggleSelect(item.id)}
                >
                  <Checkbox
                    checked={selected.includes(item.id)}
                    onChange={() => toggleSelect(item.id)}
                    style={{ marginRight: 12 }}
                  />
                  <div style={{ fontSize: 24, marginRight: 16 }}>
                    {typeIcon(item.type)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <div style={{ fontWeight: item.read ? 500 : 700, fontSize: 15 }}>
                        {!item.read && <Tag color="red" style={{ marginRight: 8 }}>NEW</Tag>}
                        {item.title}
                      </div>
                      <div style={{ color: '#999', fontSize: 12 }}>
                        {dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}
                      </div>
                    </div>
                    <div style={{ color: '#555', marginTop: 4, lineHeight: 1.6 }}>
                      {item.content}
                      {item.related_id && (
                        <Link
                          to={`/events/${item.related_id}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ color: '#722ed1', marginLeft: 8 }}
                        >
                          查看详情 →
                        </Link>
                      )}
                    </div>
                  </div>
                </List.Item>
              )}
            />
          ) : (
              <Empty description={`暂无${typeTextMap[filterType] || ''}消息`} style={{ padding: 40 }} />
            )}
        </div>
      </Card>
    </div>
  );
}
