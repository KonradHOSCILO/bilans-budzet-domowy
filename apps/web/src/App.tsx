import {
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
} from "firebase/auth";
import { FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { BudgetApp } from "./BudgetApp";
import { useAuth } from "./AuthContext";
import { auth } from "./firebase";

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Bilans - strona główna">
      <span className="brand-mark">
        <span />
      </span>
      <span>bilans</span>
    </Link>
  );
}

function AuthAside() {
  return (
    <aside className="auth-aside">
      <Brand />
      <section className="aside-report" aria-label="Przykładowa analiza miesięcznych wydatków">
        <header className="aside-report-head">
          <div>
            <span>Wydatki w czasie</span>
            <small>OSTATNIE 6 MIESIĘCY</small>
          </div>
          <strong>4 780,26 zł</strong>
        </header>
        <div className="aside-delta">
          <b>−6,8%</b>
          <span>względem sierpnia</span>
        </div>
        <div className="aside-chart">
          <div className="aside-scale">
            <span>6 tys.</span>
            <span>4 tys.</span>
            <span>2 tys.</span>
            <span>0</span>
          </div>
          <svg viewBox="0 0 560 230" role="img" aria-label="Wykres wydatków od kwietnia do września">
            <defs>
              <linearGradient id="authChartFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9dc7b9" stopOpacity=".42" />
                <stop offset="100%" stopColor="#9dc7b9" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g className="aside-grid">
              <line x1="0" y1="15" x2="560" y2="15" />
              <line x1="0" y1="75" x2="560" y2="75" />
              <line x1="0" y1="135" x2="560" y2="135" />
              <line x1="0" y1="195" x2="560" y2="195" />
            </g>
            <path
              className="aside-area"
              d="M0 142 C45 135 70 92 112 104 S184 153 224 121 S296 55 336 72 S410 139 448 111 S520 57 560 76 L560 195 L0 195 Z"
            />
            <path
              className="aside-line"
              d="M0 142 C45 135 70 92 112 104 S184 153 224 121 S296 55 336 72 S410 139 448 111 S520 57 560 76"
            />
            {[
              [0, 142],
              [112, 104],
              [224, 121],
              [336, 72],
              [448, 111],
              [560, 76],
            ].map(([cx, cy]) => (
              <circle key={cx} cx={cx} cy={cy} r="4" />
            ))}
          </svg>
          <div className="aside-months">
            <span>KWI</span>
            <span>MAJ</span>
            <span>CZE</span>
            <span>LIP</span>
            <span>SIE</span>
            <span>WRZ</span>
          </div>
        </div>
        <footer className="aside-report-foot">
          <div>
            <span>Wpływy</span>
            <strong>8 450 zł</strong>
          </div>
          <div>
            <span>Wydatki</span>
            <strong>4 780 zł</strong>
          </div>
          <div>
            <span>Bilans</span>
            <strong>3 670 zł</strong>
          </div>
        </footer>
      </section>
      <p className="auth-note">Przykładowe dane · wrzesień 2026</p>
    </aside>
  );
}

function AuthPage({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell">
      <AuthAside />
      <section className="auth-content">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        {children}
      </section>
    </main>
  );
}

const passwordRules = [
  { test: (value: string) => value.length >= 12, message: "co najmniej 12 znaków" },
  { test: (value: string) => /[a-ząćęłńóśźż]/u.test(value), message: "mała litera" },
  { test: (value: string) => /[A-ZĄĆĘŁŃÓŚŹŻ]/u.test(value), message: "wielka litera" },
  { test: (value: string) => /\d/u.test(value), message: "cyfra" },
  { test: (value: string) => /[^\p{L}\p{N}\s]/u.test(value), message: "znak specjalny" },
];

function validatePassword(password: string) {
  return passwordRules.filter((rule) => !rule.test(password)).map((rule) => rule.message);
}

function authErrorMessage(error: unknown, action: "login" | "register" | "reset") {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";

  if (code === "auth/too-many-requests") return "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.";
  if (code === "auth/network-request-failed") return "Nie udało się połączyć z usługą logowania.";
  if (code === "auth/weak-password") return "Hasło nie spełnia wymagań bezpieczeństwa.";

  const messages = {
    login: "Nieprawidłowy e-mail lub hasło.",
    register: "Nie udało się utworzyć konta. Sprawdź dane lub użyj innego adresu.",
    reset: "Jeżeli konto istnieje, wysłaliśmy wiadomość do zmiany hasła.",
  };
  return messages[action];
}

