import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export const PrivateRoute = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  
  // If not logged in, redirect to login page
  return currentUser ? <Outlet /> : <Navigate to="/login" replace />;
};
