import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../utils/api';
import { toast } from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [demoRefreshKey, setDemoRefreshKey] = useState(0);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await authAPI.getProfile();
      setUser(response.data.user);
    } catch (error) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.removeItem('nutrifit_demo_banner_dismissed');
    } finally {
      setLoading(false);
    }
  };

  const login = async (credentials) => {
    try {
      // Send login request to backend
      const response = await authAPI.login(credentials);
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      sessionStorage.removeItem('nutrifit_demo_banner_dismissed');
      setUser(user);
      
      if (user.role === 'admin') {
        toast.success('Welcome back, Admin!');
      } else {
        toast.success('Welcome back!');
      }
      return { success: true };
    } catch (error) {
      console.error('Login error:', error);
      const message = error.response?.data?.message || 'Invalid email or password';
      toast.error(message);
      return { success: false, message };
    }
  };

  const demoLogin = async () => {
    try {
      const response = await authAPI.demoLogin();
      const { token, user: demoUser } = response.data;

      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(demoUser));
      sessionStorage.removeItem('nutrifit_demo_banner_dismissed');
      setUser(demoUser);
      setDemoRefreshKey((prev) => prev + 1);

      toast.success(
        "You're exploring NutriFit in Demo Mode. Your changes are temporary and won't affect real accounts.",
        { duration: 6000 }
      );
      return { success: true };
    } catch (error) {
      console.error('Demo login error:', error);
      const message =
        error.response?.data?.message ||
        'Unable to start guest demo right now. Please try again.';
      toast.error(message);
      return { success: false, message };
    }
  };

  const resetDemo = async () => {
    try {
      const response = await authAPI.resetDemo();
      const updatedUser = response.data.user;
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setDemoRefreshKey((prev) => prev + 1);
      toast.success('Demo data has been reset to its original sample state!');
      return true;
    } catch (error) {
      console.error('Reset demo error:', error);
      return false;
    }
  };

  const register = async (userData) => {
    try {
      const response = await authAPI.register(userData);
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      sessionStorage.removeItem('nutrifit_demo_banner_dismissed');
      setUser(user);
      
      toast.success('Account created successfully!');
      return true;
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed. Please check your details.';
      toast.error(message);
      return false;
    }
  };

  const clearSession = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('nutrifit_demo_banner_dismissed');
    setUser(null);
  };

  const logout = async ({ silent = false } = {}) => {
    const wasDemo = Boolean(user?.isDemo);
    if (wasDemo) {
      try {
        await authAPI.demoLogout();
      } catch (_) {
        // Proceed with local logout even if cleanup request fails
      }
    }
    clearSession();
    if (!silent) {
      toast.success(wasDemo ? 'Exited Demo Mode' : 'Logged out successfully');
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  const value = {
    user,
    loading,
    login,
    demoLogin,
    resetDemo,
    register,
    logout,
    updateUser,
    demoRefreshKey,
    isAuthenticated: !!user,
    isDemo: !!user?.isDemo,
    isAdmin: user?.role === 'admin' && !user?.isDemo,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};