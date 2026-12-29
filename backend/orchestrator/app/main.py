import collections.abc
import contextlib
import logging

import fastapi
import fastapi.middleware.cors
import sentry_sdk
import slowapi
import slowapi.errors

import app.api.v1.academy as _academy_router
import app.api.v1.auth as _auth_router
import app.api.v1.cinema as _cinema_router
import app.api.v1.commerce as _commerce_router
import app.api.v1.contact as _contact_router
import app.api.v1.dictation as _dictation_router
import app.api.v1.distribution as _distribution_router
import app.api.v1.graph as _graph_router
import app.api.v1.health as _health_router
import app.api.v1.join as _join_router
import app.api.v1.newsletters as _newsletters_router
import app.api.v1.publications as _publications_router
import app.api.v1.readers as _readers_router
import app.api.v1.runs as _runs_router
import app.api.v1.sitecontent as _sitecontent_router
import app.api.v1.support as _support_router
import app.api.v1.twin as _twin_router
import app.api.v1.vault as _vault_router
import app.api.v1.writing as _writing_router
import app.core.errors as _errors
import app.core.logging as _logging
import app.core.middleware as _middleware
import app.core.security as _security
import app.db.session as _session_db
import app.settings as _settings


@contextlib.asynccontextmanager
async def lifespan(app: fastapi.FastAPI) -> collections.abc.AsyncGenerator[None, None]:
    settings: _settings.Settings = _settings.get_settings()
    logger: logging.Logger = _logging.setup_logging(settings.SERVICE_NAME, settings.LOG_LEVEL)
    if settings.SENTRY_DSN:
        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.ENVIRONMENT,
            traces_sample_rate=0.1,
            # Never send request bodies — private content must not reach Sentry.
            send_default_pii=False,
        )
    logger.info(
        "Starting DOT orchestrator",
        extra={
            "service": settings.SERVICE_NAME,
            "environment": settings.ENVIRONMENT,
            "auth_mode": settings.AUTH_MODE,
        },
    )
    yield
    logger.info("DOT orchestrator stopped")


def create_app() -> fastapi.FastAPI:
    settings: _settings.Settings = _settings.get_settings()
    limiter = _security.make_limiter(settings.REDIS_URL)
    # The schema maps every route; public deployments serve the API, not its map.
    public_deployment = settings.ENVIRONMENT in {"production", "staging"}
    fapp = fastapi.FastAPI(
        title=settings.SERVICE_NAME,
        summary="Knowledge and Publication OS orchestrator",
        description=(
            "Coordinates publication releases, source ingestion, source-backed AI, "
            "exports, deletions, and durable workflow state for DOT/Stay."
        ),
        version="0.1.0",
        docs_url=None if public_deployment else "/docs",
        redoc_url=None if public_deployment else "/redoc",
        openapi_url=None if public_deployment else "/openapi.json",
        lifespan=lifespan,
        dependencies=[fastapi.Depends(_session_db.flag_suspended_session)],
        openapi_tags=[
            {"name": "health", "description": "Liveness and readiness probes."},
            {"name": "publications", "description": "Publication Studio workflows."},
            {
                "name": "graph",
                "description": "Digital footprint graph and connector import workflows.",
            },
            {"name": "runs", "description": "Durable workflow run status."},
            {
                "name": "twin",
                "description": "Grounded, tenant-bound digital twin under HKI conformance.",
            },
            {"name": "vault", "description": "Knowledge vault file uploads."},
            {
                "name": "dictation",
                "description": (
                    "Steward-only speech-to-text on this orchestrator. "
                    "Audio and transcripts are never stored."
                ),
            },
            {"name": "auth", "description": "OTP sign-in, session, and invite management."},
            {
                "name": "support",
                "description": "Member funding for the movement. Amounts are set server-side.",
            },
            {
                "name": "commerce",
                "description": "Authenticated first-party purchases and product delivery.",
            },
            {
                "name": "join",
                "description": (
                    "Verified requests to join. Addresses are sealed at rest and the "
                    "queue is never public."
                ),
            },
        ],
    )
    _errors.install_error_handlers(fapp)
    fapp.state.limiter = limiter
    fapp.add_exception_handler(
        slowapi.errors.RateLimitExceeded, slowapi._rate_limit_exceeded_handler
    )
    # Keep failures inside the response pipeline so CORS, security headers, and
    # request IDs remain present instead of masking an exception as a CORS error.
    fapp.add_middleware(
        _security.SessionOriginMiddleware,
        allowed_origins=[*settings.CORS_ORIGINS, settings.FRONTEND_URL],
        require_origin=settings.ENVIRONMENT in {"production", "staging"},
    )
    fapp.add_middleware(_errors.UnhandledExceptionMiddleware)
    fapp.add_middleware(_security.SecurityHeadersMiddleware)
    fapp.add_middleware(_middleware.RequestIdMiddleware)
    fapp.add_middleware(
        fastapi.middleware.cors.CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "X-Request-ID",
            "Idempotency-Key",
            "Cookie",
            # local_header auth mode identifies the tenant with these.
            "X-Owner-Id",
            "X-Actor-Id",
        ],
        expose_headers=["X-Request-ID"],
    )
    fapp.include_router(_health_router.router)
    fapp.include_router(_academy_router.public_router)
    fapp.include_router(_academy_router.router)
    fapp.include_router(_writing_router.router)
    fapp.include_router(_auth_router.router)
    fapp.include_router(_graph_router.public_router)
    fapp.include_router(_graph_router.router)
    fapp.include_router(_publications_router.public_router)
    fapp.include_router(_publications_router.router)
    fapp.include_router(_cinema_router.public_router)
    fapp.include_router(_cinema_router.router)
    fapp.include_router(_runs_router.router)
    fapp.include_router(_sitecontent_router.public_router)
    fapp.include_router(_sitecontent_router.router)
    fapp.include_router(_dictation_router.router)
    fapp.include_router(_support_router.router)
    fapp.include_router(_commerce_router.router)
    fapp.include_router(_contact_router.public_router)
    fapp.include_router(_contact_router.router)
    fapp.include_router(_distribution_router.router)
    fapp.include_router(_join_router.router)
    fapp.include_router(_readers_router.router)
    fapp.include_router(_newsletters_router.router)
    fapp.include_router(_twin_router.public_router)
    fapp.include_router(_twin_router.router)
    fapp.include_router(_vault_router.router)
    return fapp


app: fastapi.FastAPI = create_app()
