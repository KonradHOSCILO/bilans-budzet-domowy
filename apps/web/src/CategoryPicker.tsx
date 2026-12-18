import { ChevronDown, Search } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

export type Category = {
  id: string;
  name: string;
  color: string;
  parentId: string | null;
  parent: Category | null;
  isSystem: boolean;
};

export function categoryName(category: Category) {
  return category.parent ? `${category.parent.name} / ${category.name}` : category.name;
}

const categoryCollator = new Intl.Collator("pl", { sensitivity: "base" });

function sortCategories(categories: Category[]) {
  return [...categories].sort((left, right) => {
    if (left.isSystem !== right.isSystem) return left.isSystem ? -1 : 1;
    if (!left.parentId && !right.parentId && left.isSystem && right.isSystem) {
      if (left.name === "Inne") return 1;
      if (right.name === "Inne") return -1;
    }
    return categoryCollator.compare(left.name, right.name);
  });
}

export function categoryRoots(categories: Category[]) {
  return sortCategories(categories.filter((category) => !category.parentId));
}

export function categoryChildren(categories: Category[], parentId: string) {
  return sortCategories(categories.filter((category) => category.parentId === parentId));
}

export function CategoryOptions({ categories }: { categories: Category[] }) {
  const roots = categoryRoots(categories);
  return (
    <>
      {roots.map((root) => {
        const children = categoryChildren(categories, root.id);
        return (
          <optgroup key={root.id} label={root.name}>
            <option value={root.id}>{root.name} (cała grupa)</option>
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </>
  );
}

export function categorySearchKey(value: string) {
  return value
    .toLocaleLowerCase("pl")
    .replace(/ł/gu, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "");
}

export function CategoryPicker({
  categories,
  value,
  onChange,
  label,
}: {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState({ top: 0, left: 0, width: 360, maxHeight: 480 });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const selected = categories.find((category) => category.id === value);
  const query = categorySearchKey(search.trim());
  // Przy dużym wyciągu tylko otwarty wybór kategorii potrzebuje posortowanych grup.
  const groups = (open ? categoryRoots(categories) : [])
    .map((root) => {
      const rootMatches = categorySearchKey(root.name).includes(query);
      const children = categoryChildren(categories, root.id).filter(
        (child) => rootMatches || categorySearchKey(child.name).includes(query),
      );
      return { root, rootMatches, children };
    })
    .filter(({ rootMatches, children }) => rootMatches || children.length > 0);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(380, window.innerWidth - 24);
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const showAbove = below < 300 && above > below;
    const maxHeight = Math.min(480, (showAbove ? above : below) - 8);
    setPosition({
      top: showAbove ? rect.top - maxHeight - 6 : rect.bottom + 6,
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      width,
      maxHeight,
    });
    setSearch("");
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const scroll = (event: Event) => {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    };
    const resize = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  function select(id: string) {
    onChange(id);
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="category-picker-trigger"
        onClick={toggle}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <i className="category-picker-dot" style={{ backgroundColor: selected?.color || "#777F79" }} />
        <span>
          <strong>{selected?.name || "Wybierz kategorię"}</strong>
          {selected?.parent && <small>{selected.parent.name}</small>}
        </span>
        <ChevronDown size={16} />
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            className="category-picker-panel"
            role="dialog"
            aria-label={label}
            style={position}
          >
            <div className="category-picker-search">
              <Search size={17} />
              <input
                autoFocus
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Szukaj kategorii..."
                aria-label="Szukaj kategorii"
              />
            </div>
            <div className="category-picker-list">
              {groups.map(({ root, rootMatches, children }) => (
                <section
                  key={root.id}
                  className="category-picker-group"
                  style={{ borderLeftColor: root.color }}
                >
                  <h3>
                    <i className="category-picker-dot" style={{ backgroundColor: root.color }} />
                    {root.name}
                  </h3>
                  {rootMatches && (
                    <button
                      type="button"
                      className={`category-picker-option ${value === root.id ? "selected" : ""}`}
                      onClick={() => select(root.id)}
                    >
                      <i className="category-picker-dot" style={{ backgroundColor: root.color }} />
                      <span>Cała grupa</span>
                    </button>
                  )}
                  {children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      className={`category-picker-option ${value === child.id ? "selected" : ""}`}
                      onClick={() => select(child.id)}
                    >
                      <i className="category-picker-dot" style={{ backgroundColor: child.color }} />
                      <span>{child.name}</span>
                    </button>
                  ))}
                </section>
              ))}
              {groups.length === 0 && <p className="category-picker-empty">Nie znaleziono kategorii.</p>}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
