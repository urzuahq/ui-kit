use std::{env, fmt::Write as _, net::SocketAddr, path::PathBuf};

use axum::{
    Router,
    extract::{Path, State},
    http::{HeaderValue, StatusCode, header},
    response::{Html, IntoResponse, Response},
    routing::get,
};

const KIT_TAG: &str = "v1.12.0";
const KIT_RELEASES: &str = "https://github.com/urzuahq/ui-kit/releases/download";

#[derive(Clone)]
struct AppState {
    kit_dir: Option<PathBuf>,
}

struct Session {
    title: &'static str,
    summary: &'static str,
    state: &'static str,
    label: &'static str,
    tone: &'static str,
    machine: &'static str,
    age: &'static str,
}

struct Approval {
    kind: &'static str,
    agent: &'static str,
    what: &'static str,
    why: &'static str,
    command: &'static str,
}

struct Machine {
    name: &'static str,
    status: &'static str,
    glyph: &'static str,
    seen: &'static str,
    cpu: u8,
    sessions: u8,
}

struct Spend {
    spent: f64,
    budget: f64,
    breakdown: &'static [(&'static str, f64)],
}

struct LogLine {
    time: &'static str,
    level: &'static str,
    text: &'static str,
}

struct Status {
    sessions: Vec<Session>,
    approval: Approval,
    machines: Vec<Machine>,
    spend: Spend,
    log: Vec<LogLine>,
}

fn status() -> Status {
    Status {
        sessions: vec![
            Session {
                title: "orders-api",
                summary: "Run the index migration on staging first, or straight to prod?",
                state: "needs-answer",
                label: "Needs answer",
                tone: "needs",
                machine: "build-01",
                age: "24m",
            },
            Session {
                title: "billing-worker",
                summary: "Wants to run a database migration on staging",
                state: "needs-approval",
                label: "Needs approval",
                tone: "needs",
                machine: "build-02",
                age: "6m",
            },
            Session {
                title: "infra",
                summary: "Terraform plan failed: provider auth expired",
                state: "failed",
                label: "Failed",
                tone: "error",
                machine: "devbox",
                age: "1h",
            },
            Session {
                title: "search-indexer",
                summary: "Rebuilding the trigram index (step 3 of 5)",
                state: "working",
                label: "Working",
                tone: "working",
                machine: "build-01",
                age: "12m",
            },
            Session {
                title: "api",
                summary: "Pull request #398 merged into main",
                state: "merged",
                label: "Merged",
                tone: "merged",
                machine: "devbox",
                age: "3h",
            },
        ],
        approval: Approval {
            kind: "Permission",
            agent: "billing-worker",
            what: "Run a database migration on staging",
            why: "to add the retry_at column the backoff fix needs.",
            command: "pnpm db:migrate --env staging",
        },
        machines: vec![
            Machine {
                name: "build-01",
                status: "online",
                glyph: "ready",
                seen: "just now",
                cpu: 34,
                sessions: 2,
            },
            Machine {
                name: "build-02",
                status: "degraded",
                glyph: "needs-approval",
                seen: "4m ago",
                cpu: 93,
                sessions: 1,
            },
            Machine {
                name: "mac-mini",
                status: "offline",
                glyph: "offline",
                seen: "2h ago",
                cpu: 0,
                sessions: 0,
            },
        ],
        spend: Spend {
            spent: 31.4,
            budget: 50.0,
            breakdown: &[("Atlas", 18.9), ("Birch", 9.4), ("Cedar", 3.1)],
        },
        log: vec![
            LogLine {
                time: "14:02:11",
                level: "info",
                text: "Starting session in /srv/work/billing",
            },
            LogLine {
                time: "14:02:19",
                level: "warn",
                text: "deprecated package left-pad@1.3.0 still in the tree",
            },
            LogLine {
                time: "14:02:31",
                level: "error",
                text: "charge.test.ts: expected 2 distinct keys to equal 1",
            },
            LogLine {
                time: "14:02:44",
                level: "info",
                text: "retrying with --runInBand <3 attempts left>",
            },
        ],
    }
}

fn esc(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for c in input.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

fn money(amount: f64) -> String {
    format!("${amount:.2}")
}

fn level_word(percent: u8) -> &'static str {
    match percent {
        90.. => "near limit",
        70..=89 => "getting close",
        _ => "",
    }
}

fn level(percent: u8) -> &'static str {
    match percent {
        90.. => "high",
        70..=89 => "warn",
        _ => "ok",
    }
}

