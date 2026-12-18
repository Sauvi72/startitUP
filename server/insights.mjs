export function summarize(steps, sessions, events, now = Date.now()) {
  const finished = sessions.filter((s) => s.completed);
  const settled = sessions.filter(
    (s) => s.completed || now - s.updated_at >= 30 * 60_000,
  );
  const rows = steps.map((step, i) => {
    const entered = new Set(
      events
        .filter((e) => e.step_id === step.id && e.type === "enter")
        .map((e) => e.session_id),
    );
    const departures = events.filter(
      (e) =>
        e.step_id === step.id &&
        ["advance", "back", "complete"].includes(e.type),
    );
    const abandoned = settled.filter(
      (s) => !s.completed && s.current_step === step.id,
    ).length;
    const misses = events.filter(
      (e) => e.step_id === step.id && e.type === "miss",
    ).length;
    const dwell = departures.length
      ? Math.round(
          departures.reduce((a, e) => a + e.duration, 0) /
            departures.length /
            1000,
        )
      : 0;
    const rate = entered.size
      ? Math.round((abandoned / entered.size) * 100)
      : 0;
    const reasons = [];
    if (entered.size >= 3 && rate >= 30)
      reasons.push({
        kind: "dropoff",
        title: "Help viewers take the next step",
        description: `${rate}% of viewers left here after 30 minutes of inactivity. Shorten the explanation and make the next action specific.`,
        action: "Simplify this step",
      });
    if (departures.length >= 3 && dwell >= 20)
      reasons.push({
        kind: "dwell",
        title: "This step may need a clearer explanation",
        description: `Viewers spent an average of ${dwell}s here. Split the instruction into one action and use a shorter heading.`,
        action: "Clarify this step",
      });
    if (entered.size >= 3 && misses / entered.size >= 1)
      reasons.push({
        kind: "miss",
        title: "Make the interactive area easier to find",
        description: `${misses} clicks landed outside the hotspot. Move the hotspot over the intended action or increase its size.`,
        action: "Adjust hotspot",
      });
    return {
      id: step.id,
      title: step.title,
      index: i + 1,
      viewers: entered.size,
      abandoned,
      dropoff: rate,
      dwell,
      misses,
      reasons,
    };
  });
  return {
    views: sessions.length,
    completed: finished.length,
    completionRate: sessions.length
      ? Math.round((finished.length / sessions.length) * 100)
      : 0,
    pending: sessions.length - settled.length,
    steps: rows,
    insightCount: rows.reduce((n, s) => n + s.reasons.length, 0),
  };
}
