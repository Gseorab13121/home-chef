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
type Section = "discover" | "history" | "favorites";

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const favoriteKey = (userId: number) => `smart-fridge:favorites:${userId}`;

export default function Home() {
  const { user, logout } = useAuth();
  const [section, setSection] = useState<Section>("discover");
  const [mode, setMode] = useState("book");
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

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ingredients.trim()) {
      setError("Добавьте хотя бы один ингредиент.");
      return;
    }
    setError(null);
    setLoading(true);
    setSelected(null);
    try {
      const { data } = await api.post<RecipeResponse>("/recipes/generate", {
        mode,
        ingredients: ingredients.trim(),
      });
      setCurrent(data);
      setHistory((items) => [data, ...items]);
      setSection("discover");
    } catch (err: any) {
      setError(
        typeof err?.response?.data?.detail === "string"
          ? err.response.data.detail
          : "Не удалось создать рецепты. Проверьте подключение и API-ключ.",
      );
    } finally {
      setLoading(false);
    }
  };

  const openHistory = (item: RecipeResponse) => {
    setIngredients(item.ingredients);
    setError(null);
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

  const activeRecipes =
    section === "favorites" ? favorites : current?.recipes || [];
  const activeSourceId = current?.id || 0;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <span className="brand-mark">H</span>
          <span>
            home<span className="brand-light">chef</span>
            <small>УМНЫЙ ХОЛОДИЛЬНИК</small>
          </span>
        </Link>
        <div className="side-label">МЕНЮ</div>
        <button
          className={`nav-item ${section === "discover" ? "active" : ""}`}
          onClick={() => setSection("discover")}
        >
          <span className="nav-icon">✳</span>Найти рецепт
        </button>
        <button
          className={`nav-item ${section === "history" ? "active" : ""}`}
          onClick={() => setSection("history")}
        >
          <span className="nav-icon">◷</span>История{" "}
          <span className="nav-count">{history.length}</span>
        </button>
        <button
          className={`nav-item ${section === "favorites" ? "active" : ""}`}
          onClick={() => setSection("favorites")}
        >
          <span className="nav-icon">♡</span>Избранное{" "}
          <span className="nav-count">{favorites.length}</span>
        </button>
        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">
              {user?.email?.[0]?.toUpperCase() || "U"}
            </div>
            <div className="profile-copy">
              <strong>{user?.email?.split("@")[0]}</strong>
              <span>{user?.email}</span>
            </div>
          </div>
          {user?.role === "admin" && (
            <Link className="admin-link" to="/admin">
              Панель администратора ↗
            </Link>
          )}
          <button className="logout-button" onClick={logout}>
            Выйти из аккаунта <span>↗</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="mobile-header">
          <Link to="/" className="brand">
            <span className="brand-mark">H</span>homechef
          </Link>
          <button className="logout-button" onClick={logout}>
            Выйти
          </button>
        </header>
        <div className="content-wrap">
          {section === "discover" && (
            <>
              <div className="eyebrow">ВАШ ЛИЧНЫЙ ПОМОЩНИК НА КУХНЕ</div>
              <div className="hero-heading">
                <div>
                  <h1>
                    Что сегодня <em>приготовим?</em>
                  </h1>
                  <p>
                    Расскажите, что есть в холодильнике — подберём идеи для
                    вкусного ужина.
                  </p>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <span>✳</span>
                  <span>◒</span>
                  <span>✦</span>
                </div>
              </div>
              <form className="ingredient-panel" onSubmit={onSubmit}>
                <div className="panel-top">
                  <div>
                    <span className="step-number">01</span>
                    <div>
                      <h2>Что есть под рукой?</h2>
                      <p>Перечислите продукты через запятую</p>
                    </div>
                  </div>
                  <span className="optional-tag">ВАШИ ПРОДУКТЫ</span>
                </div>
                <textarea
                  maxLength={2000}
                  aria-label="Продукты"
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  placeholder="Например: курица, помидоры, сыр, рис, чеснок..."
                  rows={3}
                />
                <div className="samples">
                  {[
                    "Яйца, сыр, помидоры",
                    "Овсянка, молоко, банан",
                    "Рис, курица",
                  ].map((x) => (
                    <button
                      type="button"
                      key={x}
                      onClick={() => setIngredients(x)}
                    >
                      {x}
                    </button>
                  ))}
                </div>
                <div className="form-footer">
                  <select
                    className="source"
                    aria-label="Источник рецептов"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                  >
                    <option value="book">Каталог · без интернета</option>
                    <option value="ollama">Ollama · локальный ИИ</option>
                    <option value="cloud">
                      OpenRouter · отправить в облако
                    </option>
                  </select>
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner" /> Подбираем...
                      </>
                    ) : (
                      <>
                        Подобрать рецепты <span>→</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
              {error && <div className="notice-error">{error}</div>}
              {current ? (
                <section className="results-section">
                  <div className="section-heading">
                    <div>
                      <div className="eyebrow">ПОДБОРКА #{current.id}</div>
                      <h2>Идеи из ваших продуктов</h2>
                      <p>Ингредиенты: {current.ingredients}</p>
                    </div>
                    <span className="result-date">
                      {dateLabel(current.created_at)}
                    </span>
                  </div>
                  <RecipeGrid
                    recipes={activeRecipes as RecipeItem[]}
                    sourceId={activeSourceId}
                    ingredients={current.ingredients}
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
                        toggleFavorite(
                          selected,
                          activeSourceId,
                          current.ingredients,
                        )
                      }
                    />
                  )}
                </section>
              ) : (
                <div className="empty-intro">
                  <div className="empty-icon">✳</div>
                  <h3>Вдохновение начинается с простого</h3>
                  <p>
                    Выберите пример или введите продукты. В рецепте можно
                    разделить блюдо на порции.
                  </p>
                </div>
              )}
            </>
          )}

          {section === "history" && (
            <>
              <div className="eyebrow">ВАШИ ПРЕДЫДУЩИЕ ПОДБОРКИ</div>
              <div className="section-heading page-heading">
                <div>
                  <h1>
                    История <em>запросов</em>
                  </h1>
                  <p>Все подборки рецептов, которые вы создавали раньше.</p>
                </div>
                <span className="stat-pill">
                  {history.length}{" "}
                  {history.length === 1 ? "подборка" : "подборок"}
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
                          {item.recipes.length} рецепта ·{" "}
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
                  text="Создайте первую подборку — она появится здесь."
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
                    Ваше <em>избранное</em>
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
                  text="Нажимайте на сердечко у понравившихся рецептов, чтобы сохранить их здесь."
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
        <footer className="footer-note">
          С любовью к домашней кухне <span>✳</span>
        </footer>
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
            <span className="visual-number">0{index + 1}</span>
            <span className="visual-symbol">
              {["◒", "✳", "◈", "✦"][index % 4]}
            </span>
            <button
              className={`favorite-button ${isFavorite(recipe, sourceId) ? "saved" : ""}`}
              title="В избранное"
              onClick={() => onFavorite(recipe, sourceId, ingredients)}
            >
              {isFavorite(recipe, sourceId) ? "♥" : "♡"}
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
      <div className="empty-icon">✳</div>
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
          : "Оценка ИИ. Сверьте с упаковкой."}
      </small>
    </section>
  );
}
