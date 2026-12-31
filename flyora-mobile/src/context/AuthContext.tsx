import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Storage, STORAGE_KEYS } from '../services/storage';
import { apiFetch, clearApiCache, resolveMediaUrl, UserProfile } from '../services/api';

interface SignupPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  kycStatus: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  currentRole: 'sender' | 'traveler';
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string; errorCode?: string | null; errors?: any }>;
  loginWithGoogle: (credential?: string) => Promise<{ success: boolean; message?: string }>;
  signup: (payload: SignupPayload) => Promise<{ success: boolean; message?: string }>;
  verifyOtp: (email: string, otp: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  quickDemoLogin: (role: 'sender' | 'traveler') => Promise<void>;
  updateKycStatus: (status: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED') => Promise<void>;
  updateUserAvatar: (avatarUrl: string) => Promise<void>;
  switchRole: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentRole, setCurrentRole] = useState<'sender' | 'traveler'>('sender');
  const [kycStatus, setKycStatus] = useState<'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED'>('NOT_SUBMITTED');

  // Load stored credentials on mount
  useEffect(() => {
    async function restoreSession() {
      try {
        const storedToken = await Storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const storedUserId = await Storage.getItem(STORAGE_KEYS.USER_ID);
        const storedName = await Storage.getItem(STORAGE_KEYS.USER_NAME);
        const storedEmail = await Storage.getItem(STORAGE_KEYS.USER_EMAIL);
        const storedPhone = await Storage.getItem('flyora_user_phone');
        const storedRole = (await Storage.getItem(STORAGE_KEYS.USER_ROLE)) as 'sender' | 'traveler' | null;
        const storedAvatar = await Storage.getItem(STORAGE_KEYS.USER_AVATAR);
        const storedKyc = (await Storage.getItem(STORAGE_KEYS.KYC_STATUS)) as any;

        if (storedToken && storedUserId) {
          setToken(storedToken);
          setUser({
            id: storedUserId,
            fullName: storedName || 'Flyora Member',
            email: storedEmail || '',
            phone: storedPhone || '',
            avatarUrl: storedAvatar || undefined,
            role: storedRole || 'sender',
            kycStatus: storedKyc || 'APPROVED',
            trustScore: 4.9,
            completedDeliveries: 12,
            completedTrips: 8,
          } as any);
          if (storedRole === 'traveler' || storedRole === 'sender') {
            setCurrentRole(storedRole);
          }
          if (storedKyc) {
            setKycStatus(storedKyc);
          }

          // Hydrate latest avatar & phone from backend profile
          apiFetch('/api/profiles/me')
            .then(async (profRes) => {
              const d = profRes?.data;
              if (!d) return;
              const resolvedAvatar = resolveMediaUrl(d.avatar || d.avatar_url) || '';
              if (resolvedAvatar) {
                await Storage.setItem(STORAGE_KEYS.USER_AVATAR, resolvedAvatar);
                setUser((prev: any) => (prev ? { ...prev, avatarUrl: resolvedAvatar } : prev));
              }
              if (!storedPhone && d.phone_number) {
                await Storage.setItem('flyora_user_phone', d.phone_number);
                setUser((prev: any) => (prev ? { ...prev, phone: d.phone_number } : prev));
              }
            })
            .catch(() => {});

          if (!storedPhone) {
            apiFetch('/api/auth/me/')
              .then(async (meRes) => {
                const fetchedPhone =
                  meRes?.data?.phone_number ||
                  meRes?.data?.phone ||
                  meRes?.data?.user?.phone_number ||
                  '';
                if (fetchedPhone) {
                  await Storage.setItem('flyora_user_phone', fetchedPhone);
                  setUser((prev: any) => (prev ? { ...prev, phone: fetchedPhone } : prev));
                }
              })
              .catch(() => {});
          }
        }
      } catch (err) {
        console.warn('Failed to restore auth session:', err);
      } finally {
        setIsLoading(false);
      }
    }
    restoreSession();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await apiFetch('/api/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (!res.success) {
        const errorCode = res?.errors?.error_code || null;
        return {
          success: false,
          message: res.message || 'Login failed.',
          errorCode: errorCode,
          errors: res.errors,
        };
      }

      const resData = res.data;
      const accessToken = resData?.tokens?.access || resData?.accessToken || 'demo_token';
      const refreshToken = resData?.tokens?.refresh || '';
      const userId = String(resData?.userId || resData?.user?.id || 'usr-1');
      const fullName = resData?.fullName || resData?.user?.fullName || `${resData?.user?.first_name || ''} ${resData?.user?.last_name || ''}`.trim() || 'Flyora User';
      const userRole = (resData?.role || resData?.user?.role || 'sender') as 'sender' | 'traveler';
      const userKyc = (resData?.kycStatus || resData?.profile?.kyc_status || 'APPROVED').toUpperCase() as any;
      const userPhone = resData?.user?.phone_number || resData?.phone_number || resData?.phone || '';
      const userAvatar = resolveMediaUrl(resData?.avatar || resData?.avatar_url || resData?.user?.avatar || resData?.profile?.avatar) || '';

      clearApiCache();
      await Storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      if (refreshToken) {
        await Storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      } else {
        await Storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      }
      await Storage.setItem(STORAGE_KEYS.USER_ID, userId);
      await Storage.setItem(STORAGE_KEYS.USER_NAME, fullName);
      await Storage.setItem(STORAGE_KEYS.USER_EMAIL, cleanEmail);
      if (userPhone) await Storage.setItem('flyora_user_phone', userPhone);
      if (userAvatar) {
        await Storage.setItem(STORAGE_KEYS.USER_AVATAR, userAvatar);
      } else {
        await Storage.removeItem(STORAGE_KEYS.USER_AVATAR);
      }
      await Storage.setItem(STORAGE_KEYS.USER_ROLE, userRole);
      await Storage.setItem(STORAGE_KEYS.KYC_STATUS, userKyc);

      setToken(accessToken);
      setUser({
        id: userId,
        fullName,
        email: cleanEmail,
        phone: userPhone,
        avatarUrl: userAvatar || undefined,
        role: userRole,
        kycStatus: userKyc,
        trustScore: 4.95,
        completedDeliveries: 14,
        completedTrips: 9,
      } as any);
      setCurrentRole(userRole === 'traveler' ? 'traveler' : 'sender');
      setKycStatus(userKyc);

      if (!userAvatar) {
        apiFetch('/api/profiles/me')
          .then(async (profRes) => {
            const resolved = resolveMediaUrl(profRes?.data?.avatar || profRes?.data?.avatar_url) || '';
            if (resolved) {
              await Storage.setItem(STORAGE_KEYS.USER_AVATAR, resolved);
              setUser((prev: any) => (prev ? { ...prev, avatarUrl: resolved } : prev));
            }
          })
          .catch(() => {});
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.message || 'An unexpected error occurred.' };
    }
  };

  const loginWithGoogle = async (credential?: string) => {
    if (!credential) {
      return { success: false, message: 'Google ID token is required. Please sign in with Google.' };
    }
    try {
      const res = await apiFetch('/api/auth/google/', {
        method: 'POST',
        body: JSON.stringify({ credential }),
      });

      if (!res.success || !res.data) {
        return { success: false, message: res.message || 'Google authentication failed on server.' };
      }

      const resData = res.data;
      const accessToken = resData?.tokens?.access || resData?.accessToken;
      if (!accessToken) {
        return { success: false, message: 'No access token returned by server.' };
      }
      const refreshToken = resData?.tokens?.refresh || resData?.refreshToken || '';

      const userId = String(resData?.userId || resData?.user?.id || '');
      const fullName = resData?.fullName || resData?.user?.fullName || 'FlyoraGo User';
      const email = resData?.email || resData?.user?.email || '';
      const role: 'sender' | 'traveler' = (resData?.role || resData?.user?.role || 'sender') as any;
      const kycStat = (resData?.kycStatus || resData?.user?.kycStatus || 'NOT_SUBMITTED') as any;
      const avatar = resolveMediaUrl(resData?.avatar || resData?.avatar_url || resData?.user?.avatar) || '';

      clearApiCache();
      await Storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      if (refreshToken) {
        await Storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      } else {
        await Storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      }
      await Storage.setItem(STORAGE_KEYS.USER_ID, userId);
      await Storage.setItem(STORAGE_KEYS.USER_NAME, fullName);
      await Storage.setItem(STORAGE_KEYS.USER_EMAIL, email);
      await Storage.setItem(STORAGE_KEYS.USER_ROLE, role);
      await Storage.setItem(STORAGE_KEYS.KYC_STATUS, kycStat);
      if (avatar) {
        await Storage.setItem(STORAGE_KEYS.USER_AVATAR, avatar);
      } else {
        await Storage.removeItem(STORAGE_KEYS.USER_AVATAR);
      }

      setToken(accessToken);
      setUser({
        id: userId,
        fullName,
        email,
        avatarUrl: avatar || undefined,
        role,
        kycStatus: kycStat,
        trustScore: Number(resData?.trustScore || 4.9),
        completedDeliveries: Number(resData?.completedDeliveries || 0),
        completedTrips: Number(resData?.completedTrips || 0),
      });
      setCurrentRole(role);
      setKycStatus(kycStat);
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.message || 'Google authentication failed.' };
    }
  };

  const signup = async (payload: SignupPayload) => {
    try {
      const cleanPhone = payload.phone?.trim();
      const bodyPayload: any = {
        first_name: payload.firstName,
        last_name: payload.lastName,
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      };

      if (cleanPhone && cleanPhone.length > 4) {
        bodyPayload.phone_number = cleanPhone;
        await Storage.setItem('flyora_user_phone', cleanPhone);
      }

      const res = await apiFetch('/api/auth/signup/', {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });

      if (!res.success) {
        let msg = res.message || 'Registration failed.';
        if (res.errors && typeof res.errors === 'object') {
          const firstErrKey = Object.keys(res.errors)[0];
          const firstErrVal = res.errors[firstErrKey];
          if (Array.isArray(firstErrVal) && firstErrVal.length > 0 && typeof firstErrVal[0] === 'string') {
            msg = firstErrVal[0];
          } else if (typeof firstErrVal === 'string' && !/<!doctype|<html/i.test(firstErrVal)) {
            msg = firstErrVal;
          }
        }
        if (/<!doctype|<html|<body/i.test(msg)) {
          msg = 'Unable to complete registration right now. Please try again.';
        }
        return { success: false, message: msg };
      }

      return { success: true, message: 'Account registered. Verification code sent.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error during sign up.' };
    }
  };

  const verifyOtp = async (email: string, otp: string) => {
    try {
      const res = await apiFetch('/api/auth/verify-otp/', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        }),
      });

      if (!res.success) {
        return { success: false, message: res.message || 'Invalid or expired OTP.' };
      }

      const resData = res.data;
      if (resData?.tokens?.access) {
        const accessToken = resData.tokens.access;
        const refreshToken = resData.tokens.refresh || '';
        const userId = String(resData.userId || 'usr-reg');
        const fullName = resData.fullName || 'Verified Member';
        const phone = resData.phone_number || resData.phone || (await Storage.getItem('flyora_user_phone')) || '';

        clearApiCache();
        await Storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
        if (refreshToken) {
          await Storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
        } else {
          await Storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
        }
        await Storage.setItem(STORAGE_KEYS.USER_ID, userId);
        await Storage.setItem(STORAGE_KEYS.USER_NAME, fullName);
        await Storage.setItem(STORAGE_KEYS.USER_EMAIL, email);
        if (phone) await Storage.setItem('flyora_user_phone', phone);
        await Storage.removeItem(STORAGE_KEYS.USER_AVATAR);
        await Storage.setItem(STORAGE_KEYS.KYC_STATUS, 'NOT_SUBMITTED');

        setToken(accessToken);
        setUser({
          id: userId,
          fullName,
          email,
          phone,
          role: 'sender',
          kycStatus: 'NOT_SUBMITTED',
        } as any);
        setKycStatus('NOT_SUBMITTED');
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.message || 'OTP verification failed.' };
    }
  };

  const quickDemoLogin = async (role: 'sender' | 'traveler') => {
    setIsLoading(true);
    const isSender = role === 'sender';
    const demoUser: UserProfile = {
      id: isSender ? 'usr-sender-demo' : 'usr-traveler-demo',
      fullName: isSender ? 'Vedant Panchal' : 'Akash Sharma',
      email: isSender ? 'sender@flyorago.me' : 'traveler@flyorago.me',
      role,
      kycStatus: 'APPROVED',
      trustScore: 4.96,
      completedDeliveries: isSender ? 18 : 6,
      completedTrips: isSender ? 2 : 24,
    };

    const dummyToken = 'flyora_demo_authenticated_session';
    clearApiCache();
    await Storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, dummyToken);
    await Storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    await Storage.removeItem(STORAGE_KEYS.USER_AVATAR);
    await Storage.setItem(STORAGE_KEYS.USER_ID, demoUser.id);
    await Storage.setItem(STORAGE_KEYS.USER_NAME, demoUser.fullName);
    await Storage.setItem(STORAGE_KEYS.USER_EMAIL, demoUser.email);
    await Storage.setItem(STORAGE_KEYS.USER_ROLE, role);
    await Storage.setItem(STORAGE_KEYS.KYC_STATUS, 'APPROVED');

    setToken(dummyToken);
    setUser(demoUser);
    setCurrentRole(role);
    setKycStatus('APPROVED');
    setIsLoading(false);
  };

  const updateKycStatus = async (status: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED') => {
    setKycStatus(status);
    await Storage.setItem(STORAGE_KEYS.KYC_STATUS, status);
    if (user) {
      setUser({ ...user, kycStatus: status });
    }
  };

  const updateUserAvatar = async (avatarUrl: string) => {
    const clean = (avatarUrl || '').trim();
    if (clean) {
      await Storage.setItem(STORAGE_KEYS.USER_AVATAR, clean);
    } else {
      await Storage.removeItem(STORAGE_KEYS.USER_AVATAR);
    }
    setUser((prev: any) => (prev ? { ...prev, avatarUrl: clean || undefined } : prev));
  };

  const switchRole = () => {
    const nextRole = currentRole === 'sender' ? 'traveler' : 'sender';
    setCurrentRole(nextRole);
    Storage.setItem(STORAGE_KEYS.USER_ROLE, nextRole);
  };

  const logout = async () => {
    clearApiCache();
    await Storage.clearAuthSession();
    await Storage.removeItem('flyora_user_phone');
    await Storage.removeItem('flyora_user_currency');
    setToken(null);
    setUser(null);
    setKycStatus('NOT_SUBMITTED');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token),
        isLoading,
        kycStatus,
        currentRole,
        login,
        loginWithGoogle,
        signup,
        verifyOtp,
        logout,
        quickDemoLogin,
        updateKycStatus,
        updateUserAvatar,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
