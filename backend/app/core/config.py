import os

from typing import List, Optional, Union
from pydantic import PostgresDsn, field_validator, model_validator
from sqlalchemy.engine import make_url
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

load_dotenv()


class Settings(BaseSettings):
    # --- Informations du Projet ---
    PROJECT_NAME: str = os.environ.get("PROJECT_NAME", "AfroBeautyTwin-AI API")
    VERSION: str = os.environ.get("VERSION", "1.0.0")
    API_V1_STR: str = os.environ.get("API_V1_STR", "/api/v1")
    SECRET_KEY: str = os.environ.get("SECRET_KEY", "")
    DATABASE_URL: Optional[str] = None

    # --- Authentification ---
    # Compte unique du salon : sans ces deux variables, la connexion du salon est refusee (503).
    SALON_EMAIL: Optional[str] = None
    SALON_PASSWORD: Optional[str] = None
    # Mot de passe des comptes de demonstration (Aicha, Mireille) cree par le seed. Valeur de test.
    DEMO_PASSWORD: Optional[str] = None
    TOKEN_TTL_HOURS: int = 12


    # --- CORS (Cross-Origin Resource Sharing) ---
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        os.environ.get("BACKEND_CORS_ORIGINS", "http://127.0.0.1:8000"),
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ]

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("SECRET_KEY doit contenir au moins 32 caractères.")
        return value

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            if not v:
                return []
            # Si c'est du JSON
            if v.startswith("["):
                import json
                return json.loads(v)
            # Sinon, sépare par virgule
            return [origin.strip() for origin in v.split(",")]
        return v

    # --- Base de Données PostgreSQL ---
    POSTGRES_SERVER: str = os.environ.get("POSTGRES_SERVER", "localhost")
    POSTGRES_PORT: int = int(os.environ.get("POSTGRES_PORT", 5432))
    # Seulement nécessaires quand DATABASE_URL n'est pas fournie
    POSTGRES_USER: Optional[str] = os.environ.get("POSTGRES_USER")
    POSTGRES_PASSWORD: Optional[str] = os.environ.get("POSTGRES_PASSWORD")
    POSTGRES_DB: Optional[str] = os.environ.get("POSTGRES_DB")

    ASYNC_DATABASE_URI: Optional[str] = None

    @model_validator(mode='after')
    def assemble_db_connection(self) -> 'Settings':
        # Si l'URI est déjà fournie manuellement, on ne la touche pas
        if self.ASYNC_DATABASE_URI:
            return self

        if self.DATABASE_URL:
            database_url = make_url(self.DATABASE_URL)
            if database_url.drivername in ("postgresql", "postgresql+psycopg"):
                database_url = database_url.set(drivername="postgresql+asyncpg")
            self.ASYNC_DATABASE_URI = database_url.render_as_string(hide_password=False)
            return self
        
        missing = [
            name
            for name in ("POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB")
            if not getattr(self, name)
        ]
        if missing:
            raise ValueError(
                "Base de données non configurée : définissez DATABASE_URL, "
                "ou bien POSTGRES_USER, POSTGRES_PASSWORD et POSTGRES_DB (manquant : " + ", ".join(missing) + ")."
            )

        # Construction sécurisée de l'URL
        self.ASYNC_DATABASE_URI = str(
            PostgresDsn.build(
                scheme="postgresql+asyncpg",
                username=self.POSTGRES_USER,
                password=self.POSTGRES_PASSWORD,
                host=self.POSTGRES_SERVER,
                port=self.POSTGRES_PORT,
                path=f"{self.POSTGRES_DB}",
            )
        )
        return self

    # Configuration du fichier .env
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()