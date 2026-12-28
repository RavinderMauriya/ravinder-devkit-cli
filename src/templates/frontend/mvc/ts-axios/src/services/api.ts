import axios, { type AxiosInstance } from "axios";

export const apiBaseUrl: string =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export const apiClient: AxiosInstance = axios.create({
  baseURL: apiBaseUrl,
  timeout: 5000,
});
