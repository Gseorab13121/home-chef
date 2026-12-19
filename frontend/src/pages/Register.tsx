import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Пароль должен содержать минимум 6 символов.");
      return;
    }
    if (password !== confirm) {
      setError("Пароли не совпадают.");
      return;
    }
    setLoading(true);
    try {
      await register(email, password);
      navigate("/");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Не удалось создать аккаунт.");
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
          <h1>Создать аккаунт</h1>
          <p>Это займёт всего пару минут.</p>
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
            placeholder="Минимум 6 символов"
            autoComplete="new-password"
            required
            minLength={6}
          />
          <label htmlFor="confirm">Повторите пароль</label>
          <input
            id="confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Ещё раз пароль"
            autoComplete="new-password"
            required
          />
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? "Создаём аккаунт..." : "Зарегистрироваться →"}
          </button>
          <div className="auth-switch">
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </div>
        </form>
      </section>
    </div>
  );
}
