import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { 
  updateLastActivity, 
  setTokenExpiry, 
  clearAuthStorage,
  isIdleTimeoutExceeded,
  isJWTTokenExpired
} from '../../utils/tokenManager';

export interface AuthState {
  token: string | null;
  role: string | null;
  isAuthenticated: boolean;
  data: any | null;
}

// Load initial state from localStorage
const loadInitialState = (): AuthState => {
  try {
    const persistedState = localStorage.getItem('authState');
    if (persistedState) {
      const parsed = JSON.parse(persistedState);
      
      // Check if token is expired or idle timeout exceeded
      if (parsed.token) {
        if (isJWTTokenExpired(parsed.token) || isIdleTimeoutExceeded()) {
          clearAuthStorage();
          localStorage.removeItem('authState');
          return {
            token: null,
            role: null,
            data: null,
            isAuthenticated: false,
          };
        }
        // Update last activity if token is still valid
        updateLastActivity();
      }
      
      return parsed;
    }
  } catch (error) {
    console.error('Error loading auth state:', error);
    clearAuthStorage();
  }
  
  return {
    token: null,
    role: null,
    data: null,
    isAuthenticated: false,
  };
};

const initialState: AuthState = loadInitialState();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ token: string; role: string; data: any; expiresIn?: string }>
    ) => {
      state.token = action.payload.token;
      state.role = action.payload.role;
      state.data = action.payload.data;
      state.isAuthenticated = true;
      
      // Update last activity and token expiry
      updateLastActivity();
      if (action.payload.expiresIn) {
        setTokenExpiry(action.payload.expiresIn);
      } else {
        // Default to 1 day if not specified
        setTokenExpiry('1d');
      }
      
      // Persist to localStorage
      try {
        localStorage.setItem('authState', JSON.stringify({
          token: state.token,
          role: state.role,
          data: state.data,
          isAuthenticated: true,
        }));
      } catch (error) {
        console.error('Error saving auth state:', error);
      }
    },
    logout: (state) => {
      state.token = null;
      state.role = null;
      state.data = null;
      state.isAuthenticated = false;
      
      // Clear all auth storage
      clearAuthStorage();
      localStorage.removeItem('authState');
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;