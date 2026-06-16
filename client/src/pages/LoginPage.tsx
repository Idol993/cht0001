import { Form, Input, Button, Card, Checkbox, App } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { post } from '../utils/request';
import { useAuthStore } from '../store/auth';
import { User } from '../types';

interface LoginData {
  login: string;
  password: string;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { message } = App.useApp();
  const setAuth = useAuthStore((s) => s.setAuth);

  const queryFrom = searchParams.get('from') || '';
  const stateFrom = (location.state as any)?.from;
  let from = '/';
  if (queryFrom) {
    from = queryFrom;
  } else if (stateFrom) {
    const sPath = stateFrom.pathname || '/';
    const sSearch = stateFrom.search || '';
    from = sPath + sSearch;
  }

  const mutation = useMutation({
    mutationFn: (data: LoginData) => post<{ token: string; user: User }>('/auth/login', data),
    onSuccess: (r) => {
      setAuth(r.data!.token, r.data!.user);
      message.success('登录成功！');
      navigate(from, { replace: true });
    },
  });

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #722ed1 0%, #eb2f96 50%, #fa8c16 100%)',
        padding: 24,
      }}
    >
      <Card style={{ width: 420, borderRadius: 16, boxShadow: '0 20px 60px rgba(0,0,0,0.15)' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🎉</div>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#333' }}>欢迎回到 活动派</h1>
          <p style={{ color: '#999', marginTop: 8 }}>发现精彩活动，连接有趣的人</p>
        </div>

        <Form
          layout="vertical"
          onFinish={(v) => mutation.mutate(v)}
          size="large"
          initialValues={{ login: 'admin', password: 'admin123' }}
        >
          <Form.Item
            name="login"
            rules={[{ required: true, message: '请输入用户名或邮箱' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="用户名 / 邮箱" />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="密码" />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={mutation.isPending}
            style={{ height: 46, fontWeight: 600 }}
          >
            登 录
          </Button>
        </Form>

        <div style={{ textAlign: 'center', marginTop: 20, color: '#666' }}>
          还没有账号？<Link to="/register" style={{ color: '#722ed1', fontWeight: 500 }}>立即注册</Link>
        </div>

        <div style={{ marginTop: 20, padding: 12, background: '#faf5ff', borderRadius: 8, fontSize: 12, color: '#666' }}>
          💡 测试账号：<br />
          管理员：admin / admin123
        </div>
      </Card>
    </div>
  );
}
