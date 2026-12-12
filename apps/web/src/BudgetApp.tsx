import {
  BarChart3,
  CalendarClock,
  Download,
  ChevronLeft,
  ChevronRight,
  FileUp,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Pencil,
  ReceiptText,
  Search,
  Settings,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  type Category,
  categoryName,
  categoryRoots,
  categoryChildren,
  CategoryOptions,
  categorySearchKey,
  CategoryPicker,
} from "./CategoryPicker";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiDownload, apiRequest } from "./api";
import { useAuth } from "./AuthContext";
import { auth } from "./firebase";

type Account = {
  id: string;
  name: string;
  type: "BANK" | "CASH" | "SAVINGS";
  institution: string | null;
  openingBalance: number;
  currentBalance: number;
  currency: string;
};

type ImportRow = {
  date: string;
  bookingDate?: string;
  description: string;
  amount: string;
  bankCategory?: string;
  counterparty?: string;
  bankTransactionId?: string;
  categoryId?: string;
};
type ImportPreview = {
  fileName: string;
  fileHash: string;
  format: "CSV" | "HTML" | "PDF";
  sourceBank: "MBANK" | "ERSTE";
  rows: ImportRow[];
};

type Transaction = {
  id: string;
  amount: number;
  transactionDate: string;
  originalDescription: string;
  source: "MANUAL" | "IMPORT" | "DEMO";
  addedTime: string | null;
  note: string | null;
  account: Account;
  category: Category | null;
};

