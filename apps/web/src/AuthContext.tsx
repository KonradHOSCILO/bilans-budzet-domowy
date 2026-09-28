import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { auth, authPersistenceReady } from "./firebase";

type AuthState = {
  loading: boolean;
  user: User | null;
};

const AuthContext = createContext<AuthState>({ loading: true, user: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ loading: true, user: null });

  useEffect(() => {
    let unsubscribe: () => void = () => undefined;
    let active = true;

    void authPersistenceReady
      .then(() => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(auth, (user) => {
          setState({ loading: false, user });
        });
      })
      .catch(() => {
        if (active) setState({ loading: false, user: null });
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo(() => state, [state]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
