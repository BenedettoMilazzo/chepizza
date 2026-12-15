export interface User {
  id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  phone: string | null;
  phone_mobile?: string | null;
  role: string;
  role_label?: string;
  email_verified_at: string | null;
  created_at: string;
}

export interface AuthPayload {
  user: User;
  token: string;
  token_type: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  device_name?: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  phone?: string;
  device_name?: string;
}