function LoadingScreen() {
  return (
    <main className="route-loading" aria-live="polite">
      Sprawdzamy sesję…
    </main>
  );
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user?.emailVerified) return <Navigate to="/dashboard" replace />;
  return children;
}

function RequireVerifiedUser({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!user.emailVerified) return <Navigate to="/potwierdz-email" replace />;
  return children;
}

function AuthLayout({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const isRegister = mode === "register";
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    if (isRegister) {
      const missingRules = validatePassword(password);
      if (missingRules.length > 0) {
        setFormError(`Hasło musi zawierać: ${missingRules.join(", ")}.`);
        return;
      }
      if (password !== form.get("confirmPassword")) {
        setFormError("Hasła muszą być takie same.");
        return;
      }
    }

    setPending(true);
    setFormError("");

    try {
      if (isRegister) {
        const firstName = String(form.get("firstName") ?? "").trim();
        const lastName = String(form.get("lastName") ?? "").trim();
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const displayName = `${firstName} ${lastName}`.trim();
        let verificationSent = true;
        try {
          await updateProfile(credential.user, { displayName });
        } catch {
          // Brak nazwy profilu nie może zablokować weryfikacji nowego konta.
        }
        try {
          await sendEmailVerification(credential.user, {
            url: `${window.location.origin}/potwierdz-email`,
          });
        } catch {
          verificationSent = false;
        }
        navigate("/potwierdz-email", { replace: true, state: { verificationSent } });
      } else {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        navigate(credential.user.emailVerified ? "/dashboard" : "/potwierdz-email", { replace: true });
      }
    } catch (error) {
      setFormError(authErrorMessage(error, isRegister ? "register" : "login"));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthPage>
      <div className="auth-card">
        <header>
          <p className="section-kicker">{isRegister ? "NOWE KONTO" : "WITAJ PONOWNIE"}</p>
          <h2>{isRegister ? "Załóż konto" : "Zaloguj się"}</h2>
          <p>
            {isRegister
              ? "Zacznij prowadzić swój budżet w kilka minut."
              : "Wprowadź dane, aby przejść do swojego budżetu."}
          </p>
        </header>

        <form onSubmit={submit}>
          {isRegister && (
            <div className="form-columns">
              <label>
                Imię
                <input
                  name="firstName"
                  placeholder="Anna"
                  autoComplete="given-name"
                  maxLength={80}
                  required
                />
              </label>
              <label>
                Nazwisko
                <input
                  name="lastName"
                  placeholder="Nowak"
                  autoComplete="family-name"
                  maxLength={100}
                  required
                />
              </label>
            </div>
          )}
          <label>
            Adres e-mail
            <input
              name="email"
              type="email"
              placeholder="anna.nowak@email.pl"
              autoComplete="email"
              maxLength={320}
              required
            />
          </label>
          <label>
            <span className="label-row">
              Hasło {!isRegister && <Link to="/reset-hasla">Nie pamiętam hasła</Link>}
            </span>
            <span className="password-field">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder={isRegister ? "Minimum 12 znaków" : "Wpisz swoje hasło"}
                autoComplete={isRegister ? "new-password" : "current-password"}
                minLength={isRegister ? 12 : undefined}
                maxLength={128}
                required
              />
              <button type="button" onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? "Ukryj" : "Pokaż"}
              </button>
            </span>
          </label>
          {isRegister && (
            <label>
              Powtórz hasło
              <input
                name="confirmPassword"
                type="password"
                placeholder="Wpisz hasło ponownie"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
          )}
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={pending}>
            {pending ? "Proszę czekać…" : isRegister ? "Załóż konto" : "Zaloguj się"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Masz już konto?" : "Nie masz jeszcze konta?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Zaloguj się" : "Załóż konto"}</Link>
        </p>
      </div>
    </AuthPage>
  );
}

function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, user } = useAuth();
  const initialSendFailed =
    (location.state as { verificationSent?: boolean } | null)?.verificationSent === false;
  const [message, setMessage] = useState("");
  const [error, setError] = useState(
    initialSendFailed ? "Pierwsza wiadomość nie została wysłana. Użyj przycisku ponownej wysyłki." : "",
  );
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useState(initialSendFailed ? 0 : 60);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!loading && !user) navigate("/login", { replace: true });
    if (user?.emailVerified) navigate("/dashboard", { replace: true });
  }, [loading, navigate, user]);

  async function checkVerification() {
    if (!user) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await reload(user);
      await user.getIdToken(true);
      if (auth.currentUser?.emailVerified) {
        navigate("/dashboard", { replace: true });
      } else {
        setError("Adres nie został jeszcze potwierdzony. Otwórz link z wiadomości e-mail.");
      }
    } catch {
      setError("Nie udało się odświeżyć stanu konta. Spróbuj ponownie.");
    } finally {
      setPending(false);
    }
  }

  async function resendVerification() {
    if (!user || cooldown > 0) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await sendEmailVerification(user, { url: `${window.location.origin}/potwierdz-email` });
      setCooldown(60);
      setMessage("Nowa wiadomość została wysłana.");
    } catch (sendError) {
      setError(authErrorMessage(sendError, "register"));
    } finally {
      setPending(false);
    }
  }

  async function changeAccount() {
    await signOut(auth);
    navigate("/login", { replace: true });
  }

  if (loading || !user) return <LoadingScreen />;

  return (
    <AuthPage>
      <section className="auth-card utility-card">
        <span className="mail-symbol">@</span>
        <p className="section-kicker">POTWIERDŹ ADRES</p>
        <h1>Sprawdź swoją skrzynkę</h1>
        <p>
          Wysłaliśmy bezpieczny link weryfikacyjny na <strong>{user.email}</strong>.
        </p>
        <p className="verification-help">
          Kliknij link w wiadomości, a następnie wróć tutaj. Dostęp do danych budżetowych pozostaje
          zablokowany do chwili potwierdzenia adresu.
        </p>
        {message && (
          <p className="form-success" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary-button" type="button" onClick={checkVerification} disabled={pending}>
          Już potwierdziłem adres
        </button>
        <p className="resend">
          Wiadomość nie dotarła?{" "}
          <button type="button" onClick={resendVerification} disabled={pending || cooldown > 0}>
            {cooldown > 0 ? `Wyślij ponownie za 00:${String(cooldown).padStart(2, "0")}` : "Wyślij ponownie"}
          </button>
        </p>
        <button className="back-link link-button" type="button" onClick={changeAccount}>
          ← Użyj innego konta
        </button>
      </section>
    </AuthPage>
  );
}

function ResetPassword() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setError("");
    setMessage("");
    try {
      await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}/login` });
      setMessage("Jeżeli konto istnieje, wysłaliśmy wiadomość do zmiany hasła.");
    } catch (resetError) {
      const result = authErrorMessage(resetError, "reset");
      if (result.includes("Jeżeli konto istnieje")) setMessage(result);
      else setError(result);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthPage>
      <section className="auth-card utility-card reset-card">
        <p className="section-kicker">ODZYSKIWANIE KONTA</p>
        <h1>Ustaw nowe hasło</h1>
        <p>Podaj adres użyty podczas rejestracji.</p>
        <form onSubmit={submit}>
          <label>
            Adres e-mail
            <input name="email" type="email" autoComplete="email" maxLength={320} required />
          </label>
          {message && (
            <p className="form-success" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={pending}>
            {pending ? "Wysyłanie…" : "Wyślij wiadomość"}
          </button>
        </form>
        <Link className="back-link" to="/login">
          ← Wróć do logowania
        </Link>
      </section>
    </AuthPage>
  );
}

type EmailActionState = "loading" | "reset" | "success" | "error";

function EmailAction() {
  const location = useLocation();
  const actionStarted = useRef(false);
  const params = new URLSearchParams(location.search);
  const mode = params.get("mode");
  const actionCode = params.get("oobCode");
  const [state, setState] = useState<EmailActionState>("loading");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("Sprawdzamy poprawność linku…");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (actionStarted.current) return;
    actionStarted.current = true;

    async function handleAction() {
      if (!actionCode) {
        setMessage("Link jest niepełny. Poproś o wysłanie nowej wiadomości.");
        setState("error");
        return;
      }

      try {
        if (mode === "resetPassword") {
          setEmail(await verifyPasswordResetCode(auth, actionCode));
          setMessage("");
          setState("reset");
          return;
        }

        if (mode === "verifyEmail") {
          await applyActionCode(auth, actionCode);
          if (auth.currentUser) await reload(auth.currentUser);
          setMessage("Adres e-mail został potwierdzony. Możesz wrócić do aplikacji.");
          setState("success");
          return;
        }

        if (mode === "recoverEmail") {
          const info = await checkActionCode(auth, actionCode);
          await applyActionCode(auth, actionCode);
          setEmail(info.data.email ?? "");
          setMessage("Poprzedni adres e-mail konta został przywrócony.");
          setState("success");
          return;
        }

        setMessage("Ten rodzaj operacji nie jest obsługiwany.");
        setState("error");
      } catch {
        setMessage("Link jest nieprawidłowy, wygasł albo został już wykorzystany.");
        setState("error");
      }
    }

    void handleAction();
  }, [actionCode, mode]);

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!actionCode) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const repeatedPassword = String(form.get("confirmPassword") ?? "");
    const missingRules = validatePassword(password);

    if (missingRules.length > 0) {
      setMessage(`Hasło musi zawierać: ${missingRules.join(", ")}.`);
      return;
    }
    if (password !== repeatedPassword) {
      setMessage("Hasła muszą być takie same.");
      return;
    }

    setPending(true);
    setMessage("");
    try {
      await confirmPasswordReset(auth, actionCode, password);
      setMessage("Hasło zostało zmienione. Możesz się teraz zalogować.");
      setState("success");
    } catch {
      setMessage("Nie udało się zmienić hasła. Link mógł wygasnąć lub zostać już wykorzystany.");
      setState("error");
    } finally {
      setPending(false);
    }
  }

  const title =
    mode === "resetPassword"
      ? "Ustaw nowe hasło"
      : mode === "recoverEmail"
        ? "Przywracanie adresu"
        : "Potwierdzenie adresu";

  return (
    <AuthPage>
      <section className="auth-card utility-card action-card">
        <span className="mail-symbol">{mode === "resetPassword" ? "••" : "@"}</span>
        <p className="section-kicker">BEZPIECZEŃSTWO KONTA</p>
        <h1>{title}</h1>

        {state === "loading" && (
          <p className="action-message" role="status">
            {message}
          </p>
        )}

        {state === "reset" && (
          <form onSubmit={savePassword}>
            <p className="action-account">
              Konto: <strong>{email}</strong>
            </p>
            <label>
              Nowe hasło
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <label>
              Powtórz nowe hasło
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            {message && (
              <p className="form-error" role="alert">
                {message}
              </p>
            )}
            <button className="primary-button" type="submit" disabled={pending}>
              {pending ? "Zapisywanie…" : "Zapisz nowe hasło"}
            </button>
          </form>
        )}

        {state === "success" && (
          <>
            <p className="form-success action-result" role="status">
              {message}
            </p>
            {email && mode === "recoverEmail" && (
              <p className="action-account">
                Przywrócony adres: <strong>{email}</strong>
              </p>
            )}
            <Link className="primary-button button-link" to="/login">
              Przejdź do logowania
            </Link>
          </>
        )}

        {state === "error" && (
          <>
            <p className="form-error action-result" role="alert">
              {message}
            </p>
            <Link
              className="primary-button button-link"
              to={mode === "resetPassword" ? "/reset-hasla" : "/login"}
            >
              {mode === "resetPassword" ? "Wyślij nowy link" : "Wróć do logowania"}
            </Link>
          </>
        )}
      </section>
    </AuthPage>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <AuthLayout mode="login" />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <AuthLayout mode="register" />
          </PublicOnly>
        }
      />
      <Route
        path="/reset-hasla"
        element={
          <PublicOnly>
            <ResetPassword />
          </PublicOnly>
        }
      />
      <Route path="/akcja-konta" element={<EmailAction />} />
      <Route path="/potwierdz-email" element={<VerifyEmail />} />
      <Route path="/potwierdz-kod" element={<Navigate to="/potwierdz-email" replace />} />
      {["/dashboard", "/transakcje", "/budzet", "/kategorie", "/import", "/rachunki", "/ustawienia"].map(
        (path) => (
          <Route
            key={path}
            path={path}
            element={
              <RequireVerifiedUser>
                <BudgetApp />
              </RequireVerifiedUser>
            }
          />
        ),
      )}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