fn sessions_html(sessions: &[Session]) -> String {
    let mut out =
        String::from(r#"<div class="uk-session-list" role="listbox" aria-label="Sessions">"#);
    for s in sessions {
        let _ = write!(
            out,
            r#"<article class="uk-session" role="option" aria-selected="false" data-state="{state}">
  <span class="uk-glyph uk-session__glyph" data-state="{state}" aria-hidden="true"></span>
  <span class="uk-session__title">{title}</span>
  <span class="uk-session__summary">{summary}</span>
  <span class="uk-session__meta"><span class="uk-machine" style="--uk-identity: var(--uk-identity-teal)">{machine}</span></span>
  <span class="uk-state uk-session__state" data-tone="{tone}"><span class="uk-state__label">{label}</span><span class="uk-state__timer">{age}</span></span>
</article>"#,
            state = esc(s.state),
            title = esc(s.title),
            summary = esc(s.summary),
            machine = esc(s.machine),
            tone = esc(s.tone),
            label = esc(s.label),
            age = esc(s.age),
        );
    }
    out.push_str("</div>");
    out
}

fn approval_html(a: &Approval) -> String {
    format!(
        r#"<div class="uk-approval" data-kind="permission">
  <header class="uk-approval__head">
    <span class="uk-approval__kind">{kind}</span>
    <span class="uk-agent">{agent}</span>
  </header>
  <p class="uk-approval__what">{what} <span class="uk-approval__why">{why}</span></p>
  <pre class="uk-code">{command}</pre>
  <div class="uk-approval__actions">
    <button class="uk-btn" type="button">Deny</button>
    <button class="uk-btn uk-btn--primary" type="button">Allow once</button>
  </div>
</div>"#,
        kind = esc(a.kind),
        agent = esc(a.agent),
        what = esc(a.what),
        why = esc(a.why),
        command = esc(a.command),
    )
}

fn machines_html(machines: &[Machine]) -> String {
    let mut out = String::from(r#"<div class="uk-machine-list">"#);
    for m in machines {
        let word = level_word(m.cpu);
        let _ = write!(
            out,
            r#"<article class="uk-machine-card" data-status="{status}">
  <header class="uk-machine-card__head">
    <h3 class="uk-machine-card__name">{name}</h3>
    <span class="uk-machine-card__status"><span class="uk-glyph" data-state="{glyph}" aria-hidden="true"></span>{status_label}</span>
  </header>
  <p class="uk-machine-card__seen">Last seen <span class="uk-machine-card__ago">{seen}</span></p>
  <dl class="uk-machine-card__meters">
    <div class="uk-machine-card__meter" data-level="{level}">
      <dt class="uk-machine-card__label">CPU</dt>
      <dd class="uk-machine-card__reading">
        <span class="uk-machine-card__bar" aria-hidden="true" style="--uk-usage: {cpu}%"></span><span class="uk-machine-card__pct">{cpu}%</span><span class="uk-machine-card__level">{word}</span>
      </dd>
    </div>
  </dl>
  <p class="uk-machine-card__sessions"><strong>{sessions}</strong> running sessions</p>
</article>"#,
            status = esc(m.status),
            status_label = esc(&capitalise(m.status)),
            glyph = esc(m.glyph),
            name = esc(m.name),
            seen = esc(m.seen),
            level = level(m.cpu),
            cpu = m.cpu,
            word = word,
            sessions = m.sessions,
        );
    }
    out.push_str("</div>");
    out
}

fn capitalise(word: &str) -> String {
    let mut chars = word.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
        None => String::new(),
    }
}

fn spend_html(s: &Spend) -> String {
    let percent = (s.spent / s.budget * 100.0).round();
    let breakdown = s
        .breakdown
        .iter()
        .map(|(name, amount)| {
            format!(
                r#"{{"name":"{}","amount":{}}}"#,
                name.replace('\\', "\\\\").replace('"', "\\\""),
                amount
            )
        })
        .collect::<Vec<_>>()
        .join(",");
    format!(
        r#"<uk-spend-meter budget="{budget}" spent="{spent}" currency="USD" locale="en-US" breakdown="{breakdown}">
  <p>{spent_text} of {budget_text} &middot; {percent}%</p>
</uk-spend-meter>"#,
        budget = s.budget,
        spent = s.spent,
        breakdown = esc(&format!("[{breakdown}]")),
        spent_text = esc(&money(s.spent)),
        budget_text = esc(&format!("${:.0}", s.budget)),
        percent = percent,
    )
}

fn log_html(lines: &[LogLine]) -> String {
    let mut out = String::from(
        r#"<uk-log max-lines="500" style="--uk-log-height: 220px"><div class="uk-log__lines" aria-label="Build log">"#,
    );
    for (i, line) in lines.iter().enumerate() {
        let _ = write!(
            out,
            r#"<div class="uk-log__line" data-level="{level}"><span class="uk-log__no" aria-hidden="true">{no}</span><time class="uk-log__time">{time}</time><span class="uk-log__level">{label}</span><span class="uk-log__text">{text}</span></div>"#,
            level = esc(line.level),
            no = i + 1,
            time = esc(line.time),
            label = esc(&line.level.to_uppercase()),
            text = esc(line.text),
        );
    }
    out.push_str("</div></uk-log>");
    out
}

fn asset_urls(kit_dir: &Option<PathBuf>) -> (String, String) {
    if kit_dir.is_some() {
        ("/static/ui-kit.css".into(), "/static/ui-kit.js".into())
    } else {
        (
            format!("{KIT_RELEASES}/{KIT_TAG}/ui-kit.css"),
            format!("{KIT_RELEASES}/{KIT_TAG}/ui-kit.js"),
        )
    }
}

fn page(state: &AppState) -> String {
    let data = status();
    let (css, js) = asset_urls(&state.kit_dir);
    format!(
        r#"<!doctype html>
<html lang="en" data-theme="auto">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Agent status</title>
  <link rel="stylesheet" href="{css}">
  <script type="module" src="{js}"></script>
  <style>
    main {{ display: grid; gap: 24px; max-width: 960px; margin: 0 auto; padding: 24px 16px; }}
    section {{ display: grid; gap: 8px; }}
    h1, h2 {{ margin: 0; }}
  </style>
</head>
<body class="uk-app" data-theme="auto">
  <main>
    <h1>Agent status</h1>
    <section aria-labelledby="sessions"><h2 id="sessions">Sessions</h2>{sessions}</section>
    <section aria-labelledby="approval"><h2 id="approval">Waiting for approval</h2>{approval}</section>
    <section aria-labelledby="machines"><h2 id="machines">Machines</h2>{machines}</section>
    <section aria-labelledby="spend"><h2 id="spend">Spend today</h2>{spend}</section>
    <section aria-labelledby="log"><h2 id="log">Log</h2>{log}</section>
  </main>
</body>
</html>"#,
        css = esc(&css),
        js = esc(&js),
        sessions = sessions_html(&data.sessions),
        approval = approval_html(&data.approval),
        machines = machines_html(&data.machines),
        spend = spend_html(&data.spend),
        log = log_html(&data.log),
    )
}

async fn index(State(state): State<AppState>) -> Html<String> {
    Html(page(&state))
}

async fn asset(State(state): State<AppState>, Path(name): Path<String>) -> Response {
    let content_type = match name.as_str() {
        "ui-kit.css" => "text/css; charset=utf-8",
        "ui-kit.js" => "text/javascript; charset=utf-8",
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    let Some(dir) = state.kit_dir else {
        return StatusCode::NOT_FOUND.into_response();
    };
    match tokio::fs::read(dir.join(&name)).await {
        Ok(bytes) => (
            [(header::CONTENT_TYPE, HeaderValue::from_static(content_type))],
            bytes,
        )
            .into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

#[tokio::main]
async fn main() {
    let state = AppState {
        kit_dir: env::var_os("UI_KIT_DIR").map(PathBuf::from),
    };
    let port = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3000);
    let addr = SocketAddr::from(([127, 0, 0, 1], port));

    let app = Router::new()
        .route("/", get(index))
        .route("/static/{name}", get(asset))
        .with_state(state);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("bind the listen address");
    println!("Status page on http://{addr}");
    axum::serve(listener, app).await.expect("serve");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_markup() {
        assert_eq!(
            esc(r#"<a href="x">&'"#),
            "&lt;a href=&quot;x&quot;&gt;&amp;&#39;"
        );
    }

    #[test]
    fn page_escapes_data_and_names_every_section() {
        let html = page(&AppState { kit_dir: None });
        assert!(html.contains("&lt;3 attempts left&gt;"));
        assert!(!html.contains("<3 attempts"));
        for id in ["sessions", "approval", "machines", "spend", "log"] {
            assert!(html.contains(&format!(r#"id="{id}""#)));
        }
        assert!(html.contains("releases/download/v1.12.0/ui-kit.css"));
    }
}
