use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier, password_hash::SaltString};
use axum::{extract::{FromRequestParts, State}, http::{HeaderMap, StatusCode, header, request::Parts}, Json};
use rand_core::OsRng;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use sqlx::PgPool;
use crate::error::{Api, ApiError};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Credentials {
    login: String,
    password: String,
}

fn validated(c: Credentials) -> Api<(String, String)> {
    let name = c.login.trim().to_ascii_lowercase();
    if !(3..=32).contains(&name.len()) ||
        !name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') {
        return Err(ApiError::Invalid("Логин — от 3 до 32 латинских букв, цифр или _"));
    }
    if c.password.chars().count() < 12 || c.password.len() > 256 {
        return Err(ApiError::Invalid("Пароль — от 12 символов до 256 байт"));
    }
    Ok((name, c.password))
}

pub async fn register(
    State(pool): State<PgPool>, Json(c): Json<Credentials>,
) -> Api<StatusCode> {
    let (name, password) = validated(c)?;
    let hash = tokio::task::spawn_blocking(move || {
        Argon2::default().hash_password(password.as_bytes(), &SaltString::generate(&mut OsRng))
            .map(|h| h.to_string())
    }).await.map_err(|_| ApiError::Internal)?.map_err(|_| ApiError::Internal)?;
    sqlx::query("INSERT INTO accounts(login, password_hash) VALUES ($1, $2)")
        .bind(name).bind(hash).execute(&pool).await?;
    Ok(StatusCode::CREATED)
}

pub async fn login(
    State(pool): State<PgPool>, Json(c): Json<Credentials>,
) -> Api<(StatusCode, HeaderMap)> {
    let (name, password) = validated(c)?;
    let (id, hash): (i64, String) = sqlx::query_as(
        "SELECT id, password_hash FROM accounts WHERE login=$1"
    ).bind(name).fetch_optional(&pool).await?.ok_or(ApiError::Unauthorized)?;
    let valid = tokio::task::spawn_blocking(move || {
        let parsed = PasswordHash::new(&hash).map_err(|_| ApiError::Internal)?;
        Ok::<bool, ApiError>(Argon2::default().verify_password(password.as_bytes(), &parsed).is_ok())
    }).await.map_err(|_| ApiError::Internal)??;
    if !valid { return Err(ApiError::Unauthorized); }
    let token = uuid::Uuid::new_v4().to_string();
    sqlx::query("INSERT INTO sessions(digest, owner_id, expires_at)
                 VALUES ($1, $2, now() + interval '1 day')")
        .bind(Sha256::digest(token.as_bytes()).to_vec()).bind(id).execute(&pool).await?;
    Ok((StatusCode::NO_CONTENT, cookie(&token, 86400)?))
}

fn cookie(token: &str, seconds: u32) -> Api<HeaderMap> {
    let secure = if std::env::var("SECURE_COOKIE").as_deref() == Ok("1") { "; Secure" } else { "" };
    let value = format!("taskbook={token}; Path=/api; Max-Age={seconds}; HttpOnly; SameSite=Strict{secure}");
    let mut headers = HeaderMap::new();
    headers.insert(header::SET_COOKIE, value.parse().map_err(|_| ApiError::Internal)?);
    Ok(headers)
}

fn digest(headers: &HeaderMap) -> Api<Vec<u8>> {
    let token = headers.get(header::COOKIE).and_then(|v| v.to_str().ok())
        .and_then(|s| s.split(';').find_map(|p| p.trim().strip_prefix("taskbook=")))
        .ok_or(ApiError::Unauthorized)?;
    Ok(Sha256::digest(token.as_bytes()).to_vec())
}

pub struct User(pub i64);

impl FromRequestParts<PgPool> for User {
    type Rejection = ApiError;
    async fn from_request_parts(parts: &mut Parts, pool: &PgPool) -> Api<Self> {
        let owner = sqlx::query_scalar(
            "SELECT owner_id FROM sessions WHERE digest=$1 AND expires_at > now()"
        ).bind(digest(&parts.headers)?).fetch_optional(pool).await?;
        Ok(User(owner.ok_or(ApiError::Unauthorized)?))
    }
}

pub async fn logout(State(pool): State<PgPool>, headers: HeaderMap) -> Api<(StatusCode, HeaderMap)> {
    if let Ok(key) = digest(&headers) {
        sqlx::query("DELETE FROM sessions WHERE digest=$1").bind(key).execute(&pool).await?;
    }
    Ok((StatusCode::NO_CONTENT, cookie("", 0)?))
}
