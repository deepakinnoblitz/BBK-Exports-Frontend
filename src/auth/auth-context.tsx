  import { useLocation } from 'react-router';
import { useRef, useState, useEffect, useContext, useCallback, createContext } from 'react';

import { getCurrentUserInfo } from 'src/api/auth';

type UserType = {
  name: string;
  first_name: string;
  middle_name?: string;
  last_name?: string;
  full_name: string;
  username: string;
  email: string;
  time_zone?: string;
  user_image?: string;
  roles: string[];
  role_profile_name?: string;
  allowed_modules: string[];
  employee?: string;
  employee_name?: string;
  last_login?: string;
  user_status?: string;
  has_crm_permission?: boolean;
  permissions?: {
    custom_permissions_assigned: boolean;
    frontend_role: string | null;
    menus: { [key: string]: boolean };
    menu_mapping: { [key: string]: string };
    actions: {
      [key: string]: {
        view: boolean;
        create: boolean;
        edit: boolean;
        delete: boolean;
        export: boolean;
        import: boolean;
      };
    };
  };
};

type AuthContextType = {
  user: UserType | null;
  loading: boolean;
  setUser: (u: UserType | null) => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  setUser: () => { },
  refreshUser: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);
  const { pathname } = useLocation();
  const hasMountedRef = useRef(false);

  const refreshUser = useCallback(async () => {
    if (window.location.pathname.includes('/sign-in')) return;
    try {
      const updatedUser = await getCurrentUserInfo();
      if (updatedUser) {
        setUser(updatedUser);
      } else {
        setUser(null);
        if (!window.location.pathname.includes('/sign-in')) {
          window.location.href = '/sign-in';
        }
      }
    } catch {
      // Keep existing user state if background network request fails
    }
  }, []);

  useEffect(() => {
    if (window.location.pathname.includes('/sign-in')) {
      setLoading(false);
      hasMountedRef.current = true;
      return;
    }

    getCurrentUserInfo()
      .then(setUser)
      .finally(() => {
        setLoading(false);
        hasMountedRef.current = true;
      });
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    refreshUser();
  }, [pathname, refreshUser]);

  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (!document.hidden) {
        refreshUser();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const intervalId = window.setInterval(() => {
      if (!document.hidden && !window.location.pathname.includes('/sign-in')) {
        refreshUser();
      }
    }, 10000);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ user, loading, setUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);