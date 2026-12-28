export function formatTime(date, hourFormat, locale) {
  const options = { hour: "numeric", minute: "2-digit" };
  if (hourFormat === "12") options.hourCycle = "h12";
  if (hourFormat === "24") options.hourCycle = "h23";
  // Leave out AM/PM: it crowds the clock, and you know which half of the day it is.
  return new Intl.DateTimeFormat(locale, options)
    .formatToParts(date)
    .filter((part) => part.type !== "dayPeriod")
    .map((part) => part.value)
    .join("")
    .trim();
}

export function formatDate(date, locale) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function startClock(timeEl, dateEl, getHourFormat) {
  let timer;
  const tick = () => {
    clearTimeout(timer);
    const now = new Date();
    timeEl.textContent = formatTime(now, getHourFormat());
    timeEl.dateTime = now.toTimeString().slice(0, 5);
    dateEl.textContent = formatDate(now);
    timer = setTimeout(tick, 60_000 - (now.getTime() % 60_000) + 20);
  };
  // Timers are throttled in background tabs and stop during sleep.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
  tick();
  return tick;
}
