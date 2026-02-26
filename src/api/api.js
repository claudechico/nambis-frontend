import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000/api';
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('auth');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        // console.log("Token being sent:", token);
      }
    } catch (error) {
      console.log("Error in interceptor:", error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;