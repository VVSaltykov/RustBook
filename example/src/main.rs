mod auth;
mod error;
mod tasks;

use axum::{
    extract::{DefaultBodyLimit, Request, State},
    http::{Method, StatusCode},
    middleware::{self, Next},
    response::{Html, IntoResponse, Response},
    routing::{get, post}, Router,
};
use sqlx::{PgPool, postgres::PgPoolOptions};
use std::time::{Duration, Instant};
use tower_http::timeout::TimeoutLayer;

async fn ready(State(pool): State<PgPool>) -> StatusCode {
    match sqlx::query("SELECT 1").execute(&pool).await {
        Ok(_) => StatusCode::OK,
        Err(_) => StatusCode::SERVICE_UNAVAILABLE,
    }
}

async fn observe(req: Request, next: Next) -> Response {
    let start = Instant::now();
    let method = req.method().clone();
    let path = req.extensions().get::<axum::extract::MatchedPath>()
        .map(|p| p.as_str().to_owned()).unwrap_or_default();
    if !matches!(method, Method::GET | Method::HEAD)
        && req.headers().get("x-taskbook").and_then(|h| h.to_str().ok()) != Some("1") {
        return error::ApiError::Forbidden.into_response();
    }
    let mut response = next.run(req).await;
    response.headers_mut().insert("cache-control", "no-store".parse().unwrap());
    tracing::info!(%method, %path, status=response.status().as_u16(),
                   ms=start.elapsed().as_millis() as u64, "HTTP");
    response
}

fn app(pool: PgPool) -> Router {
    Router::new()
        .route("/", get(|| async { Html(include_str!("../public/index.html")) }))
        .route("/health", get(|| async { "ok" }))
        .route("/ready", get(ready))
        .route("/api/register", post(auth::register))
        .route("/api/login", post(auth::login))
        .route("/api/logout", post(auth::logout))
        .route("/api/tasks", get(tasks::list).post(tasks::create))
        .route("/api/tasks/{id}", get(tasks::get).patch(tasks::change).delete(tasks::remove))
        .layer(DefaultBodyLimit::max(16 * 1024))
        .layer(TimeoutLayer::with_status_code(StatusCode::REQUEST_TIMEOUT, Duration::from_secs(10)))
        .layer(middleware::from_fn(observe))
        .with_state(pool)
}

async fn shutdown() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{signal, SignalKind};
        let mut term = signal(SignalKind::terminate()).expect("SIGTERM");
        tokio::select! {
            _ = term.recv() => {},
            _ = tokio::signal::ctrl_c() => {},
        }
    }
    #[cfg(not(unix))]
    let _ = tokio::signal::ctrl_c().await;
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt().init();
    let url = std::env::var("DATABASE_URL")?;
    let bind = std::env::var("BIND").unwrap_or_else(|_| "127.0.0.1:9090".to_owned());
    let pool = PgPoolOptions::new().max_connections(8)
        .acquire_timeout(Duration::from_secs(3)).connect(&url).await?;
    sqlx::migrate!().run(&pool).await?;
    let listener = tokio::net::TcpListener::bind(&bind).await?;
    tracing::info!(%bind, "ready");
    axum::serve(listener, app(pool.clone())).with_graceful_shutdown(shutdown()).await?;
    pool.close().await;
    Ok(())
}
