from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    database_url: str = ""
    signing_secret: str = ""
    # Free-plan arithmetic: a game costs about 7K tokens, and the plan allows 8K a minute and 200K a
    # day. Raise these only on a paid plan.
    games_per_visitor_hour: int = 3
    games_per_day: int = 26
    games_per_minute: int = 2
    # Believe x-real-ip and x-forwarded-proto. Only safe behind a proxy that overwrites them, as
    # Vercel does: anywhere else a visitor could invent them and dodge the rate limit.
    trust_proxy: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
