import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { auth } from "./firebase";

type AuthState = {
  loading: boolean;
  user: User | null;
};

const AuthContext = createContext<AuthState>({ loading: true, user: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ loading: true, user: null });

  useEffect(() => {
    return onAuthStateChanged(
      auth,
      (user) => {
        setState({ loading: false, user });
      },
      () => setState({ loading: false, user: null }),
    );
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
