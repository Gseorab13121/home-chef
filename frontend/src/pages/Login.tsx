import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth(); const navigate = useNavigate();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(false);
  const onSubmit = async (e: FormEvent) => { e.preventDefault(); setError(null); setLoading(true); try { await login(email, password); navigate("/"); } catch (err: any) { setError(err?.response?.data?.detail || "Не удалось войти. Проверьте email и пароль."); } finally { setLoading(false); } };
  return <div className="auth-page"><section className="auth-visual"><Link to="/" className="brand"><span className="brand-mark">H</span><span>home<span className="brand-light">chef</span><small>УМНЫЙ ХОЛОДИЛЬНИК</small></span></Link><div><h2>Вкусные идеи начинаются <em>дома.</em></h2><p>Превратите продукты из холодильника в новые любимые блюда. Просто, быстро и без лишних покупок.</p></div><small>ГОТОВЬТЕ С УДОВОЛЬСТВИЕМ</small></section><section className="auth-content"><form className="auth-form" onSubmit={onSubmit}><div className="eyebrow">С ВОЗВРАЩЕНИЕМ</div><h1>Войти в аккаунт</h1><p>Продолжим придумывать, что приготовить сегодня.</p>{error && <div className="auth-error">{error}</div>}<label htmlFor="email">Электронная почта</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/><label htmlFor="password">Пароль</label><input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Ваш пароль" autoComplete="current-password" required/><button className="primary-button" type="submit" disabled={loading}>{loading ? "Входим..." : "Войти в аккаунт →"}</button><div className="auth-switch">Ещё нет аккаунта? <Link to="/register">Зарегистрироваться</Link></div></form></section></div>;
}
