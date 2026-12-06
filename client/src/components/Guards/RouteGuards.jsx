import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

function getAuthStatus() {
  const token = localStorage.getItem('token');
  if (!token) {
    return { isAuthenticated: false, isAdmin: false };
  }

  try {
    const decoded = jwtDecode(token);
    const currentTime = Date.now() / 1000;
    if (decoded.exp && decoded.exp < currentTime) {
      localStorage.removeItem('token');
      localStorage.removeItem('userId');
      localStorage.removeItem('user');
      return { isAuthenticated: false, isAdmin: false };
    }

    // Role pode vir tanto do token decodificado quanto do objeto user salvo
    let role = decoded.role;
    if (!role) {
      try {
        const userObj = JSON.parse(localStorage.getItem('user') || '{}');
        role = userObj.role;
      } catch {
        role = null;
      }
    }

    return {
      isAuthenticated: true,
      isAdmin: role === 'admin',
    };
  } catch {
    // Se o token for mal formatado, limpa e força re-login
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('user');
    return { isAuthenticated: false, isAdmin: false };
  }
}

/**
 * Rota que exige que o usuário esteja autenticado.
 * Redireciona para /login caso contrário.
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated } = getAuthStatus();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

/**
 * Rota que exige privilégios de administrador.
 * Redireciona para /login se não autenticado, ou / se não for admin.
 */
export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin } = getAuthStatus();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}

