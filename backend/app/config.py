from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    SECRET_KEY: str = "dev-only-change-this-secret-before-deployment"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7

    DATABASE_URL: str = "sqlite:///./smart_fridge.db"

    OLLAMA_URL: str = "http://127.0.0.1:11434/api/chat"
    OLLAMA_MODEL: str = "qwen3:8b"
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "qwen/qwen3-coder:free"
    OPENROUTER_URL: str = "https://openrouter.ai/api/v1/chat/completions"

    ADMIN_EMAIL: str = "admin@example.com"
    ADMIN_PASSWORD: str = "change-this-admin-password"


settings = Settings()
