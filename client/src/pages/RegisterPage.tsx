import { Form, Input, Button, Card, App } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { post } from '../utils/request';
import { useAuthStore } from '../store/auth';
import { User } from '../types';

interface RegisterData {
  username: string;
  email: string;
  password: string;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const setAuth = useAuthStore((s) => s.setAuth);

  const mutation = useMutation({
    mutationFn: (data: RegisterData) => post<{ token: string; user: User }>('/auth/register', data),
    onSuccess: (r) => {
      setAuth(r.data!.token, r.data!.user);
      message.success('注册成功！');
      navigate('/', { replace: true });
    },
  });

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #13c2c2 0%, #1890ff 50%, #722ed1 100%)',
        padding: 24,
      }}
    >
      <Card style={{ width: 420, borderRadius: 16, boxShadow: '0 20px 60px rgba(0,0,0,0.15)' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>✨</div>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#333' }}>加入 活动派</h1>
          <p style={{ color: '#999', marginTop: 8 }}>开启你的精彩活动之旅</p>
        </div>

        <Form layout="vertical" onFinish={(v) => mutation.mutate(v)} size="large">
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 2, max: 20, message: '用户名长度2-20个字符' },
            ]}
          >
            <Input prefix={<UserOutlined />} placeholder="给自己取个名字吧" />
          </Form.Item>

          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱地址' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="your@email.com" />
          </Form.Item>

          <Form.Item
            name="password"
            label="密码"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少6位' },
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="至少6个字符" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="确认密码"
            dependencies={['password']}
            rules={[
              { required: true, message: '请确认密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="再输入一次密码" />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={mutation.isPending}
            style={{ height: 46, fontWeight: 600 }}
          >
            注 册
          </Button>
        </Form>

        <div style={{ textAlign: 'center', marginTop: 20, color: '#666' }}>
          已有账号？<Link to="/login" style={{ color: '#1890ff', fontWeight: 500 }}>去登录</Link>
        </div>
      </Card>
    </div>
  );
}
