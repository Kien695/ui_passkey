import { useEffect, useState } from 'react';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { api } from './api.js';

export default function App() {
  const [employeeCode, setEmployeeCode] = useState('EMP001');
  const [password, setPassword] = useState('123456');
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const supportsPasskey = browserSupportsWebAuthn();

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem('token'));
  }, []);

  async function run(action) {
    setLoading(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function saveLogin(data) {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    setMessage('Đăng nhập thành công');
  }

  const normalLogin = () => run(async () => {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ employeeCode, password }),
    });
    saveLogin(data);
  });

  const registerPasskey = () => run(async () => {
    if (!supportsPasskey) throw new Error('Trình duyệt này không hỗ trợ Passkey');

    const optionsJSON = await api('/passkey/register/options', { method: 'POST' });
    const credential = await startRegistration({ optionsJSON });
    await api('/passkey/register/verify', {
      method: 'POST',
      body: JSON.stringify(credential),
    });

    const me = await api('/auth/me');
    setUser(me.user);
    setMessage('Đã bật đăng nhập bằng Passkey');
  });

  const passkeyLogin = () => run(async () => {
    if (!supportsPasskey) throw new Error('Trình duyệt này không hỗ trợ Passkey');

    const optionsJSON = await api('/passkey/login/options', {
      method: 'POST',
      body: JSON.stringify({ employeeCode }),
    });
    const credential = await startAuthentication({ optionsJSON });
    const data = await api('/passkey/login/verify', {
      method: 'POST',
      body: JSON.stringify({ employeeCode, credential }),
    });
    saveLogin(data);
  });

  function logout() {
    localStorage.removeItem('token');
    setUser(null);
    setMessage('Đã đăng xuất');
  }

  return (
    <main className="page">
      <section className="card">
        <div className="brand">HR</div>
        <h1>HR Passkey Demo</h1>
        <p className="subtitle">React + Express · đăng nhập thường và Passkey</p>

        {!user ? (
          <>
            <label>
              Mã nhân viên
              <input
                value={employeeCode}
                onChange={(event) => setEmployeeCode(event.target.value)}
                autoComplete="username webauthn"
              />
            </label>
            <label>
              Mật khẩu
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
            </label>

            <button disabled={loading} onClick={normalLogin}>
              {loading ? 'Đang xử lý...' : 'Đăng nhập thường'}
            </button>
            <div className="divider"><span>hoặc</span></div>
            <button className="secondary" disabled={loading || !supportsPasskey} onClick={passkeyLogin}>
              Đăng nhập bằng Passkey
            </button>

            {!supportsPasskey && (
              <p className="warning">Thiết bị hoặc trình duyệt chưa hỗ trợ WebAuthn.</p>
            )}
            <div className="demo-account">
              Demo: <strong>EMP001</strong> / <strong>123456</strong>
            </div>
          </>
        ) : (
          <div className="dashboard">
            <div className="avatar">{user.name.charAt(0)}</div>
            <h2>Xin chào, {user.name}</h2>
            <p>Mã nhân viên: <strong>{user.employeeCode}</strong></p>
            <p>Passkey đã đăng ký: <strong>{user.passkeyCount}</strong></p>

            <button disabled={loading || !supportsPasskey} onClick={registerPasskey}>
              {user.passkeyCount ? 'Đăng ký thêm Passkey' : 'Bật đăng nhập bằng vân tay / Face ID'}
            </button>
            <button className="secondary" onClick={logout}>Đăng xuất để thử Passkey</button>
          </div>
        )}

        {message && <p className="message">{message}</p>}
      </section>
    </main>
  );
}
