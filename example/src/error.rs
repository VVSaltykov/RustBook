use axum::{http::StatusCode, response::{IntoResponse, Response}, Json};
use serde_json::json;

pub enum ApiError {
    Invalid(&'static str),
    Unauthorized,
    Forbidden,
    Missing,
    Conflict,
    Internal,
}

impl From<sqlx::Error> for ApiError {
    fn from(e: sqlx::Error) -> Self {
        if let Some(db) = e.as_database_error() {
            if db.is_unique_violation() {
                return Self::Conflict;
            }
        }
        tracing::error!(kind = ?std::mem::discriminant(&e), "database failure");
        Self::Internal
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        use StatusCode as S;
        let (status, message) = match self {
            Self::Invalid(msg) => (S::UNPROCESSABLE_ENTITY, msg),
            Self::Unauthorized => (S::UNAUTHORIZED, "Войдите в аккаунт или проверьте логин и пароль"),
            Self::Forbidden => (S::FORBIDDEN, "Проверьте заголовок X-Taskbook"),
            Self::Missing => (S::NOT_FOUND, "Задача не найдена"),
            Self::Conflict => (S::CONFLICT, "Логин занят или версия задачи устарела"),
            Self::Internal => (S::INTERNAL_SERVER_ERROR, "Ошибка сервера"),
        };
        (status, Json(json!({"error": message, "status": status.as_u16()}))).into_response()
    }
}
pub type Api<T> = Result<T, ApiError>;
