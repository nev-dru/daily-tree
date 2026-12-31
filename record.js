// What the tree reads from the app's own record. The app answers at most 2,000 rows and 250 ms a query,
// so past days are read once, a week at a time, and only yesterday and today stay live.

const DONE = "t.status = 'done' AND t.kind = 'work' AND t.closed_reason IN ('merged','landed','answered','finished')";
const PUSHED = "FROM v_task_events_v1 e JOIN v_tasks_v1 t ON t.task_id = e.task_id WHERE e.kind = 'pr_opened'";

const ROWS = `SELECT t.task_id i, t.key k, t.project_key p, t.closed_reason r, t.closed_at a,
  (SELECT round(sum(minutes)) FROM v_task_time_v1 x WHERE x.task_id = t.task_id AND x.lane = 'working') m, NULL x, t.model mo,
  (SELECT sum(coalesce(input, 0) + coalesce(output, 0) + coalesce(cache_read, 0) + coalesce(cache_write, 0)) FROM v_usage_v1 u WHERE u.task_id = t.task_id) s,
  (SELECT round(coalesce(sum(minutes), 0)) FROM v_task_time_v1 x WHERE x.task_id = t.task_id AND x.lane = 'waiting-on-you') y
  FROM v_tasks_v1 t WHERE ${DONE} AND t.closed_at >= ? AND t.closed_at < ?
  UNION ALL SELECT t.task_id, t.key, t.project_key, 'push', e.at, NULL, e.text, t.model, NULL, NULL ${PUSHED} AND e.at >= ? AND e.at < ?
  ORDER BY 5 LIMIT 2000`;

const TITLES = `SELECT t.task_id i, t.title t FROM v_tasks_v1 t WHERE ${DONE} AND t.closed_at >= ? AND t.closed_at < ?
  UNION SELECT t.task_id, t.title ${PUSHED} AND e.at >= ? AND e.at < ? LIMIT 2000`;

const MORE_TITLES = `UNION SELECT t.task_id, t.title FROM v_cards_v1 c JOIN v_tasks_v1 t ON t.task_id = c.task_id WHERE t.kind = 'work' AND c.resolved_at >= ? AND c.resolved_at < ?
  UNION SELECT t.task_id, t.title FROM v_tasks_v1 t WHERE t.kind = 'work' AND (t.status = 'dropped' OR t.closed_reason = 'superseded') AND t.closed_at >= ? AND t.closed_at < ?`;

// A turn's tokens are written when it ends, so a pull request counts the turn that opened it. tu: turns, s: tokens,
// y: minutes the choice waited, fa: failed or stopped runs, rw: rounds of review, ca: cards, re: replies.
const NUMBERS = `WITH E AS (
  SELECT t.task_id i, t.key k, t.project_key p, t.model mo, t.priority pr, 'done' r, t.closed_at a, NULL y FROM v_tasks_v1 t WHERE ${DONE} AND t.closed_at >= ? AND t.closed_at < ?
  UNION ALL SELECT t.task_id, t.key, t.project_key, t.model, t.priority, 'push', e.at, NULL ${PUSHED} AND e.at >= ? AND e.at < ?
  UNION ALL SELECT t.task_id, t.key, t.project_key, t.model, t.priority, 'choice', c.resolved_at, round((c.resolved_at - c.created_at) / 60000.0) FROM v_cards_v1 c JOIN v_tasks_v1 t ON t.task_id = c.task_id
    WHERE t.kind = 'work' AND c.author IN ('crewmate','firstmate') AND c.chosen_action IS NOT NULL AND c.chosen_action NOT LIKE 'host:%' AND c.chosen_action NOT LIKE 'script:%'
    AND c.chosen_action NOT IN ('close','closed','merge','discard') AND length(c.chosen_action) < 40 AND c.resolved_at >= ? AND c.resolved_at < ?
  UNION ALL SELECT t.task_id, t.key, t.project_key, t.model, t.priority, 'drop', t.closed_at, NULL FROM v_tasks_v1 t WHERE t.kind = 'work' AND (t.status = 'dropped' OR t.closed_reason = 'superseded') AND t.closed_at >= ? AND t.closed_at < ?),
Z AS (SELECT i, k, p, mo, pr, r, a, max(y) y,
  CASE r WHEN 'done' THEN 9e15 WHEN 'push' THEN coalesce((SELECT min(z.at) FROM v_usage_v1 z WHERE z.task_id = i AND z.at >= a), a) ELSE a END z FROM E GROUP BY i, r, a),
U AS (SELECT Z.i, Z.r, Z.a, count(*) tu, sum(coalesce(input, 0) + coalesce(output, 0) + coalesce(cache_read, 0) + coalesce(cache_write, 0)) s
  FROM Z JOIN v_usage_v1 u ON u.task_id = Z.i AND u.at <= Z.z GROUP BY 1, 2, 3),
V AS (SELECT Z.i, Z.r, Z.a, sum(v.kind IN ('failed','interrupted')) fa, sum(v.kind = 'review') rw FROM Z JOIN v_task_events_v1 v ON v.task_id = Z.i
  AND v.kind IN ('failed','interrupted','review') AND (Z.r = 'done' OR v.at <= Z.a) GROUP BY 1, 2, 3)
SELECT Z.i, Z.k, Z.p, Z.mo, Z.pr, Z.r, Z.a, Z.y, U.tu, U.s, V.fa, V.rw,
  (SELECT count(*) FROM v_cards_v1 c WHERE c.task_id = Z.i AND (Z.r = 'done' OR c.created_at <= Z.a)) ca,
  (SELECT count(*) FROM v_card_threads_v1 h WHERE h.key = Z.k AND h.who = 'captain' AND (Z.r = 'done' OR h.at <= Z.a)) re
FROM Z LEFT JOIN U ON U.i = Z.i AND U.r = Z.r AND U.a = Z.a LEFT JOIN V ON V.i = Z.i AND V.r = Z.r AND V.a = Z.a ORDER BY Z.a LIMIT 2000`;

