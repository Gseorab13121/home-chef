import DishPoster from "./DishPoster";
import {
  Heart,
  ArrowUpRight,
  LogOut,
  X,
  ChevronDown,
  ChefHat,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

type RecipeItem = {
  source?: string;
  items?: { name: string; grams: number; energy: number }[];
  name: string;
  description: string;
  steps: string[];
};
type RecipeResponse = {
  id: number;
  ingredients: string;
  recipes: RecipeItem[];
  created_at: string;
};
type Favorite = RecipeItem & {
  sourceId: number;
  ingredients: string;
  savedAt: string;
};
const meals = ["Завтрак", "Обед", "Ужин"] as const;
type Meal = (typeof meals)[number];
type Menus = Record<Meal, RecipeItem[]>;
type Section = "discover" | "history" | "favorites";

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const favoriteKey = (userId: number) => `smart-fridge:favorites:${userId}`;

function recipeCount(n: number) {
  return (
    n + (n === 1 ? " рецепт" : n >= 2 && n <= 4 ? " рецепта" : " рецептов")
  );
}

export default function Home() {
  const { user, logout } = useAuth();
  const [section, setSection] = useState<Section>("discover");
  const [mode, setMode] = useState("ollama");
  const [ingredients, setIngredients] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<RecipeResponse | null>(null);
  const [selected, setSelected] = useState<RecipeItem | null>(null);
  const [history, setHistory] = useState<RecipeResponse[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>(() => {
    try {
      const data =
        user && JSON.parse(localStorage.getItem(favoriteKey(user.id)) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  });
  const [menus, setMenus] = useState<Menus | null>(null);
  const [meal, setMeal] = useState<Meal | null>(null);
  const [historySearch, setHistorySearch] = useState("");

  useEffect(() => {
    if (!user) return;
    api
      .get<RecipeResponse[]>("/recipes/")
      .then(({ data }) => setHistory(data))
      .catch(() => setError("Не удалось загрузить историю."));
  }, [user]);

  useEffect(() => {
    try {
      if (user)
        localStorage.setItem(favoriteKey(user.id), JSON.stringify(favorites));
    } catch {
      setError("Браузер не смог сохранить избранное.");
    }
  }, [favorites, user]);

  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLocaleLowerCase("ru");
    if (!query) return history;
    return history.filter(
      (item) =>
        item.ingredients.toLocaleLowerCase("ru").includes(query) ||
        item.recipes.some((r) =>
          r.name.toLocaleLowerCase("ru").includes(query),
        ),
    );
  }, [history, historySearch]);

  const previous = mode === "ollama" && !loading && ingredients.trim()
    ? history.find((item) =>
        item.ingredients.trim().toLowerCase() === ingredients.trim().toLowerCase() &&
        item.recipes.length >= 5 && item.recipes.every((r) => r.source === "Qwen3 8B"))
    : undefined;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (previous && previous.id !== current?.id) {
      openHistory(previous);
      requestAnimationFrame(() => document.querySelector(".results-section")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }));
      return;
    }
    void searchRecipes(mode);
  };

  const [pending, setPending] = useState<AbortController | null>(null);
  const searchRecipes = async (source: string) => {
    const controller = new AbortController();
    if (!ingredients.trim()) {
      setError("Добавь хотя бы один ингредиент.");
      return;
    }
    setError(null);
    pending?.abort();
    setPending(controller);
    setLoading(true);
    setSelected(null);
    try {
      const { data } = await api.post<RecipeResponse>("/recipes/generate", {
        mode: source,
        ingredients: ingredients.trim(),
      }, {signal: controller.signal});
      if (controller.signal.aborted) return;
      setMeal(null);
      setCurrent(data);
      requestAnimationFrame(() =>
        document
          .querySelector(".results-section")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
      setHistory((items) => [data, ...items]);
      setSection("discover");
    } catch (err: any) {
      if (controller.signal.aborted) return;
      setError(
        typeof err?.response?.data?.detail === "string"
          ? err.response.data.detail
          : "Не удалось создать рецепты. Проверь запуск Home Chef на компьютере.",
      );
    } finally {
      if (!controller.signal.aborted) {setLoading(false); setPending(null);}
    }
  };

  const openHistory = (item: RecipeResponse) => {
    setIngredients(item.ingredients);
    setError(null);
    setMeal(null);
    setCurrent(item);
    setSelected(null);
    setSection("discover");
  };
  const isFavorite = (recipe: RecipeItem, sourceId: number) =>
    favorites.some(
      (item) => item.sourceId === sourceId && item.name === recipe.name,
    );
  const toggleFavorite = (
    recipe: RecipeItem,
    sourceId: number,
    sourceIngredients: string,
  ) => {
    setFavorites((items) =>
      isFavorite(recipe, sourceId)
        ? items.filter(
            (item) =>
              !(item.sourceId === sourceId && item.name === recipe.name),
          )
        : [
            ...items,
            {
              ...recipe,
              sourceId,
              ingredients: sourceIngredients,
              savedAt: new Date().toISOString(),
            },
          ],
    );
  };

  const deleteHistory = async (id: number) => {
    if (!window.confirm("Удалить этот запрос из истории?")) return;
    try {
      await api.delete(`/recipes/${id}`);
      setHistory((items) => items.filter((item) => item.id !== id));
      setFavorites((items) => items.filter((item) => item.sourceId !== id));
      if (current?.id === id) {
        setCurrent(null);
        setSelected(null);
      }
    } catch {
      setError("Не удалось удалить запись.");
    }
  };

  async function openMeal(label: Meal) {
    setSelected(null);
    setError(null);
    setLoading(true);
    try {
      const data = menus ?? (await api.get<Menus>("/recipes/menus")).data;
      setMenus(data);
      setMeal(label);
      setCurrent(null);
      requestAnimationFrame(() =>
        document
          .querySelector(".inspiration")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch {
      setError("Не удалось открыть меню. Проверь подключение к Home Chef.");
    } finally {
      setLoading(false);
    }
  }
  const activeRecipes = meal && menus ? menus[meal] : current?.recipes || [];
  const activeSourceId = current?.id ?? 0;
  const sourceLabel = meal ?? current?.ingredients ?? "";

  useEffect(() => {
    function dismiss(event: Event) {
      const menu = document.querySelector<HTMLDetailsElement>(".account[open]");
      if (menu && event.target instanceof Node && !menu.contains(event.target))
        menu.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  function fill(products: string) {
    setIngredients(products);
    setError(null);
    const pantry = document.getElementById("pantry");
    pantry?.focus({ preventScroll: true });
    pantry?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function navigateSection(next: Section) {
    setSelected(null);
    setSection(next);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!selected) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [selected]);

  return (
    <div className="app-shell">
      <header className="top">
        <div className="bar">
          <button className="brand" onClick={() => navigateSection("discover")}>
            Home Chef!{" "}
          </button>
          <nav aria-label="Основное меню">
            {(
              [
                { id: "discover", label: "Рецепты" },
                { id: "history", label: "История" },
                { id: "favorites", label: "Избранное" },
              ] as const
            ).map(({ id, label }) => (
              <button
                key={id}
                className={`nav-item ${section === id ? "active" : ""}`}
                aria-current={section === id ? "page" : undefined}
                onClick={() => navigateSection(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <details
            className="account"
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.open = false;
            }}
          >
            <summary aria-label="Мой аккаунт">
              <span className="avatar">{user?.email[0].toUpperCase()}</span>
              <ChevronDown size={16} />
            </summary>
            <div>
              <strong>{user?.email}</strong>
              {user?.role === "admin" && (
                <Link to="/admin">
                  Панель администратора <ArrowUpRight size={17} />
                </Link>
              )}
              <button onClick={logout}>
                Выйти <LogOut size={16} />
              </button>
            </div>
          </details>
        </div>
      </header>
      <main className="main-area">
        <div className="content-wrap">
          {section === "discover" && (
            <>
              <div className="cover">
                <form className="ingredient-panel" onSubmit={onSubmit}>
                  <h1>
                    Что будем
                    <br />
                    готовить?
                  </h1>
                  <div className="panel-top">
                    <label htmlFor="pantry">Что есть в холодильнике?</label>
                    {ingredients && (
                      <button type="button" onClick={() => setIngredients("")}>
                        <X size={15} /> Очистить
                      </button>
                    )}
                  </div>
                  <textarea
                    id="pantry"
                    maxLength={2000}
                    aria-label="Продукты"
                    value={ingredients}
                    onChange={(e) => setIngredients(e.target.value)}
                    placeholder="Яйца, сыр, помидоры…"
                    rows={2}
                  />
                  <div className="form-footer">
                    <div className="picker">
                      <select
                        className="source"
                        disabled={loading}
                        aria-label="Источник рецептов"
                        value={mode}
                        onChange={(e) => setMode(e.target.value)}
                      >
                        <option value="ollama">Qwen3 8B</option>
                        <option value="book">Каталог</option>
                      </select>
                      <ChevronDown size={15} />
                    </div>
                    <button
                      className="primary-button"
                      type="submit"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <span className="spinner" />{" "}
                          {mode === "ollama"
                            ? "Готовим 5–6 идей…"
                            : "Подбираем…"}
                        </>
                      ) : (
                        <>
                          {mode === "ollama"
                            ? previous
                              ? previous.id === current?.id ? "Новые варианты" : "Открыть готовые"
                              : "Найти 5–6 блюд"
                            : "Подобрать рецепты"}{" "}
                          <span>→</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
                <DishPoster fill={fill} />
              </div>
              {mode === "ollama" && (loading || error) && ingredients.trim() && (
                <button type="button" className="primary-button" onClick={() => {
                  setMode("book");
                  void searchRecipes("book");
                }}>Показать из каталога без ожидания →</button>
              )}
              {error && <div className="notice-error">{error}</div>}
              <section className="inspiration">
                <h2>Готовые рецепты</h2>
                <div className="samples">
                  {meals.map((label) => (
                    <button
                      type="button"
                      disabled={loading}
                      key={label}
                      aria-pressed={meal === label}
                      onClick={() => openMeal(label)}
                    >
                      <strong>{label}</strong>
                      <ArrowUpRight size={30} />
                    </button>
                  ))}
                </div>
              </section>
              {(current || meal) && (
                <section className="results-section">
                  <div className="section-heading">
                    <div>
                      <div className="eyebrow">
                        {current ? "ПОДБОРКА #" + current.id : "КАТАЛОГ"} ·{" "}
                        {recipeCount(activeRecipes.length)}
                      </div>
                      <h2>
                        {meal
                          ? "На " + meal.toLowerCase()
                          : "Что можно приготовить"}
                      </h2>
                      {current && <p>Ингредиенты: {current.ingredients}</p>}
                    </div>
                    {current && (
                      <span className="result-date">
                        {dateLabel(current.created_at)}
                      </span>
                    )}
                  </div>
                  <RecipeGrid
                    recipes={activeRecipes as RecipeItem[]}
                    sourceId={activeSourceId}
                    ingredients={sourceLabel}
                    selected={selected}
                    onSelect={setSelected}
                    isFavorite={isFavorite}
                    onFavorite={toggleFavorite}
                  />
                  {selected && (
                    <RecipeDetail
                      recipe={selected}
                      onClose={() => setSelected(null)}
                      isFavorite={isFavorite(selected, activeSourceId)}
                      onFavorite={() =>
                        toggleFavorite(selected, activeSourceId, sourceLabel)
                      }
                    />
                  )}
                </section>
              )}
            </>
          )}

          {section === "history" && (
            <>
              <div className="eyebrow">ПРЕДЫДУЩИЕ ПОДБОРКИ</div>
              <div className="section-heading page-heading">
                <div>
                  <h1>
                    История <em>запросов</em>
                  </h1>
                  <p>Найди прошлую подборку по продукту или названию блюда.</p>
                </div>
                <span className="stat-pill">
                  {history.length}{" "}
                  {new Intl.PluralRules("ru").select(history.length) === "one"
                    ? "подборка"
                    : new Intl.PluralRules("ru").select(history.length) ===
                        "few"
                      ? "подборки"
                      : "подборок"}
                </span>
              </div>
              <div className="search-box">
                <span>⌕</span>
                <input
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Поиск по ингредиентам или блюдам..."
                />
              </div>
              {filteredHistory.length ? (
                <div className="history-list">
                  {filteredHistory.map((item) => (
                    <article className="history-card" key={item.id}>
                      <button
                        className="history-main"
                        onClick={() => openHistory(item)}
                      >
                        <span className="history-date">
                          {dateLabel(item.created_at)}
                        </span>
                        <strong>{item.ingredients}</strong>
                        <span className="history-meta">
                          {recipeCount(item.recipes.length)} ·{" "}
                          {item.recipes
                            .slice(0, 3)
                            .map((r) => r.name)
                            .join(" · ")}
                        </span>
                      </button>
                      <button
                        className="icon-button danger-hover"
                        title="Удалить из истории"
                        onClick={() => deleteHistory(item.id)}
                      >
                        ×
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="История пока пуста"
                  text="Создай первую подборку — она появится здесь."
                />
              )}
            </>
          )}

          {section === "favorites" && (
            <>
              <div className="eyebrow">СОХРАНЁННЫЕ БЛЮДА</div>
              <div className="section-heading page-heading">
                <div>
                  <h1>
                    Твоё <em>избранное</em>
                  </h1>
                  <p>Рецепты, к которым хочется вернуться.</p>
                </div>
                <span className="stat-pill">{favorites.length} сохранено</span>
              </div>
              {favorites.length ? (
                <RecipeGrid
                  recipes={favorites}
                  sourceId={0}
                  ingredients=""
                  selected={selected}
                  onSelect={setSelected}
                  isFavorite={(r) =>
                    favorites.some(
                      (f) =>
                        f.name === r.name &&
                        f.sourceId === (r as Favorite).sourceId,
                    )
                  }
                  onFavorite={(r, id) =>
                    toggleFavorite(
                      r,
                      (r as Favorite).sourceId ?? id,
                      (r as Favorite).ingredients || "",
                    )
                  }
                />
              ) : (
                <EmptyState
                  title="Здесь будет самое вкусное"
                  text="Нажми на сердечко в карточке, чтобы сохранить рецепт."
                />
              )}
              {selected && (
                <RecipeDetail
                  recipe={selected}
                  onClose={() => setSelected(null)}
                  isFavorite={true}
                  onFavorite={() => {
                    const fav = favorites.find((r) => r === selected);
                    if (fav)
                      toggleFavorite(selected, fav.sourceId, fav.ingredients);
                    setSelected(null);
                  }}
                />
              )}
            </>
          )}
        </div>
        <footer className="footer-note">Home Chef!</footer>
      </main>
    </div>
  );
}

function RecipeGrid({
  recipes,
  sourceId,
  ingredients,
  selected,
  onSelect,
  isFavorite,
  onFavorite,
}: {
  recipes: RecipeItem[];
  sourceId: number;
  ingredients: string;
  selected: RecipeItem | null;
  onSelect: (recipe: RecipeItem) => void;
  isFavorite: (recipe: RecipeItem, id: number) => boolean;
  onFavorite: (recipe: RecipeItem, id: number, ingredients: string) => void;
}) {
  return (
    <div className="recipe-grid">
      {recipes.map((recipe, index) => (
        <article
          className={`recipe-card ${selected?.name === recipe.name ? "chosen" : ""}`}
          key={`${recipe.name}-${index}`}
        >
          <div className={`recipe-visual visual-${index % 4}`}>
            <span className="number">{String(index + 1).padStart(2, "0")}</span>
            <button
              className={`favorite-button ${isFavorite(recipe, sourceId) ? "saved" : ""}`}
              title={
                isFavorite(recipe, sourceId)
                  ? "Убрать из избранного"
                  : "В избранное"
              }
              aria-pressed={isFavorite(recipe, sourceId)}
              onClick={() => onFavorite(recipe, sourceId, ingredients)}
            >
              <Heart
                size={19}
                fill={isFavorite(recipe, sourceId) ? "currentColor" : "none"}
              />
            </button>
          </div>
          <div className="recipe-card-body">
            <span className="recipe-kicker">
              {recipe.source || "Рецепт"}{" "}
              {recipe.items?.length
                ? " · ≈ " + Math.round(total(recipe)) + " ккал"
                : ""}
            </span>
            <h3>{recipe.name}</h3>
            <p>{recipe.description}</p>
            <button className="text-action" onClick={() => onSelect(recipe)}>
              Смотреть рецепт <span>→</span>
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function RecipeDetail({
  recipe,
  onClose,
  isFavorite,
  onFavorite,
}: {
  recipe: RecipeItem;
  onClose: () => void;
  isFavorite: boolean;
  onFavorite: () => void;
}) {
  return (
    <div className="detail-backdrop" onClick={onClose}>
      <section className="recipe-detail" onClick={(e) => e.stopPropagation()}>
        <div className="detail-top">
          <span className="eyebrow">ПОШАГОВЫЙ РЕЦЕПТ</span>
          <button className="icon-button" onClick={onClose}>
            ×
          </button>
        </div>
        <h2>{recipe.name}</h2>
        <p className="detail-description">{recipe.description}</p>
        {recipe.items?.length ? <Nutrition recipe={recipe} /> : null}
        <div className="detail-divider" />
        <div className="detail-heading">
          <h3>Как приготовить</h3>
          <button
            className={`save-detail ${isFavorite ? "saved" : ""}`}
            onClick={onFavorite}
          >
            {isFavorite ? "♥ В избранном" : "♡ Сохранить"}
          </button>
        </div>
        <ol className="steps-list">
          {recipe.steps.map((step, index) => (
            <li key={index}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
        <button className="primary-button full-button" onClick={onClose}>
          Понятно, спасибо
        </button>
      </section>
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <ChefHat />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function total(recipe: RecipeItem) {
  return (
    (recipe.items || []).reduce((sum, p) => sum + p.grams * p.energy, 0) / 100
  );
}

function Nutrition({ recipe }: { recipe: RecipeItem }) {
  const [count, setCount] = useState(1);
  return (
    <section className="nutrition">
      <div>
        <strong>Разделить блюдо</strong>
        <select
          aria-label="Порции"
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "порция" : n < 5 ? "порции" : "порций"}
            </option>
          ))}
        </select>
      </div>
      {recipe.items?.map((p, i) => (
        <div key={i}>
          <span>
            {p.name} · {p.grams} г
          </span>
          <span>{Math.round((p.grams * p.energy) / 100)} ккал</span>
        </div>
      ))}
      <div aria-live="polite">
        <b>≈ {Math.round(total(recipe) / count)} ккал / порция</b>
        <span>Всего ≈ {Math.round(total(recipe))}</span>
      </div>
      <small>
        Масса указана на всё блюдо.{" "}
        {recipe.source === "Каталог"
          ? "Средние значения для сырых продуктов."
          : "Оценка ИИ. Сверьте с упаковкой. Проверьте состав и готовность продуктов перед подачей."}
      </small>
    </section>
  );
}
