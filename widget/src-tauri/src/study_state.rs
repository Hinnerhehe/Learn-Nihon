use chrono::{Duration, Local, NaiveDate};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DailyBreakdown {
    #[serde(default)]
    pub vocab: u32,
    #[serde(default)]
    pub kanji: u32,
    #[serde(default)]
    pub grammar: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DailyActivity {
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub reviews: u32,
    #[serde(default)]
    pub known: u32,
    #[serde(default)]
    pub forgot: u32,
    #[serde(default)]
    pub goal_met: bool,
    #[serde(default)]
    pub freeze_used: bool,
    #[serde(default)]
    pub breakdown: Option<DailyBreakdown>,
    #[serde(default)]
    pub last_studied_at: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawStudyState {
    #[serde(default = "default_daily_goal")]
    daily_goal: u32,
    #[serde(default)]
    vacation_mode: bool,
    #[serde(default)]
    vacation_started_at: Option<String>,
    #[serde(default = "default_freezes")]
    streak_freezes: u32,
    #[serde(default)]
    daily_log: HashMap<String, DailyActivity>,
}

fn default_daily_goal() -> u32 {
    5
}

fn default_freezes() -> u32 {
    2
}

impl Default for RawStudyState {
    fn default() -> Self {
        Self {
            daily_goal: default_daily_goal(),
            vacation_mode: false,
            vacation_started_at: None,
            streak_freezes: default_freezes(),
            daily_log: HashMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreakSnapshot {
    pub today: String,
    pub daily_goal: u32,
    pub today_reviews: u32,
    pub today_goal_met: bool,
    pub current_streak: u32,
    pub best_streak: u32,
    pub streak_freezes: u32,
    pub vacation_mode: bool,
    pub daily_log: HashMap<String, DailyActivity>,
    pub state_file_path: String,
    pub state_file_exists: bool,
    pub synced_at: String,
}

pub fn state_file_path(project_root: &Path) -> PathBuf {
    project_root.join("data").join("study-state.json")
}

fn fmt_date(d: NaiveDate) -> String {
    d.format("%Y-%m-%d").to_string()
}

fn parse_date(s: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(s, "%Y-%m-%d").ok()
}

fn compute_streaks(state: &RawStudyState, today: NaiveDate) -> (u32, u32) {
    let today_key = fmt_date(today);
    let today_goal_met = state
        .daily_log
        .get(&today_key)
        .map(|d| d.goal_met)
        .unwrap_or(false);

    let mut current_streak: u32 = 0;
    let mut cursor = if today_goal_met {
        today
    } else {
        today - Duration::days(1)
    };

    if state.vacation_mode && !today_goal_met {
        if let Some(vac_str) = state.vacation_started_at.as_deref() {
            if let Some(vac_day) = vac_str.get(0..10).and_then(parse_date) {
                if vac_day <= cursor {
                    cursor = vac_day - Duration::days(1);
                }
            }
        }
    }

    for _ in 0..4000 {
        let key = fmt_date(cursor);
        let Some(entry) = state.daily_log.get(&key) else {
            break;
        };
        if entry.goal_met {
            current_streak += 1;
            cursor -= Duration::days(1);
        } else if entry.freeze_used {
            cursor -= Duration::days(1);
        } else {
            break;
        }
    }

    // Best streak across entire history
    let mut active_dates: Vec<(NaiveDate, bool)> = state
        .daily_log
        .iter()
        .filter_map(|(k, v)| {
            if v.goal_met || v.freeze_used {
                let date_str = if v.date.is_empty() { k.as_str() } else { v.date.as_str() };
                parse_date(date_str).map(|d| (d, v.goal_met))
            } else {
                None
            }
        })
        .collect();
    active_dates.sort_by_key(|(d, _)| *d);

    let mut best_streak = current_streak;
    let mut running: u32 = 0;
    let mut prev_date: Option<NaiveDate> = None;

    for (date, goal_met) in active_dates {
        if let Some(prev) = prev_date {
            if (date - prev).num_days() > 1 {
                running = 0;
            }
        }
        if goal_met {
            running += 1;
            if running > best_streak {
                best_streak = running;
            }
        }
        prev_date = Some(date);
    }

    (current_streak, best_streak)
}

pub fn read_streak_snapshot(project_root: &Path) -> StreakSnapshot {
    let path = state_file_path(project_root);
    let exists = path.is_file();
    let now = Local::now();
    let today = now.date_naive();
    let today_key = fmt_date(today);

    let mut state = if exists {
        fs::read_to_string(&path)
            .ok()
            .and_then(|raw| serde_json::from_str::<RawStudyState>(&raw).ok())
            .unwrap_or_default()
    } else {
        RawStudyState::default()
    };

    if state.daily_goal == 0 {
        state.daily_goal = default_daily_goal();
    }

    // Ensure every entry has its `date` field populated
    for (k, v) in state.daily_log.iter_mut() {
        if v.date.is_empty() {
            v.date = k.clone();
        }
    }

    let today_entry = state.daily_log.get(&today_key);
    let today_reviews = today_entry.map(|d| d.reviews).unwrap_or(0);
    let today_goal_met = today_entry.map(|d| d.goal_met).unwrap_or(false);
    let (current_streak, best_streak) = compute_streaks(&state, today);

    StreakSnapshot {
        today: today_key,
        daily_goal: state.daily_goal,
        today_reviews,
        today_goal_met,
        current_streak,
        best_streak,
        streak_freezes: state.streak_freezes,
        vacation_mode: state.vacation_mode,
        daily_log: state.daily_log,
        state_file_path: path.to_string_lossy().to_string(),
        state_file_exists: exists,
        synced_at: now.to_rfc3339(),
    }
}
