"""Configuration de la base : DATABASE_URL suffit ; sans elle, POSTGRES_* sont exigés (sans base de données)."""
import os
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
READ = "from app.core.config import settings; print(settings.ASYNC_DATABASE_URI)"


def load(tmp_path: Path, **env: str) -> subprocess.CompletedProcess:
    """Charge la configuration dans un processus à part, avec exactement ces variables et sans fichier .env.

    Un processus à part : la configuration est créée à l'import, et un import mémorisé fausserait les autres tests.
    """
    base = {
        "PATH": os.environ.get("PATH", ""),
        "PYTHONPATH": str(BACKEND),
        "PYTHON_DOTENV_DISABLED": "1",
        "SECRET_KEY": "test-only-key-for-config-tests-0123456789",
    }
    return subprocess.run(
        [sys.executable, "-c", READ], cwd=tmp_path, env={**base, **env}, capture_output=True, text=True, timeout=60
    )


def test_database_url_alone_is_enough(tmp_path):
    """Régression : la CI échouait parce que POSTGRES_USER, POSTGRES_PASSWORD et POSTGRES_DB étaient exigés."""
    result = load(tmp_path, DATABASE_URL="postgresql+psycopg://u:p@db:5432/afro")
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "postgresql+asyncpg://u:p@db:5432/afro"


def test_postgres_variables_build_the_url_when_there_is_no_database_url(tmp_path):
    result = load(tmp_path, POSTGRES_USER="u", POSTGRES_PASSWORD="p", POSTGRES_DB="afro", POSTGRES_SERVER="db")
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "postgresql+asyncpg://u:p@db:5432/afro"


def test_a_missing_database_configuration_says_what_to_define(tmp_path):
    result = load(tmp_path)
    assert result.returncode != 0
    assert "DATABASE_URL" in result.stderr and "POSTGRES_USER" in result.stderr


def test_a_partial_postgres_configuration_names_what_is_missing(tmp_path):
    result = load(tmp_path, POSTGRES_USER="u", POSTGRES_DB="afro")
    assert result.returncode != 0
    assert "POSTGRES_PASSWORD" in result.stderr
