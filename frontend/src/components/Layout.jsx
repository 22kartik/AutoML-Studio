import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function Layout() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main style={{
        flex: 1,
        marginLeft: '270px',
        padding: '36px 40px',
        maxWidth: 'calc(100vw - 270px)',
        overflowX: 'hidden',
        minHeight: '100vh',
      }}>
        <Outlet />
      </main>
    </div>
  )
}
