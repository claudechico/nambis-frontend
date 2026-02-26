import React, { ReactNode, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Navigate, useNavigate } from 'react-router-dom';
import { RootState } from '../store/store';
import { logout } from '../store/slices/authSlice';
import { 
  isIdleTimeoutExceeded, 
  isJWTTokenExpired, 
  clearAuthStorage 
} from '../utils/tokenManager';

interface PrivateRouteProps {
  children: ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { isAuthenticated, token, role } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    // Check token expiration and idle timeout on mount and when token changes
    if (token) {
      // Check if token is expired
      if (isJWTTokenExpired(token)) {
        console.log('Token expired, logging out...');
        clearAuthStorage();
        dispatch(logout());
        navigate('/login');
        return;
      }

      // Check if idle timeout exceeded
      if (isIdleTimeoutExceeded()) {
        console.log('Idle timeout exceeded, logging out...');
        clearAuthStorage();
        dispatch(logout());
        navigate('/login');
        return;
      }
    }
  }, [token, dispatch, navigate]);

  // If there's no token or not authenticated, redirect to login
  if (!token || !isAuthenticated) {
    return <Navigate to="/login" />;
  }

  // Block attendants from accessing web system (mobile only)
  if (role === 'attendance' || role === 'attendant') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg max-w-md">
          <h2 className="text-3xl font-bold text-red-600 mb-4">Access Denied</h2>
          <p className="text-gray-700 mb-2">Attendants can only access the mobile application.</p>
          <p className="text-gray-500 text-sm">Please use the mobile app to access your account.</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default PrivateRoute;