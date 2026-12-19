import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          "Не удалось войти. Проверьте email и пароль.",
      );
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="auth-page">
      <section className="auth-visual">
        <img src="/toast.png" alt="Тосты с помидорами и сыром" />
      </section>
      <section className="auth-content">
        <form className="auth-form" onSubmit={onSubmit}>
          <Link to="/" className="brand">
            Home Chef!
          </Link>
          <h1>Войти в аккаунт</h1>
          <p>Рецепты и избранное уже ждут тебя.</p>
          {error && <div className="auth-error">{error}</div>}
          <label htmlFor="email">Электронная почта</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Ваш пароль"
            autoComplete="current-password"
            required
          />
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? "Входим..." : "Войти в аккаунт →"}
          </button>
          <div className="auth-switch">
            Ещё нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
          </div>
        </form>
      </section>
    </div>
  );
}
