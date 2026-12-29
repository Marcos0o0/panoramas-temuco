use axum::{http::StatusCode, routing::get, Json, Router};
use chrono::{NaiveDate, NaiveTime, Utc};
use chrono_tz::America::Santiago;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::{
    error::Error,
    sync::{Arc, Mutex},
};
use tower_http::services::ServeDir;

#[derive(Serialize, Deserialize)]
struct Item {
    id: String,
    name: String,
    category: String,
    sector: String,
    address: String,
    source: String,
    reviewed: NaiveDate,
    price: Option<u32>,
    family: bool,
    indoor: bool,
    description: String,
    organizer: String,
    booking: Option<String>,
    hours: Option<String>,
    // None indica un lugar permanente.
    sessions: Option<Vec<Session>>,
}
#[derive(Serialize, Deserialize)]
struct Session {
    date: NaiveDate,
    start: Option<NaiveTime>,
    end: Option<NaiveTime>,
}

fn normalize(value: &str) -> String {
    value
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

fn load(db: &mut Connection, input: &str) -> Result<(), Box<dyn Error>> {
    let tx = db.transaction()?;
    for item in serde_json::from_str::<Vec<Item>>(input)? {
        if item.id.is_empty()
            || !item
                .id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-')
            || [&item.name, &item.address, &item.category, &item.sector]
                .iter()
                .any(|s| s.trim().is_empty())
            || !item.source.starts_with("https://")
            || item
                .booking
                .as_ref()
                .is_some_and(|s| !s.starts_with("https://"))
        {
            return Err("Datos o enlaces inválidos".into());
        }
        let key = format!("{}|{}", normalize(&item.name), normalize(&item.address));
        tx.execute("DELETE FROM slots WHERE id=?1", [&item.id])?;
        tx.execute(
            "INSERT INTO items VALUES (?1,?2) ON CONFLICT(id) DO UPDATE SET body=excluded.body",
            params![item.id, serde_json::to_string(&item)?],
        )?;
        let insert = |slot: String| -> rusqlite::Result<()> {
            tx.execute(
                "INSERT INTO slots VALUES (?1,?2,?3)",
                params![key, slot, item.id],
            )?;
            Ok(())
        };
        if let Some(sessions) = &item.sessions {
            if sessions.is_empty() {
                return Err("Evento sin fechas".into());
            }
            for s in sessions {
                if s.start.zip(s.end).is_some_and(|(a, b)| a >= b) {
                    return Err("Horario inválido".into());
                }
                insert(format!(
                    "{} {}",
                    s.date,
                    s.start.map(|t| t.to_string()).unwrap_or_default()
                ))?;
            }
        } else {
            insert("permanente".into())?
        }
    }
    tx.commit()?;
    Ok(())
}

fn open(path: &str) -> rusqlite::Result<Connection> {
    let db = Connection::open(path)?;
    db.execute_batch(
        "CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,body TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS slots(venue TEXT,slot TEXT,id TEXT,UNIQUE(venue,slot));",
    )?;
    Ok(db)
}

fn active(db: &Connection) -> Result<Vec<Item>, Box<dyn Error>> {
    let now = Utc::now().with_timezone(&Santiago);
    let mut query = db.prepare("SELECT body FROM items ORDER BY id")?;
    let mut list = vec![];
    for row in query.query_map([], |r| r.get::<_, String>(0))? {
        let mut item: Item = serde_json::from_str(&row?)?;
        if let Some(times) = &mut item.sessions {
            times.retain(|s| {
                s.date > now.date_naive()
                    || (s.date == now.date_naive() && s.end.is_none_or(|t| t > now.time()))
            });
            if times.is_empty() {
                continue;
            }
            times.sort_by_key(|s| (s.date, s.start));
        }
        list.push(item);
    }
    Ok(list)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    let path = std::env::var("DB_PATH").unwrap_or_else(|_| "temuco.sqlite".into());
    let first_start = !std::path::Path::new(&path).try_exists()?;
    let mut db = open(&path)?;
    if let Some(file) = std::env::args().nth(1) {
        return load(&mut db, &std::fs::read_to_string(file)?);
    }
    if first_start && std::env::var_os("RAILWAY_VOLUME_MOUNT_PATH").is_some() {
        load(&mut db, include_str!("../data/temuco.json"))?;
    }
    let db = Arc::new(Mutex::new(db));
    let app = Router::new()
        .route(
            "/api/panoramas",
            get(move || async move {
                let guard = db.lock().map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
                active(&guard)
                    .map(Json)
                    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
            }),
        )
        .fallback_service(ServeDir::new("dist"));
    let port = std::env::var("PORT").unwrap_or_else(|_| "3000".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

#[test]
fn duplicates_and_expiry() {
    let mut db = open(":memory:").unwrap();
    let fixture = r#"[{"name":"Cine","id":"uno","address":"Centro","category":"Cine","sector":"Centro","source":"https://example.org","reviewed":"2020-01-01","family":true,"indoor":true,"description":"","organizer":"","sessions":[{"date":"2020-01-01"}]}]"#;
    load(&mut db, fixture).unwrap();
    assert!(load(&mut db, &fixture.replace("uno", "dos")).is_err());
    assert!(active(&db).unwrap().is_empty());
}
