import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { logout } from '../store/slices/authSlice';
import { 
  updateLastActivity, 
  isIdleTimeoutExceeded, 
  clearAuthStorage 
} from '../utils/tokenManager';

/**
 * Hook to handle idle timeout detection
 * Logs out user after 1 hour of inactivity
 */
export const useIdleTimeout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Update last activity on mount
    updateLastActivity();

    // Check if already idle on mount
    if (isIdleTimeoutExceeded()) {
      handleLogout();
      return;
    }

    // Set up activity listeners
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    const handleActivity = () => {
      updateLastActivity();
      
      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      // Set new timeout to check after 1 hour
      timeoutRef.current = setTimeout(() => {
        if (isIdleTimeoutExceeded()) {
          handleLogout();
        }
      }, 60 * 60 * 1000); // Check after 1 hour
    };

    // Add event listeners
    events.forEach(event => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // Initial timeout check
    timeoutRef.current = setTimeout(() => {
      if (isIdleTimeoutExceeded()) {
        handleLogout();
      }
    }, 60 * 60 * 1000);

    // Cleanup
    return () => {
      events.forEach(event => {
        window.removeEventListener(event, handleActivity);
      });
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [dispatch, navigate]);

  const handleLogout = () => {
    clearAuthStorage();
    dispatch(logout());
    navigate('/login');
  };
};
