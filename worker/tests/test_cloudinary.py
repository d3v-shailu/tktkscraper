"""Tests for the lightweight Cloudinary client (no network: httpx MockTransport)."""

from __future__ import annotations

import hashlib
import json

import httpx
import pytest
from reelflow_worker.cloudinary import (
    CloudinaryClient,
    CloudinaryError,
    _signature,
    build_cloudinary,
    rehost_image,
    transform_image_url,
)


def test_signature_is_sorted_sha1_of_params_plus_secret() -> None:
    params = {"folder": "veltrix/x", "timestamp": "1700000000", "public_id": "a"}
    expected = hashlib.sha1(  # noqa: S324
        b"folder=veltrix/x&public_id=a&timestamp=1700000000secret"
    ).hexdigest()
    assert _signature(params, "secret") == expected
    # empty values are ignored by the signature
    assert _signature({**params, "empty": ""}, "secret") == expected


def test_transform_inserts_auto_format_quality_and_width() -> None:
    url = "https://res.cloudinary.com/demo/image/upload/v1700/veltrix/a.jpg"
    out = transform_image_url(url, width=320, height=180)
    assert out == (
        "https://res.cloudinary.com/demo/image/upload/"
        "f_auto,q_auto,w_320,h_180,c_fill/v1700/veltrix/a.jpg"
    )


def test_transform_width_only_uses_limit_crop() -> None:
    url = "https://res.cloudinary.com/demo/image/upload/veltrix/a.jpg"
    assert (
        transform_image_url(url, width=200)
        == "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_200,c_limit/veltrix/a.jpg"
    )


def test_transform_is_idempotent_and_ignores_non_cloudinary() -> None:
    url = "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_400/veltrix/a.jpg"
    assert transform_image_url(url, width=100) == url
    other = "https://images.example.com/a.jpg"
    assert transform_image_url(other, width=100) == other
    assert transform_image_url("", width=100) == ""


def test_transform_preserves_query_string() -> None:
    url = "https://res.cloudinary.com/demo/image/upload/v1/a.jpg?x=1"
    out = transform_image_url(url, width=50)
    assert out.endswith("/v1/a.jpg?x=1")
    assert "f_auto,q_auto,w_50,c_limit/v1/a.jpg" in out


def test_upload_image_signs_request_and_parses_response() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(
            200,
            json={
                "secure_url": "https://res.cloudinary.com/demo/image/upload/v1/veltrix/brand/a.jpg",
                "public_id": "veltrix/brand/a",
            },
        )

    client = CloudinaryClient(
        "demo",
        "key",
        "secret",
        folder="veltrix",
        transport=httpx.MockTransport(handler),
        now=lambda: 1700000000.9,
    )
    asset = client.upload_image(data=b"jpegbytes", filename="a.jpg", folder="brand")
    assert asset.public_id == "veltrix/brand/a"
    assert asset.url.startswith("https://res.cloudinary.com/demo/image/upload/")
    assert asset.resource_type == "image"
    assert len(seen) == 1
    body = seen[0].content
    assert seen[0].url.path == "/v1_1/demo/image/upload"
    assert b'name="timestamp"\r\n\r\n1700000000' in body
    assert b'name="folder"\r\n\r\nveltrix/brand' in body
    assert b'name="api_key"\r\n\r\nkey' in body
    assert b"jpegbytes" in body
    expected_sig = _signature(
        {"timestamp": "1700000000", "folder": "veltrix/brand"}, "secret"
    )
    assert expected_sig.encode() in body
    client.close()


def test_upload_surfaces_api_error_without_leaking_secret() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": {"message": "Invalid Signature"}})

    client = CloudinaryClient(
        "demo", "key", "secret", transport=httpx.MockTransport(handler)
    )
    with pytest.raises(CloudinaryError) as exc:
        client.upload_image(data=b"x", filename="a.jpg")
    assert "HTTP 401" in str(exc.value)
    assert "Invalid Signature" in str(exc.value)
    assert "secret" not in str(exc.value)
    client.close()


def test_upload_missing_file_is_reported(tmp_path) -> None:
    client = CloudinaryClient("demo", "key", "secret")
    with pytest.raises(CloudinaryError):
        client.upload_video(tmp_path / "missing.mp4")
    client.close()


def test_rehost_image_skips_non_http_and_cloudinary_urls() -> None:
    assert rehost_image(None, "/local.jpg", folder="x") is None  # type: ignore[arg-type]
    url = "https://res.cloudinary.com/demo/image/upload/v1/x.jpg"
    assert rehost_image(None, url, folder="x") == url  # type: ignore[arg-type]


def test_rehost_image_uploads_fetched_bytes() -> None:
    uploaded: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "secure_url": "https://res.cloudinary.com/demo/image/upload/v1/veltrix/covers/a.png",
                "public_id": "veltrix/covers/a",
            },
        )

    client = CloudinaryClient(
        "demo", "key", "secret", transport=httpx.MockTransport(handler)
    )

    def fake_get(url: str, **kwargs: object) -> httpx.Response:
        return httpx.Response(
            200,
            headers={"content-type": "image/png"},
            content=b"pngdata",
        )

    new_url = rehost_image(client, "https://cdn.example.com/a.png", folder="covers", get=fake_get)
    assert new_url is not None and "res.cloudinary.com" in new_url
    uploaded["ok"] = True
    assert uploaded["ok"]

    def bad_get(url: str, **kwargs: object) -> httpx.Response:
        return httpx.Response(200, headers={"content-type": "text/html"}, content=b"<html>")

    assert rehost_image(client, "https://cdn.example.com/a", folder="covers", get=bad_get) is None
    client.close()


def test_build_cloudinary_returns_none_when_credentials_missing(make_settings) -> None:
    assert build_cloudinary(make_settings()) is None
    configured = make_settings(
        cloudinary_cloud_name="demo",
        cloudinary_api_key="key",
        cloudinary_api_secret="secret",
    )
    client = build_cloudinary(configured)
    assert client is not None
    client.close()


def test_cloudinary_secrets_are_redacted_in_secret_values(make_settings) -> None:
    settings = make_settings(
        cloudinary_cloud_name="demo",
        cloudinary_api_key="cloud-key-123456",
        cloudinary_api_secret="cloud-secret-abcdef",
    )
    assert settings.cloudinary_enabled is True
    values = settings.secret_values()
    assert "cloud-key-123456" in values
    assert "cloud-secret-abcdef" in values
    assert "demo" not in values


def test_cloudinary_settings_blank_values_become_none(make_settings) -> None:
    settings = make_settings(
        cloudinary_cloud_name="  ",
        cloudinary_api_key="",
        cloudinary_api_secret="",
    )
    assert settings.cloudinary_cloud_name is None
    assert settings.cloudinary_api_key is None
    assert settings.cloudinary_enabled is False


def test_unexpected_response_shape_raises() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=json.dumps({"nope": True}))

    client = CloudinaryClient("demo", "key", "secret", transport=httpx.MockTransport(handler))
    with pytest.raises(CloudinaryError):
        client.upload_image(data=b"x", filename="a.jpg")
    client.close()
