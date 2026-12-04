"""Unified launcher script (`python run.py`) running FastAPI + Telegram Bot together."""

from bot.main import main_with_api

if __name__ == "__main__":
    main_with_api()
