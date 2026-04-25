from pydantic_settings import BaseSettings
from pydantic import Field
from functools import lru_cache


class Settings(BaseSettings):
    # Gemini
    gemini_api_key: str = Field(..., env="GEMINI_API_KEY")
    gemini_model: str = Field("gemini-2.0-flash", env="GEMINI_MODEL")
    max_tokens: int = Field(4096, env="MAX_TOKENS")
    temperature: float = Field(1.0, env="TEMPERATURE")

    # Database
    db_url: str = Field("sqlite+aiosqlite:///./data/personal_ai.db", env="DB_URL")

    # Memory
    memory_top_k: int = Field(5, env="MEMORY_TOP_K")
    recent_messages_limit: int = Field(20, env="RECENT_MESSAGES_LIMIT")
    embedding_model: str = Field("all-MiniLM-L6-v2", env="EMBEDDING_MODEL")
    faiss_index_path: str = Field("./data/faiss_index", env="FAISS_INDEX_PATH")

    # CORS
    cors_origins: str = Field(
        "http://localhost:5173,http://localhost:3000", env="CORS_ORIGINS"
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
