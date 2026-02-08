import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { SignedIn, SignedOut, useAuth } from '@clerk/clerk-react'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import NEODetails from './pages/NEODetails'
import Astrobook from './pages/Astrobook'
import Community from './pages/Community'
import Profile from './pages/Profile'
import './App.css'

function ProtectedRoute({ children }) {
  const { isLoaded, isSignedIn } = useAuth();
  
  // Wait for auth to load
  if (!isLoaded) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#0a0a1a', color: '#fff' }}>Loading...</div>;
  }
  
  // Redirect to login if not signed in
  if (!isSignedIn) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/astrobook" element={<Astrobook />} />
        <Route path="/community" element={<ProtectedRoute><Community /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/neo/:neoId" element={<NEODetails />} />
      </Routes>
    </Router>
  )
}

export default App

