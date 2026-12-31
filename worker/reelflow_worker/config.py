"""Environment configuration, validated at startup with readable errors."""

from __future__ import annotations

import socket
from functools import cached_property
from typing import Literal

from pydantic import SecretStr, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from .crypto import Cipher, parse_key
from .errors import ConfigError, CryptoError


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        frozen=True,
    )

    supabase_url: str
    supabase_service_role_key: SecretStr
    encryption_key: SecretStr
    # Comma-separated old keys, kept only so existing ciphertexts stay readable after rotation.
    encryption_key_previous: SecretStr | None = None

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    health_host: str = "0.0.0.0"  # noqa: S104 - container-internal health endpoint
    health_port: int = 8080
    worker_id: str = ""
    request_timeout_seconds: float = 30.0

    # --- phase 2: pipeline -------------------------------------------------------
    # Local directory for downloaded TikTok videos (deleted after all uploads).
    download_dir: str = "downloads"
    # Supabase Storage bucket used to host videos for Instagram (which needs a
    # public URL). The bucket must exist and allow public reads.
    storage_bucket: str = "videos"

    # --- Cloudinary: thumbnails, brand visuals and rendered clips -----------------
    # Optional. When the three credentials are unset, thumbnails keep their
    # source URL and clips fall back to the Supabase Storage bucket above.
    cloudinary_cloud_name: str | None = None
    cloudinary_api_key: SecretStr | None = None
    cloudinary_api_secret: SecretStr | None = None
    cloudinary_folder: str = "veltrix"
    cloudinary_timeout_seconds: float = 300.0
    # How many existing remote video covers one clips pass rehosts to Cloudinary.
    thumbnail_rehost_batch: int = 25

    # --- Clip Studio: server-side highlight rendering (needs ffmpeg) --------------
    clips_poll_seconds: int = 30
    clip_target_seconds: int = 35
    clip_max_source_seconds: int = 900
    clip_max_count: int = 5
    clip_crf: int = 26

    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    nvidia_base_url: str = "https://integrate.api.nvidia.com/v1"
    default_openrouter_model: str = "nvidia/nemotron-3.5-lightning:free"
    default_nvidia_model: str = "nvidia/nemotron-3.5-lightning-30b-a3b"

    scheduler_enabled: bool = False
    scrape_poll_seconds: int = 300
    describe_poll_seconds: int = 120
    upload_poll_seconds: int = 60
    # How long one worker owns the scrape lease (protects against overlapping
    # scrape cycles when several worker containers share the database).
    scrape_lease_seconds: int = 900
    # Connection health checks: run every connections_poll_seconds, re-check a
    # connection when its last check is older than connections_check_hours.
    connections_poll_seconds: int = 3600
    connections_check_hours: int = 24
    # Post-publish analytics: cadence, how far back to fetch, how many rows per pass.
    metrics_poll_seconds: int = 3600
    metrics_max_age_days: int = 30
    metrics_batch: int = 100
    # Hygiene: storage cleanup cadence (the heartbeat follows every cycle pass).
    hygiene_poll_seconds: int = 21600

    apify_poll_seconds: float = 5.0
    apify_max_wait_seconds: float = 300.0
    ig_poll_seconds: float = 10.0
    ig_max_wait_seconds: float = 600.0

    # --- transcription (video audio -> text, feeds the AI describe pass) -------
    # "local" (default) uses the built-in open-source faster-whisper model:
    # free, offline, no keys. "groq" uses the hosted Whisper API and needs a
    # connections row of kind 'groq'.
    transcribe_provider: Literal["local", "groq"] = "local"
    # tiny | base | small | medium — larger is more accurate but slower; the
    # weights download once from HuggingFace and are cached afterwards.
    transcribe_local_model: str = "base"
    transcribe_base_url: str = "https://api.groq.com/openai/v1"
    transcribe_model: str = "whisper-large-v3"
    transcribe_timeout_seconds: float = 120.0
    # The Whisper APIs cap uploads at 25 MB; the audio pass never exceeds it.
    audio_max_bytes: int = 25 * 1024 * 1024

    # --- defaults for brand config (used when brand_config row doesn't exist) ---
    default_ai_provider: Literal["openrouter", "nvidia"] = "openrouter"
    default_ai_requests_per_minute: int = 20
    default_apify_actor_id: str = "clockworks~tiktok-scraper"
    default_scrape_interval_hours: int = 24

    @field_validator("supabase_url")
    @classmethod
    def _check_url(cls, value: str) -> str:
        url = value.strip().rstrip("/")
        if url.endswith("/rest/v1"):
            url = url[: -len("/rest/v1")]
        if not url.startswith(("http://", "https://")) or len(url) < 10:
            raise ValueError("must be a full URL such as https://abcdxyz.supabase.co")
        return url

    @field_validator("supabase_service_role_key")
    @classmethod
    def _check_service_key(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value().strip()) < 20:
            raise ValueError(
                "looks too short; use the service_role key from Supabase > API settings"
            )
        return SecretStr(value.get_secret_value().strip())

    @field_validator("encryption_key")
    @classmethod
    def _check_key(cls, value: SecretStr) -> SecretStr:
        try:
            parse_key(value.get_secret_value())
        except CryptoError as exc:
            raise ValueError(str(exc)) from exc
        return value

    @field_validator("encryption_key_previous")
    @classmethod
    def _check_previous(cls, value: SecretStr | None) -> SecretStr | None:
        if value is None or not value.get_secret_value().strip():
            return None
        try:
            for part in value.get_secret_value().split(","):
                parse_key(part)
        except CryptoError as exc:
            raise ValueError(str(exc)) from exc
        return value

    @field_validator("health_port")
    @classmethod
    def _check_port(cls, value: int) -> int:
        if not 1 <= value <= 65535:
            raise ValueError("must be between 1 and 65535")
        return value

    @field_validator("request_timeout_seconds", "cloudinary_timeout_seconds")
    @classmethod
    def _check_timeout(cls, value: float) -> float:
        if not 1 <= value <= 300:
            raise ValueError("must be between 1 and 300 seconds")
        return value

    @field_validator("download_dir", "storage_bucket", "cloudinary_folder")
    @classmethod
    def _check_non_empty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("must not be empty")
        return value.strip()

    @field_validator(
        "cloudinary_cloud_name",
        "cloudinary_api_key",
        "cloudinary_api_secret",
        mode="before",
    )
    @classmethod
    def _blank_cloudinary_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("clips_poll_seconds")
    @classmethod
    def _check_clips_poll(cls, value: int) -> int:
        if not 5 <= value <= 3600:
            raise ValueError("must be between 5 and 3600 seconds")
        return value

    @field_validator("clip_target_seconds")
    @classmethod
    def _check_clip_target(cls, value: int) -> int:
        if not 10 <= value <= 90:
            raise ValueError("must be between 10 and 90 seconds")
        return value

    @field_validator("clip_max_source_seconds")
    @classmethod
    def _check_clip_source(cls, value: int) -> int:
        if not 30 <= value <= 7200:
            raise ValueError("must be between 30 and 7200 seconds")
        return value

    @field_validator("clip_max_count")
    @classmethod
    def _check_clip_count(cls, value: int) -> int:
        if not 1 <= value <= 8:
            raise ValueError("must be between 1 and 8")
        return value

    @field_validator("clip_crf")
    @classmethod
    def _check_clip_crf(cls, value: int) -> int:
        if not 18 <= value <= 34:
            raise ValueError("must be between 18 and 34")
        return value

    @field_validator("thumbnail_rehost_batch")
    @classmethod
    def _check_rehost_batch(cls, value: int) -> int:
        if not 0 <= value <= 200:
            raise ValueError("must be between 0 and 200")
        return value

    @field_validator("openrouter_base_url", "nvidia_base_url")
    @classmethod
    def _check_api_base_url(cls, value: str) -> str:
        url = value.strip().rstrip("/")
        if not url.startswith(("http://", "https://")) or len(url) < 10:
            raise ValueError("must be a full URL such as https://openrouter.ai/api/v1")
        return url

    @field_validator("transcribe_base_url")
    @classmethod
    def _check_transcribe_base_url(cls, value: str) -> str:
        url = value.strip().rstrip("/")
        if not url.startswith(("http://", "https://")) or len(url) < 10:
            raise ValueError("must be a full URL such as https://api.groq.com/openai/v1")
        return url

    @field_validator("transcribe_model")
    @classmethod
    def _check_transcribe_model(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("must not be empty")
        return value.strip()

    @field_validator("scrape_poll_seconds", "describe_poll_seconds", "upload_poll_seconds")
    @classmethod
    def _check_poll_seconds(cls, value: int) -> int:
        if not 5 <= value <= 86400:
            raise ValueError("must be between 5 and 86400 seconds")
        return value

    @field_validator("connections_poll_seconds", "metrics_poll_seconds")
    @classmethod
    def _check_cycle_poll(cls, value: int) -> int:
        if not 300 <= value <= 86400:
            raise ValueError("must be between 300 and 86400 seconds")
        return value

    @field_validator("hygiene_poll_seconds")
    @classmethod
    def _check_hygiene_poll(cls, value: int) -> int:
        if not 600 <= value <= 604800:
            raise ValueError("must be between 600 and 604800 seconds")
        return value

    @field_validator("connections_check_hours")
    @classmethod
    def _check_check_hours(cls, value: int) -> int:
        if not 1 <= value <= 720:
            raise ValueError("must be between 1 and 720 hours")
        return value

    @field_validator("metrics_max_age_days")
    @classmethod
    def _check_metrics_age(cls, value: int) -> int:
        if not 1 <= value <= 365:
            raise ValueError("must be between 1 and 365 days")
        return value

    @field_validator("metrics_batch")
    @classmethod
    def _check_metrics_batch(cls, value: int) -> int:
        if not 1 <= value <= 500:
            raise ValueError("must be between 1 and 500")
        return value

    @field_validator("scrape_lease_seconds")
    @classmethod
    def _check_lease_seconds(cls, value: int) -> int:
        if not 60 <= value <= 86400:
            raise ValueError("must be between 60 and 86400 seconds")
        return value

    @field_validator("apify_poll_seconds", "ig_poll_seconds")
    @classmethod
    def _check_small_poll(cls, value: float) -> float:
        if not 1 <= value <= 60:
            raise ValueError("must be between 1 and 60 seconds")
        return value

    @field_validator("apify_max_wait_seconds", "ig_max_wait_seconds")
    @classmethod
    def _check_max_wait(cls, value: float) -> float:
        if not 10 <= value <= 3600:
            raise ValueError("must be between 10 and 3600 seconds")
        return value

    @cached_property
    def resolved_worker_id(self) -> str:
        return self.worker_id.strip() or socket.gethostname()

    @property
    def cloudinary_enabled(self) -> bool:
        return bool(
            (self.cloudinary_cloud_name or "").strip()
            and self.cloudinary_api_key is not None
            and self.cloudinary_api_key.get_secret_value().strip()
            and self.cloudinary_api_secret is not None
            and self.cloudinary_api_secret.get_secret_value().strip()
        )

    def build_cipher(self) -> Cipher:
        previous: list[bytes] = []
        if self.encryption_key_previous is not None:
            previous = [
                parse_key(p) for p in self.encryption_key_previous.get_secret_value().split(",")
            ]
        return Cipher(parse_key(self.encryption_key.get_secret_value()), previous)

    def secret_values(self) -> list[str]:
        """Literal secrets, used by the log redaction filter."""
        values = [
            self.supabase_service_role_key.get_secret_value(),
            self.encryption_key.get_secret_value(),
        ]
        if self.encryption_key_previous is not None:
            values.extend(
                p.strip() for p in self.encryption_key_previous.get_secret_value().split(",")
            )
        for secret in (self.cloudinary_api_key, self.cloudinary_api_secret):
            if secret is not None and secret.get_secret_value().strip():
                values.append(secret.get_secret_value().strip())
        return [v for v in values if v]


def load_settings(**overrides: object) -> Settings:
    """Load settings; raise ConfigError listing every problem in plain language."""
    try:
        return Settings(**overrides)  # type: ignore[arg-type]
    except ValidationError as exc:
        lines = []
        for err in exc.errors():
            name = ".".join(str(p) for p in err["loc"]).upper() or "settings"
            msg = (
                "is required but not set"
                if err["type"] == "missing"
                else err["msg"].removeprefix("Value error, ")
            )
            lines.append(f"  - {name}: {msg}")
        raise ConfigError("Invalid configuration:\n" + "\n".join(lines)) from None