type TransactionPageData = {
  items: Transaction[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

type DashboardData = {
  accountCount: number;
  balance: number;
  income: number;
  expenses: number;
  savings: number;
  recent: Transaction[];
};

type Profile = {
  firstName: string;
  lastName: string;
  email: string;
  createdAt: string;
};

type BudgetRow = {
  id: string;
  category: Category;
  planned: number;
  actual: number;
  difference: number;
  status: "W limicie" | "Przekroczony";
  comment: string | null;
};

type BudgetData = {
  month: string;
  categories: Category[];
  rows: BudgetRow[];
  plannedTotal: number;
  budgetedExpenses: number;
  allExpenses: number;
};

type RecurringTransaction = {
  id: string;
  amount: number;
  description: string;
  startDate: string;
  nextOccurrence: string;
  active: boolean;
  account: Account;
  category: Category | null;
};

const navigation = [
  [LayoutDashboard, "Pulpit", "/dashboard"],
  [ReceiptText, "Transakcje", "/transakcje"],
  [BarChart3, "Budżet", "/budzet"],
  [FolderTree, "Kategorie", "/kategorie"],
  [FileUp, "Import", "/import"],
  [WalletCards, "Rachunki", "/rachunki"],
] as const;

const money = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });
const date = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" });
const time = new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit" });
const monthName = new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric" });

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function currentDateValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function shiftMonth(value: string, amount: number) {
  const [year, month] = value.split("-").map(Number);
  const next = new Date(year, month - 1 + amount, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
}

function Brand() {
  return (
    <Link to="/dashboard" className="brand" aria-label="Bilans - pulpit">
      <span className="brand-mark">
        <span />
      </span>
      <span>bilans</span>
    </Link>
  );
}

function Sidebar({ open, close }: { open: boolean; close: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.displayName?.trim() || "Użytkownik";
  const initials =
    displayName
      .split(/\s+/u)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";

  async function logout() {
    await signOut(auth);
    navigate("/login", { replace: true });
  }

  return (
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="sidebar-head">
        <Brand />
        <button className="sidebar-close" onClick={close} aria-label="Zamknij menu">
          <X />
        </button>
      </div>
      <nav>
        <p className="nav-label">MENU</p>
        {navigation.map(([Icon, label, path]) => (
          <NavLink
            to={path}
            key={path}
            onClick={close}
            className={({ isActive }) => (isActive ? "active" : "")}
          >
            <Icon size={19} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <NavLink to="/ustawienia" onClick={close} className={({ isActive }) => (isActive ? "active" : "")}>
          <Settings size={19} />
          <span>Ustawienia</span>
        </NavLink>
        <div className="profile-mini">
          <span className="avatar">{initials}</span>
          <div>
            <strong>{displayName}</strong>
            <small>{user?.email}</small>
          </div>
          <button className="logout-button" type="button" onClick={logout} aria-label="Wyloguj się">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function AppLayout({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} close={() => setMenuOpen(false)} />
      {menuOpen && (
        <button className="sidebar-overlay" aria-label="Zamknij menu" onClick={() => setMenuOpen(false)} />
      )}
      <main className="dashboard">
        <header className="dashboard-topbar">
          <button className="menu-button" onClick={() => setMenuOpen(true)} aria-label="Otwórz menu">
            <Menu />
          </button>
          <div>
            <p className="today">{date.format(new Date())}</p>
            <h1>{title}</h1>
          </div>
          {actions && <div className="top-actions">{actions}</div>}
        </header>
        {children}
      </main>
    </div>
  );
}

function Status({ loading, error }: { loading: boolean; error: string }) {
  if (loading) return <section className="panel state-panel">Wczytywanie danych…</section>;
  if (error) return <section className="panel state-panel error-state">{error}</section>;
  return null;
}

function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<DashboardData>("/dashboard")
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, []);
  const firstName = user?.displayName?.trim().split(/\s+/u)[0] || "Użytkowniku";
  return (
    <AppLayout
      title={`Dzień dobry, ${firstName}`}
      actions={
        <>
          <Link className="outline-button button-link" to="/import">
            <FileUp size={17} /> Importuj
          </Link>
          <Link className="primary-compact button-link" to="/transakcje">
            <Plus size={18} /> Dodaj transakcję
          </Link>
        </>
      }
    >
      <Status loading={!data && !error} error={error} />
      {data && (
        <>
          <section className="summary-grid" aria-label="Podsumowanie miesiąca">
            <article className="balance-card primary-summary">
              <div className="summary-title">
                <span>Dostępne środki</span>
                <WalletCards size={18} />
              </div>
              <strong>{money.format(data.balance)}</strong>
              <p>
                na {data.accountCount} {data.accountCount === 1 ? "rachunku" : "rachunkach"}
              </p>
              <div className="summary-meta">
                <span>{money.format(data.income)}</span>
                <small>wpływy w tym miesiącu</small>
              </div>
            </article>
            <article className="balance-card">
              <div className="summary-title">
                <span>Wydatki w tym miesiącu</span>
                <ReceiptText size={18} />
              </div>
              <strong>{money.format(data.expenses)}</strong>
              <p>ze wszystkich rachunków</p>
            </article>
            <article className="balance-card">
              <div className="summary-title">
                <span>Bilans miesiąca</span>
                <BarChart3 size={18} />
              </div>
              <strong>{money.format(data.savings)}</strong>
              <p>wpływy minus wydatki</p>
            </article>
          </section>
          {data.accountCount === 0 ? (
            <section className="panel empty-state">
              <WalletCards size={32} />
              <h2>Zacznij od pierwszego rachunku</h2>
              <p>
                Dodaj konto bankowe, gotówkę albo konto oszczędnościowe. Potem zapiszesz pierwszą transakcję.
              </p>
              <Link className="primary-compact button-link" to="/rachunki">
                <Plus size={17} /> Dodaj rachunek
              </Link>
            </section>
          ) : (
            <section className="panel transactions-panel">
              <header className="panel-head">
                <div>
                  <h2>Ostatnie transakcje</h2>
                  <p>Najnowsze operacje ze wszystkich rachunków</p>
                </div>
                <Link to="/transakcje">Zobacz wszystkie →</Link>
              </header>
              <TransactionRows transactions={data.recent} />
            </section>
          )}
        </>
      )}
    </AppLayout>
  );
}

function TransactionRows({
  transactions,
  onDelete,
  onEdit,
}: {
  transactions: Transaction[];
  onDelete?: (id: string) => void;
  onEdit?: (transaction: Transaction) => void;
}) {
  if (transactions.length === 0)
    return <div className="inline-empty">Nie zapisano jeszcze żadnej transakcji.</div>;
  const actions = Boolean(onDelete || onEdit);
  return (
    <div className="transactions-table" role="table">
      <div className="transaction-row table-header" role="row">
        <span>Transakcja</span>
        <span>Data i godzina</span>
        <span>Kategoria</span>
        <span>Kwota</span>
        {actions && <span />}
      </div>
      {transactions.map((transaction) => (
        <div className={`transaction-row ${actions ? "with-action" : ""}`} role="row" key={transaction.id}>
          <div className="merchant">
            <span className="merchant-icon">{transaction.originalDescription[0]?.toUpperCase()}</span>
            <div>
              <strong>{transaction.originalDescription}</strong>
              <small>{transaction.account.name}</small>
            </div>
          </div>
          <span className="cell-muted transaction-date">
            {date.format(new Date(transaction.transactionDate))}
            {transaction.addedTime && <small>dodano o {time.format(new Date(transaction.addedTime))}</small>}
          </span>
          <span>
            {transaction.category ? (
              <span className="category-chip">
                <i style={{ background: transaction.category.color }} />
                {categoryName(transaction.category)}
              </span>
            ) : (
              <span className="cell-muted">Bez kategorii</span>
            )}
          </span>
          <strong className={transaction.amount >= 0 ? "amount income" : "amount"}>
            {money.format(transaction.amount)}
          </strong>
          {actions && (
            <div className="transaction-actions">
              {onEdit && (
                <button
                  className="icon-button"
                  type="button"
                  onClick={() => onEdit(transaction)}
                  aria-label={`Edytuj transakcję ${transaction.originalDescription}`}
                >
                  <Pencil size={16} />
                </button>
              )}
              {onDelete && transaction.source === "MANUAL" && (
                <button
                  className="icon-danger"
                  type="button"
                  onClick={() => onDelete(transaction.id)}
                  aria-label={`Usuń transakcję ${transaction.originalDescription}`}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = () =>
    apiRequest<Account[]>("/accounts")
      .then(setAccounts)
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  useEffect(() => {
    void load();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      await apiRequest("/accounts", {
        method: "POST",
        body: JSON.stringify({
          name: values.get("name"),
          type: values.get("type"),
          institution: values.get("institution"),
          openingBalance: values.get("openingBalance"),
        }),
      });
      form.reset();
      setMessage("Rachunek został dodany.");
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  return (
    <AppLayout title="Rachunki">
      <Status loading={loading} error={error && accounts.length === 0 ? error : ""} />
      {!loading && (
        <div className="content-grid">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Twoje rachunki</h2>
                <p>Salda obejmują saldo początkowe i zapisane transakcje</p>
              </div>
            </header>
            <div className="account-list">
              {accounts.length === 0 ? (
                <div className="inline-empty">Nie masz jeszcze żadnego rachunku.</div>
              ) : (
                accounts.map((account) => (
                  <article className="account-card" key={account.id}>
                    <div>
                      <span>
                        {account.type === "BANK"
                          ? "Konto bankowe"
                          : account.type === "CASH"
                            ? "Gotówka"
                            : "Oszczędności"}
                      </span>
                      <h3>{account.name}</h3>
                      <p>{account.institution || "Bez wskazanej instytucji"}</p>
                    </div>
                    <strong>{money.format(account.currentBalance)}</strong>
                  </article>
                ))
              )}
            </div>
          </section>
          <section className="panel form-panel">
            <h2>Dodaj rachunek</h2>
            <form className="app-form" onSubmit={submit}>
              <label>
                Nazwa
                <input name="name" maxLength={100} required />
              </label>
              <label>
                Rodzaj
                <select name="type" defaultValue="BANK">
                  <option value="BANK">Konto bankowe</option>
                  <option value="CASH">Gotówka</option>
                  <option value="SAVINGS">Konto oszczędnościowe</option>
                </select>
              </label>
              <label>
                Bank lub instytucja
                <input name="institution" maxLength={100} />
              </label>
              <label>
                Saldo początkowe
                <input name="openingBalance" type="number" step="0.01" defaultValue="0.00" required />
              </label>
              {message && <p className="form-success">{message}</p>}
              {error && <p className="form-error">{error}</p>}
              <button className="primary-button" type="submit">
                Dodaj rachunek
              </button>
            </form>
          </section>
        </div>
      )}
    </AppLayout>
  );
}

function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = () =>
    apiRequest<Category[]>("/categories")
      .then(setCategories)
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  useEffect(() => {
    void load();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await apiRequest("/categories", {
        method: "POST",
        body: JSON.stringify({
          name: data.get("name"),
          color: data.get("color"),
          parentId: data.get("parentId") || undefined,
        }),
      });
      form.reset();
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function remove(category: Category) {
    if (
      !window.confirm(`Usunąć kategorię „${category.name}”? Wcześniejsze transakcje zachowają ją w historii.`)
    )
      return;
    try {
      setError("");
      await apiRequest(`/categories/${category.id}`, { method: "DELETE" });
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  const roots = categoryRoots(categories);
  return (
    <AppLayout title="Kategorie">
      <Status loading={loading} error={error && categories.length === 0 ? error : ""} />
      {!loading && (
        <div className="content-grid">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Grupy i podkategorie</h2>
                <p>Własne pozycje mają delikatne zielone tło i można je usunąć. Kategorie bazowe są stałe.</p>
              </div>
            </header>
            <div className="category-groups">
              {roots.map((root) => (
                <article
                  key={root.id}
                  className={`category-group ${root.isSystem ? "" : "category-group-custom"}`}
                >
                  <header>
                    <i style={{ background: root.color }} />
                    <strong>{root.name}</strong>
                    {!root.isSystem && (
                      <button
                        className="category-remove"
                        onClick={() => remove(root)}
                        title="Usuń grupę"
                        aria-label={`Usuń grupę ${root.name}`}
                      >
                        ×
                      </button>
                    )}
                  </header>
                  <div>
                    {categoryChildren(categories, root.id).map((category) => (
                      <span
                        className={`category-token ${category.isSystem ? "" : "category-token-custom"}`}
                        key={category.id}
                      >
                        {category.name}
                        {!category.isSystem && (
                          <button
                            className="category-remove"
                            onClick={() => remove(category)}
                            title="Usuń podkategorię"
                            aria-label={`Usuń podkategorię ${category.name}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="panel form-panel">
            <h2>Nowa kategoria</h2>
            <form className="app-form" onSubmit={submit}>
              <label>
                Nazwa
                <input name="name" maxLength={80} required />
              </label>
              <label>
                Grupa
                <select name="parentId">
                  <option value="">Nowa grupa główna</option>
                  {roots.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Kolor
                <span className="color-picker">
                  <input
                    name="color"
                    type="color"
                    defaultValue="#3D7A68"
                    required
                    aria-label="Wybierz kolor kategorii"
                  />
                </span>
              </label>
              {error && <p className="form-error">{error}</p>}
              <button className="primary-button" type="submit">
                Dodaj kategorię
              </button>
            </form>
          </section>
        </div>
      )}
    </AppLayout>
  );
}

function ImportPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [search, setSearch] = useState("");
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void Promise.all([apiRequest<Account[]>("/accounts"), apiRequest<Category[]>("/categories")])
      .then(([a, c]) => {
        setAccounts(a);
        setCategories(c);
        setAccountId(a[0]?.id ?? "");
      })
      .catch((reason: Error) => setError(reason.message));
  }, []);
  const readFile = useCallback(
    async (file: File) => {
      if (busy) return;
      if (!accountId) {
        setError("Najpierw dodaj rachunek.");
        return;
      }
      setError("");
      setResult("");
      setPreview(null);
      setSearch("");
      setFileName(file.name);
      if (!/\.(csv|html?|pdf)$/i.test(file.name)) {
        setError("Wybierz plik CSV, HTML lub PDF.");
        return;
      }
      if (file.size > 3_000_000) {
        setError("Plik może mieć maksymalnie 3 MB.");
        return;
      }
      setBusy(true);
      try {
        const contentBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(new Error("Nie udało się odczytać pliku."));
          reader.readAsDataURL(file);
        });
        const data = await apiRequest<ImportPreview>("/imports/preview", {
          method: "POST",
          body: JSON.stringify({ fileName: file.name, contentBase64 }),
        });
        setPreview(data);
      } catch (reason) {
        setError((reason as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [accountId, busy],
  );
  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
    const enter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const leave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      const file = event.dataTransfer?.files[0];
      if (file) void readFile(file);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [readFile]);
  async function commit() {
    if (!preview || !accountId) return;
    setBusy(true);
    setError("");
    try {
      const data = await apiRequest<{ imported: number; duplicates: number; alreadyImported: boolean }>(
        "/imports/commit",
        {
          method: "POST",
          body: JSON.stringify({
            accountId,
            fileHash: preview.fileHash,
            fileName: preview.fileName,
            format: preview.format,
            sourceBank: preview.sourceBank,
            rows: preview.rows,
          }),
        },
      );
      setResult(
        data.alreadyImported
          ? "Ten plik został już zaimportowany do wybranego rachunku."
          : `Zaimportowano ${data.imported} operacji. Pominięto ${data.duplicates} duplikatów.`,
      );
      setPreview(null);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const fallback = categories.find((category) => category.name === "Inne kategorie")?.id ?? "";
  const query = categorySearchKey(search.trim());
  const visibleRows =
    preview?.rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => {
        if (!query) return true;
        const assigned = categories.find((category) => category.id === (row.categoryId || fallback));
        return [
          row.date,
          row.description,
          row.amount,
          row.bankCategory,
          row.counterparty,
          assigned ? categoryName(assigned) : "",
        ].some((value) => categorySearchKey(value ?? "").includes(query));
      }) ?? [];
  return (
    <AppLayout title="Import transakcji">
      <div className="import-layout">
        <section className="panel form-panel">
          <h2>1. Wybierz rachunek i plik</h2>
          <p className="form-description">
            Wybierz wyciąg CSV lub PDF z mBanku albo Erste. Z mBanku możesz też wczytać HTML.
          </p>
          <div className="app-form">
            <label>
              Rachunek
              <select
                value={accountId}
                disabled={busy}
                onChange={(event) => setAccountId(event.target.value)}
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="import-file-field">
              <span>Plik bankowy</span>
              <input
                ref={fileInput}
                className="import-file-input"
                type="file"
                accept=".csv,.html,.htm,.pdf"
                disabled={busy || !accountId}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void readFile(file);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                className="import-dropzone"
                disabled={busy || !accountId}
                onClick={() => fileInput.current?.click()}
              >
                <FileUp size={27} />
                <strong>Przeciągnij plik lub kliknij, aby go wybrać</strong>
                <small>CSV, PDF lub HTML · maksymalnie 3 MB</small>
              </button>
              {fileName && <small className="import-file-name">Wybrany plik: {fileName}</small>}
            </div>
          </div>
          {!accountId && (
            <p>
              Najpierw <Link to="/rachunki">dodaj rachunek</Link>.
            </p>
          )}
          {busy && <p>Przetwarzanie pliku...</p>}
          {error && <p className="form-error">{error}</p>}
          {result && <p className="form-success">{result}</p>}
        </section>
        {preview && (
          <section className="panel import-review">
            <header className="panel-head">
              <div>
                <h2>2. Sprawdź operacje i kategorie</h2>
                <p>
                  {preview.sourceBank === "MBANK" ? "mBank" : "Erste"} · {preview.fileName} ·{" "}
                  {preview.rows.length} operacji. Kategorie można zmienić przed zapisem.
                </p>
              </div>
            </header>
            <div className="import-search">
              <Search size={17} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Szukaj operacji, kwoty lub kategorii"
                aria-label="Szukaj operacji"
              />
              <span>
                {visibleRows.length} z {preview.rows.length}
              </span>
            </div>
            <div className="import-table-wrap">
              <table className="import-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Operacja</th>
                    <th>Kwota</th>
                    <th>Kategoria</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(({ row, index }) => (
                    <tr key={`${index}-${row.date}`}>
                      <td>{row.date}</td>
                      <td>
                        <strong>{row.description}</strong>
                        {row.bankCategory && <small>Bank: {row.bankCategory}</small>}
                      </td>
                      <td className={Number(row.amount) >= 0 ? "income" : ""}>
                        {money.format(Number(row.amount))}
                      </td>
                      <td>
                        <CategoryPicker
                          categories={categories}
                          label={`Kategoria operacji ${index + 1}`}
                          value={row.categoryId || fallback}
                          onChange={(id) =>
                            setPreview((current) =>
                              current
                                ? {
                                    ...current,
                                    rows: current.rows.map((item, i) =>
                                      i === index ? { ...item, categoryId: id } : item,
                                    ),
                                  }
                                : current,
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleRows.length === 0 && (
                <p className="import-no-results">Nie znaleziono pasujących operacji.</p>
              )}
            </div>
            <div className="import-footer">
              <span>Nieprzypisane operacje trafią do „Inne kategorie”.</span>
              <button className="primary-button" onClick={() => void commit()} disabled={busy || !accountId}>
                Importuj {preview.rows.length} operacji
              </button>
            </div>
          </section>
        )}
      </div>
      {dragging && (
        <div className="import-drag-overlay" aria-hidden="true">
          <div>
            <FileUp size={42} />
            <strong>Upuść plik, aby rozpocząć import</strong>
            <span>CSV, PDF lub HTML</span>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function TransactionsPage() {
  const [activeTab, setActiveTab] = useState<"history" | "scheduled">("history");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
  const [recurringMonthly, setRecurringMonthly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [page, setPage] = useState(1);
  const [pageData, setPageData] = useState<TransactionPageData | null>(null);
  const load = async (requestedPage = page) => {
    setLoading(true);
    try {
      const [a, c, t, r] = await Promise.all([
        apiRequest<Account[]>("/accounts"),
        apiRequest<Category[]>("/categories"),
        apiRequest<TransactionPageData>(`/transactions?page=${requestedPage}`),
        apiRequest<RecurringTransaction[]>("/recurring-transactions"),
      ]);
      setAccounts(a);
      setCategories(c);
      setTransactions(t.items);
      setPageData(t);
      setPage(t.page);
      setRecurring(r);
      setError("");
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load(1);
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const imported = editing?.source === "IMPORT";
    const payload = {
      accountId: imported ? editing.account.id : data.get("accountId"),
      categoryId: data.get("categoryId") || undefined,
      direction: imported ? (editing.amount < 0 ? "EXPENSE" : "INCOME") : data.get("direction"),
      amount: imported ? Math.abs(editing.amount).toFixed(2) : data.get("amount"),
      date: editing ? data.get("date") : recurringMonthly ? data.get("date") : currentDateValue(),
      description: data.get("description"),
      note: data.get("note") || undefined,
    };
    try {
      await apiRequest(editing ? `/transactions/${editing.id}` : "/transactions", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(editing ? payload : { ...payload, recurringMonthly }),
      });
      if (!editing) {
        form.reset();
        setRecurringMonthly(false);
      }
      setEditing(null);
      setMessage(
        editing
          ? "Transakcja została zaktualizowana."
          : recurringMonthly
            ? "Transakcja i miesięczna powtarzalność zostały zapisane."
            : "Transakcja została zapisana.",
      );
      await load(page);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Usunąć tę ręczną transakcję?")) return;
    try {
      await apiRequest(`/transactions/${id}`, { method: "DELETE" });
      if (editing?.id === id) setEditing(null);
      await load(page);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function toggleRecurring(rule: RecurringTransaction) {
    try {
      await apiRequest(`/recurring-transactions/${rule.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !rule.active }),
      });
      await load(page);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function removeRecurring(id: string) {
    if (!window.confirm("Usunąć tę powtarzalność? Istniejące transakcje pozostaną bez zmian.")) return;
    try {
      await apiRequest(`/recurring-transactions/${id}`, { method: "DELETE" });
      await load(page);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function exportCsv() {
    setError("");
    try {
      const blob = await apiDownload("/transactions/export");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "transakcje.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  return (
    <AppLayout title="Transakcje">
      <div className="page-tabs" role="tablist">
        <button className={activeTab === "history" ? "active" : ""} onClick={() => setActiveTab("history")}>
          <ReceiptText size={17} /> Historia transakcji
        </button>
        <button
          className={activeTab === "scheduled" ? "active" : ""}
          onClick={() => setActiveTab("scheduled")}
        >
          <CalendarClock size={17} /> Transakcje zaplanowane
        </button>
      </div>
      <Status loading={loading} error={error && transactions.length === 0 ? error : ""} />
      {!loading &&
        (accounts.length === 0 ? (
          <section className="panel empty-state">
            <WalletCards size={32} />
            <h2>Najpierw dodaj rachunek</h2>
            <p>Każda transakcja musi należeć do rachunku.</p>
            <Link className="primary-compact button-link" to="/rachunki">
              Dodaj rachunek
            </Link>
          </section>
        ) : activeTab === "history" ? (
          <div className="content-grid transaction-layout">
            <section className="panel">
              <header className="panel-head">
                <div>
                  <h2>Historia transakcji</h2>
                  <p>Ręczne operacje mają godzinę dodania, importowane pokazują tylko datę</p>
                </div>
                <button className="outline-button" type="button" onClick={() => void exportCsv()}>
                  <Download size={16} /> Eksport CSV
                </button>
              </header>
              <TransactionRows
                transactions={transactions}
                onDelete={remove}
                onEdit={(transaction) => {
                  setEditing(transaction);
                  setRecurringMonthly(false);
                  setMessage("");
                  document
                    .getElementById("transaction-form")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              />
              {pageData && pageData.total > 0 && (
                <div className="transaction-pagination">
                  <span>
                    {(pageData.page - 1) * pageData.pageSize + 1} do{" "}
                    {Math.min(pageData.page * pageData.pageSize, pageData.total)} z {pageData.total}
                  </span>
                  <div>
                    <button
                      type="button"
                      disabled={pageData.page <= 1 || loading}
                      onClick={() => void load(pageData.page - 1)}
                    >
                      <ChevronLeft size={16} /> Poprzednia
                    </button>
                    <span>
                      Strona {pageData.page} z {pageData.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={pageData.page >= pageData.totalPages || loading}
                      onClick={() => void load(pageData.page + 1)}
                    >
                      Następna <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </section>
            <section className="panel form-panel" id="transaction-form">
              <h2>{editing ? "Edytuj transakcję" : "Dodaj transakcję"}</h2>
              {editing?.source === "IMPORT" && (
                <p className="form-hint">
                  Dla importowanej operacji możesz zmienić nazwę, kategorię i notatkę. Data, kwota i rachunek
                  pozostają zgodne z plikiem bankowym.
                </p>
              )}
              {editing?.source === "MANUAL" && (
                <p className="form-hint">
                  Zmiana tej operacji nie zmienia przyszłych transakcji cyklicznych.
                </p>
              )}
              <form key={editing?.id || "new"} className="app-form" onSubmit={submit}>
                <label>
                  Rodzaj
                  <select
                    name="direction"
                    defaultValue={editing ? (editing.amount < 0 ? "EXPENSE" : "INCOME") : "EXPENSE"}
                    disabled={editing?.source === "IMPORT"}
                  >
                    <option value="EXPENSE">Wydatek</option>
                    <option value="INCOME">Wpływ</option>
                  </select>
                </label>
                <label>
                  Rachunek
                  <select
                    name="accountId"
                    defaultValue={editing?.account.id}
                    disabled={editing?.source === "IMPORT"}
                    required
                  >
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Kwota
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={editing ? Math.abs(editing.amount).toFixed(2) : undefined}
                    readOnly={editing?.source === "IMPORT"}
                    required
                  />
                </label>
                <label>
                  Nazwa
                  <input
                    name="description"
                    defaultValue={editing?.originalDescription}
                    maxLength={500}
                    required
                  />
                </label>
                <label>
                  Kategoria
                  <select name="categoryId" defaultValue={editing?.category?.id || ""}>
                    <option value="">Bez kategorii</option>
                    <CategoryOptions categories={categories} />
                  </select>
                </label>
                <label>
                  Notatka
                  <textarea name="note" defaultValue={editing?.note || ""} maxLength={1000} />
                </label>
                {editing ? (
                  <label>
                    Data transakcji
                    <input
                      name="date"
                      type="date"
                      defaultValue={editing.transactionDate.slice(0, 10)}
                      readOnly={editing.source === "IMPORT"}
                      required
                    />
                  </label>
                ) : (
                  <>
                    <label className="checkbox-field">
                      <input
                        name="recurringMonthly"
                        type="checkbox"
                        checked={recurringMonthly}
                        onChange={(event) => setRecurringMonthly(event.target.checked)}
                      />
                      <span>
                        <strong>Powtarzaj co miesiąc</strong>
                        <small>Transakcja pojawi się automatycznie w wybranym dniu każdego miesiąca.</small>
                      </span>
                    </label>
                    {recurringMonthly && (
                      <label className="recurring-date">
                        Data transakcji
                        <input name="date" type="date" defaultValue={currentDateValue()} required />
                        <small>Ta data wyznacza dzień pierwszej i kolejnych transakcji.</small>
                      </label>
                    )}
                  </>
                )}
                {message && <p className="form-success">{message}</p>}
                {error && <p className="form-error">{error}</p>}
                <button className="primary-button" type="submit">
                  {editing ? "Zapisz zmiany" : "Zapisz transakcję"}
                </button>
                {editing && (
                  <button
                    className="outline-button"
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setError("");
                    }}
                  >
                    Anuluj edycję
                  </button>
                )}
              </form>
            </section>
          </div>
        ) : (
          <section className="panel scheduled-panel">
            <header className="panel-head">
              <div>
                <h2>Transakcje zaplanowane</h2>
                <p>Miesięczne wpływy i wydatki utworzone w formularzu transakcji</p>
              </div>
              <button onClick={() => setActiveTab("history")}>
                <Plus size={15} /> Dodaj transakcję
              </button>
            </header>
            <div className="scheduled-table">
              <div className="scheduled-row scheduled-head">
                <span>Nazwa</span>
                <span>Kategoria</span>
                <span>Następna data</span>
                <span>Kwota</span>
                <span>Status</span>
                <span />
              </div>
              {recurring.length === 0 ? (
                <div className="inline-empty">Nie masz jeszcze żadnej transakcji cyklicznej.</div>
              ) : (
                recurring.map((rule) => (
                  <div className="scheduled-row" key={rule.id}>
                    <div>
                      <strong>{rule.description}</strong>
                      <small>{rule.account.name}</small>
                    </div>
                    <span>{rule.category ? categoryName(rule.category) : "Bez kategorii"}</span>
                    <span>{date.format(new Date(rule.nextOccurrence))}</span>
                    <strong className={rule.amount >= 0 ? "amount income" : "amount"}>
                      {money.format(rule.amount)}
                    </strong>
                    <button
                      className={`schedule-toggle ${rule.active ? "active" : ""}`}
                      onClick={() => toggleRecurring(rule)}
                    >
                      {rule.active ? "Aktywna" : "Wstrzymana"}
                    </button>
                    <button
                      className="icon-danger"
                      onClick={() => removeRecurring(rule.id)}
                      aria-label="Usuń powtarzalność"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
            {error && <p className="form-error">{error}</p>}
          </section>
        ))}
    </AppLayout>
  );
}

function BudgetPage() {
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue());
  const [data, setData] = useState<BudgetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const budget = await apiRequest<BudgetData>(`/budgets?month=${selectedMonth}`);
      setData(budget);
      setError("");
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, [selectedMonth]);

  async function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      await apiRequest("/budgets", {
        method: "POST",
        body: JSON.stringify({
          month: selectedMonth,
          categoryId: values.get("categoryId"),
          plannedAmount: values.get("plannedAmount"),
          comment: values.get("comment") || undefined,
        }),
      });
      form.reset();
      setMessage("Budżet kategorii został zapisany.");
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }

  async function removeBudget(id: string) {
    if (!window.confirm("Usunąć ten limit z wybranego miesiąca?")) return;
    try {
      await apiRequest(`/budgets/${id}`, { method: "DELETE" });
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }

  const selectedDate = new Date(`${selectedMonth}-01T12:00:00`);
  return (
    <AppLayout title="Budżet">
      <Status loading={loading} error={!data ? error : ""} />
      {!loading && data && (
        <div className="budget-page-grid">
          <section className="panel budget-main">
            <header className="budget-header">
              <div>
                <h2>Budżety miesięczne</h2>
                <p>Ustal limit dla całej grupy albo pojedynczej podkategorii.</p>
              </div>
              <div className="month-switcher">
                <button
                  onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
                  aria-label="Poprzedni miesiąc"
                >
                  <ChevronLeft size={18} />
                </button>
                <strong>{monthName.format(selectedDate)}</strong>
                <button
                  onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
                  aria-label="Następny miesiąc"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </header>
            <div className="budget-summary">
              <span>
                Zaplanowano <strong>{money.format(data.plannedTotal)}</strong>
              </span>
              <span>
                W zaplanowanych <strong>{money.format(data.budgetedExpenses)}</strong>
              </span>
              <span>
                Wydatki wszystkie <strong>{money.format(data.allExpenses)}</strong>
              </span>
            </div>
            <div className="budget-progress-list">
              {data.rows.length === 0 ? (
                <div className="inline-empty">Nie ustawiono jeszcze budżetu na ten miesiąc.</div>
              ) : (
                data.rows.map((row) => {
                  const percentage = row.planned > 0 ? Math.round((row.actual / row.planned) * 100) : 0;
                  const fill = Math.min(percentage, 100);
                  const level = percentage >= 100 ? "full" : percentage >= 80 ? "warning" : "safe";
                  return (
                    <article className="budget-progress-card" key={row.id}>
                      <header>
                        <div>
                          <span className="category-chip">
                            <i style={{ background: row.category.color }} />
                            {categoryName(row.category)}
                          </span>
                          {row.comment && <small>{row.comment}</small>}
                        </div>
                        <button
                          className="icon-danger"
                          onClick={() => removeBudget(row.id)}
                          aria-label="Usuń budżet"
                        >
                          <Trash2 size={16} />
                        </button>
                      </header>
                      <div className="budget-progress-values">
                        <strong>{money.format(row.actual)}</strong>
                        <span>z {money.format(row.planned)}</span>
                        <b className={level === "full" ? "budget-negative" : "budget-positive"}>
                          {percentage}%
                        </b>
                      </div>
                      <div
                        className="budget-progress-track"
                        role="progressbar"
                        aria-label={`Wykorzystanie budżetu ${categoryName(row.category)}`}
                        aria-valuenow={percentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <i className={level} style={{ width: `${fill}%` }} />
                      </div>
                      <footer>
                        <span className={row.difference >= 0 ? "budget-positive" : "budget-negative"}>
                          {row.difference >= 0
                            ? `Pozostało ${money.format(row.difference)}`
                            : `Przekroczono o ${money.format(Math.abs(row.difference))}`}
                        </span>
                        <span className={`budget-status ${row.status === "Przekroczony" ? "over" : ""}`}>
                          {row.status}
                        </span>
                      </footer>
                    </article>
                  );
                })
              )}
            </div>
          </section>
          <section className="panel form-panel">
            <h2>Zaplanuj budżet</h2>
            <form className="app-form" onSubmit={saveBudget}>
              <label>
                Miesiąc
                <input
                  value={selectedMonth}
                  type="month"
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  required
                />
              </label>
              <label>
                Kategoria
                <select name="categoryId" required defaultValue="">
                  <option value="" disabled>
                    Wybierz kategorię
                  </option>
                  <CategoryOptions categories={data.categories} />
                </select>
              </label>
              <label>
                Kwota
                <input name="plannedAmount" type="number" min="0.01" step="0.01" required />
              </label>
              <label>
                Komentarz
                <textarea name="comment" maxLength={160} />
              </label>
              {message && <p className="form-success">{message}</p>}
              {error && <p className="form-error">{error}</p>}
              <button className="primary-button" type="submit">
                Zapisz budżet
              </button>
            </form>
          </section>
        </div>
      )}
    </AppLayout>
  );
}

function SettingsPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<Profile>("/me")
      .then(setProfile)
      .catch((reason: Error) => setError(reason.message));
  }, []);
  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const data = new FormData(event.currentTarget);
    const firstName = String(data.get("firstName") || "").trim();
    const lastName = String(data.get("lastName") || "").trim();
    try {
      await updateProfile(user, { displayName: `${firstName} ${lastName}`.trim() });
      const updated = await apiRequest<Profile>("/me", {
        method: "PATCH",
        body: JSON.stringify({ firstName, lastName }),
      });
      setProfile(updated);
      setMessage("Imię i nazwisko zostały zmienione.");
      setError("");
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const email = String(new FormData(event.currentTarget).get("email") || "").trim();
    try {
      await verifyBeforeUpdateEmail(user, email, { url: `${window.location.origin}/ustawienia` });
      setMessage("Na nowy adres wysłaliśmy link potwierdzający zmianę.");
      setError("");
    } catch {
      setError("Nie udało się rozpocząć zmiany adresu. Zaloguj się ponownie i spróbuj jeszcze raz.");
    }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user?.email) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const current = String(data.get("currentPassword") || "");
    const next = String(data.get("newPassword") || "");
    const repeated = String(data.get("repeatPassword") || "");
    if (next !== repeated) {
      setError("Nowe hasła nie są takie same.");
      return;
    }
    if (next.length < 12) {
      setError("Nowe hasło musi mieć co najmniej 12 znaków.");
      return;
    }
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
      await updatePassword(user, next);
      form.reset();
      setMessage("Hasło zostało zmienione.");
      setError("");
    } catch {
      setError("Nie udało się zmienić hasła. Sprawdź obecne hasło i wymagania nowego hasła.");
    }
  }
  return (
    <AppLayout title="Ustawienia">
      <Status loading={!profile && !error} error={!profile ? error : ""} />
      {profile && (
        <div className="settings-grid">
          {message && <p className="form-success settings-message">{message}</p>}
          {error && <p className="form-error settings-message">{error}</p>}
          <section className="panel form-panel">
            <h2>Imię i nazwisko</h2>
            <form className="app-form" onSubmit={saveName}>
              <label>
                Imię
                <input name="firstName" defaultValue={profile.firstName} required />
              </label>
              <label>
                Nazwisko
                <input name="lastName" defaultValue={profile.lastName} required />
              </label>
              <button className="primary-button" type="submit">
                Zapisz dane
              </button>
            </form>
          </section>
          <section className="panel form-panel">
            <h2>Adres e-mail</h2>
            <p className="form-description">Obecny adres: {user?.email}</p>
            <form className="app-form" onSubmit={changeEmail}>
              <label>
                Nowy adres
                <input name="email" type="email" required />
              </label>
              <button className="primary-button" type="submit">
                Zmień adres
              </button>
            </form>
          </section>
          <section className="panel form-panel">
            <h2>Hasło</h2>
            <form className="app-form" onSubmit={changePassword}>
              <label>
                Obecne hasło
                <input name="currentPassword" type="password" autoComplete="current-password" required />
              </label>
              <label>
                Nowe hasło
                <input
                  name="newPassword"
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  required
                />
              </label>
              <label>
                Powtórz nowe hasło
                <input
                  name="repeatPassword"
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  required
                />
              </label>
              <button className="primary-button" type="submit">
                Zmień hasło
              </button>
            </form>
          </section>
          <section className="panel account-info">
            <h2>Informacje o koncie</h2>
            <dl>
              <div>
                <dt>Adres</dt>
                <dd>{profile.email}</dd>
              </div>
              <div>
                <dt>Konto utworzone</dt>
                <dd>{date.format(new Date(profile.createdAt))}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </AppLayout>
  );
}

export function BudgetApp() {
  const path = useLocation().pathname;
  if (path === "/dashboard") return <DashboardPage />;
  if (path === "/rachunki") return <AccountsPage />;
  if (path === "/kategorie") return <CategoriesPage />;
  if (path === "/transakcje") return <TransactionsPage />;
  if (path === "/ustawienia") return <SettingsPage />;
  if (path === "/budzet") return <BudgetPage />;
  if (path === "/import") return <ImportPage />;
  return <DashboardPage />;
}