const MODELS = "SELECT model m, min(created_at) a FROM v_tasks_v1 WHERE model IS NOT NULL GROUP BY model ORDER BY 2, 1";

const FIRSTS = `SELECT p, min(a) a, min(f) f, sum(f IS NOT NULL AND f < ?) n FROM (
  SELECT t.project_key p, t.closed_at a, t.closed_at f FROM v_tasks_v1 t WHERE ${DONE}
  UNION ALL SELECT t.project_key, e.at, NULL ${PUSHED}) GROUP BY p ORDER BY 2, 1`;

const PROJECTS = "SELECT key k, name n FROM v_projects_v1";
const HOUR = 3600000;
const within = (sql, from, to) => Array.from({ length: sql.split("?").length - 1 }, (_, i) => (i % 2 ? to : from));

export function recordOf(read) {
	const once = (sql, params = []) =>
		new Promise((resolve) => {
			let stop = null;
			let over = false;
			const end = (answer) => {
				if (over) return;
				over = true;
				clearTimeout(late);
				if (stop) stop();
				resolve(answer);
			};
			const late = setTimeout(() => end({ refused: "no_answer", message: "The record did not answer" }), 15000);
			stop = read(sql, params, end);
			if (over) stop();
		});
	const rowsIn = (answer) => {
		if (answer.refused) throw new Error(answer.message);
		return answer.rows;
	};
	const rowsOf = async (sql, params) => rowsIn(await once(sql, params));
	// a stretch with too much for one answer is read in halves
	const span = async (sql, from, to) => {
		const answer = await once(sql, within(sql, from, to));
		const cut = answer.truncated || answer.refused === "sql_timeout" || (answer.rows && answer.rows.length === 2000);
		if (cut && to - from > HOUR) {
			const mid = Math.round((from + to) / 2);
			return [...(await span(sql, from, mid)), ...(await span(sql, mid, to))];
		}
		return rowsIn(answer);
	};
	const weeks = async (sql, from, to) => {
		const all = [];
		for (let at = to; at > from; at -= 168 * HOUR)
			all.unshift(...(await span(sql, Math.max(from, at - 168 * HOUR), at)));
		return all;
	};
	const live = (sql) => (from, listener, lost) =>
		read(sql, within(sql, from, 9e15), (answer) => (answer.refused ? lost(answer.message) : listener(answer.rows)));
	return {
		past: (from, to) => weeks(ROWS, from, to), numbers: (from, to) => weeks(NUMBERS, from, to), models: () => rowsOf(MODELS),
		firsts: (from) => rowsOf(FIRSTS, [from]), projects: () => rowsOf(PROJECTS),
		titles: (from, to, more) => {
			const sql = more ? TITLES.replace("LIMIT", MORE_TITLES + " LIMIT") : TITLES;
			return rowsOf(sql, within(sql, from, to));
		},
		live: live(ROWS), liveNumbers: live(NUMBERS),
	};
}
