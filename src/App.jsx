import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import UserDashboard from './pages/UserDashboard'
import JoinQueue from './pages/JoinQueue'
import QueueStatus from './pages/QueueStatus'
import History from './pages/History'   
import AdminDashboard from './pages/AdminDashboard'
import QueueManagement from './pages/QueueManagement'
import ServiceManagement from './pages/ServiceManagement'
import AdminReports from './pages/AdminReports'
import { showNewBrowserNotifications } from './notifications'
import './App.css'


function App() {
  useEffect(() => {
    function checkNotifications() {
      showNewBrowserNotifications().catch((err) =>
        console.error('Notification check failed:', err)
      )
    }

    checkNotifications()
    const intervalId = setInterval(checkNotifications, 3000)

    return () => clearInterval(intervalId)
  }, [])

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/user-dashboard" element={<UserDashboard />} />
        <Route path="/admin-dashboard" element={<AdminDashboard />} />
        <Route path="/join-queue" element={<JoinQueue />} />
        <Route path="/queue-status" element={<QueueStatus />} />
        <Route path="/history" element={<History />} />
        <Route path="/service-management" element={<ServiceManagement />}/>
        <Route path="/queue-management" element={<QueueManagement />} />
        <Route path="/admin-reports" element={<AdminReports />} />
      </Routes>
    </Router>
  )
}
export default App