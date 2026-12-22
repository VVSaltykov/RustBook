use axum::{extract::{Path, Query, State}, http::StatusCode, Json};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use crate::{auth::User, error::{Api, ApiError}};

#[derive(Serialize, sqlx::FromRow)]
pub struct Task {
    id: i32,
    title: String,
    done: bool,
    version: i32,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateTask {
    title: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ChangeTask {
    done: bool,
    version: i32,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Page {
    before: Option<i32>,
    limit: Option<i64>,
    done: Option<bool>,
}

fn valid_title(raw: &str) -> Api<&str> {
    let title = raw.trim();
    if !(1..=120).contains(&title.chars().count()) || title.contains('\0') {
        return Err(ApiError::Invalid("Название должно содержать от 1 до 120 символов"));
    }
    Ok(title)
}

pub async fn create(
    User(owner): User, State(pool): State<PgPool>, Json(input): Json<CreateTask>,
) -> Api<(StatusCode, Json<Task>)> {
    let title = valid_title(&input.title)?;
    let mut tx = pool.begin().await?;
    let task = sqlx::query_as::<_, Task>(
        "INSERT INTO tasks(owner_id, title) VALUES ($1, $2)
         RETURNING id, title, done, version"
    ).bind(owner).bind(title).fetch_one(&mut *tx).await?;
    sqlx::query("INSERT INTO task_events(task_id, action) VALUES ($1, 'created')")
        .bind(task.id).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(task)))
}

pub async fn get(
    User(owner): User, State(pool): State<PgPool>, Path(id): Path<i32>,
) -> Api<Json<Task>> {
    let row = sqlx::query_as::<_, Task>(
        "SELECT id, title, done, version FROM tasks WHERE owner_id=$1 AND id=$2"
    ).bind(owner).bind(id).fetch_optional(&pool).await?;
    Ok(Json(row.ok_or(ApiError::Missing)?))
}

pub async fn list(
    User(owner): User, State(pool): State<PgPool>, Query(page): Query<Page>,
) -> Api<Json<Vec<Task>>> {
    let limit = page.limit.unwrap_or(20);
    if !(1..=50).contains(&limit) {
        return Err(ApiError::Invalid("limit должен быть от 1 до 50"));
    }
    let rows = sqlx::query_as::<_, Task>(
        "SELECT id, title, done, version FROM tasks
         WHERE owner_id=$1 AND ($2::int IS NULL OR id < $2)
           AND ($3::boolean IS NULL OR done=$3)
         ORDER BY id DESC LIMIT $4"
    ).bind(owner).bind(page.before).bind(page.done).bind(limit)
     .fetch_all(&pool).await?;
    Ok(Json(rows))
}

pub async fn change(
    User(owner): User, State(pool): State<PgPool>,
    Path(id): Path<i32>, Json(input): Json<ChangeTask>,
) -> Api<Json<Task>> {
    let row = sqlx::query_as::<_, Task>(
        "UPDATE tasks SET done=$3, version=version+1
         WHERE owner_id=$1 AND id=$2 AND version=$4
         RETURNING id, title, done, version"
    ).bind(owner).bind(id).bind(input.done).bind(input.version)
     .fetch_optional(&pool).await?;
    if let Some(task) = row {
        return Ok(Json(task));
    }
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM tasks WHERE owner_id=$1 AND id=$2)"
    ).bind(owner).bind(id).fetch_one(&pool).await?;
    if exists { Err(ApiError::Conflict) } else { Err(ApiError::Missing) }
}

pub async fn remove(
    User(owner): User, State(pool): State<PgPool>, Path(id): Path<i32>,
) -> Api<StatusCode> {
    let n = sqlx::query("DELETE FROM tasks WHERE owner_id=$1 AND id=$2")
        .bind(owner).bind(id).execute(&pool).await?.rows_affected();
    if n == 0 { return Err(ApiError::Missing); }
    Ok(StatusCode::NO_CONTENT)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn trims_before_checking() {
        assert_eq!(valid_title("  чай ").ok(), Some("чай"));
        assert!(valid_title("  \t ").is_err());
    }
    #[test]
    fn counts_unicode_not_bytes() {
        assert!(valid_title(&"я".repeat(120)).is_ok());
        assert!(valid_title(&"я".repeat(121)).is_err());
    }
}
