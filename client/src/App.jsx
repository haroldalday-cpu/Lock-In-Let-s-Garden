import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { api, onUnauthorized } from './api/client.js';
import Layout from './components/Layout.jsx';
import Loading from './components/Loading.jsx';
import History from './pages/History.jsx';
import Login from './pages/Login.jsx';
import Settings from './pages/Settings.jsx';
import Tasks from './pages/Tasks.jsx';
import Today from './pages/Today.jsx';

function App() {
  // 'checking' until the server answers, then 'in' or 'out'
  const [auth, setAuth] = useState('checking');

  useEffect(() => {
    api('/auth/me')
      .then((data) => setAuth(data.authenticated ? 'in' : 'out'))
      .catch(() => setAuth('out'));
    return onUnauthorized(() => setAuth('out'));
  }, []);

  if (auth === 'checking') return <Loading fullPage />;
  if (auth === 'out') return <Login onLogin={() => setAuth('in')} />;

  return (
    <Routes>
      <Route element={<Layout onLogout={() => setAuth('out')} />}>
        <Route index element={<Today />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="history" element={<History />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
