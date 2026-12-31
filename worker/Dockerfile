FROM python:3.12-slim AS base
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    # HF Spaces has no persistent disk; keep temp downloads off /app
    DOWNLOAD_DIR=/tmp/downloads
WORKDIR /app

# ffmpeg/ffprobe render Clip Studio highlights (9:16 reframe + burnt captions);
# fonts-dejavu-core gives libass a reliable caption typeface.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml ./
COPY reelflow_worker ./reelflow_worker
RUN pip install --no-cache-dir .

# Run as a non-root user.
RUN useradd --system --create-home reelflow
USER reelflow

EXPOSE 8080
CMD ["python", "-m", "reelflow_worker", "serve"]
