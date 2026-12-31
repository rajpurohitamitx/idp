from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    port: int = 8001
    model_path: str = "./models"
    model_backend: str = "heuristic"
    model_name: str = "industrial-guardian-vision"
    model_version: str = "1.0.0"
    confidence_threshold: float = 0.35
    iou_threshold: float = 0.45
    max_upload_bytes: int = 8 * 1024 * 1024
    cors_origins: str = "http://localhost:5173,http://localhost:4000"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
