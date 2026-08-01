import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import HomePage from './components/HomePage';
import UpdateProvider from './components/UpdateProvider';
import DashboardPage from './components/DashboardPage';
import SearchHistoryPage from './components/SearchHistoryPage';
import { LoginPage, RegisterPage } from './components/AuthPages';
import ProfilePage from './components/ProfilePage';
import ComparePage from './components/ComparePage';
import AdminPage from './components/AdminPage';
import './theme.css';
import './App.css';

function UpdatePage() {
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1 className="page-title">Ενημέρωση <span className="accent">Παρόχου</span></h1>
      <UpdateProvider />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <Navbar />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/history" element={<SearchHistoryPage />} />
          <Route path="/update" element={<UpdatePage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
