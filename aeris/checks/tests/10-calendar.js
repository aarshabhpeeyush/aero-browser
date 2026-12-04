// The calendar opens from the top bar and shows a month
W.toggleOverlay("#calendar", true); await wait(500);
const days = doc.querySelectorAll("#calendar .cal-day").length;
check(days >= 28 && days <= 31, `The calendar shows ${days} days`);
check(doc.querySelector("#calendar .cal-day.today"), "Today isn't marked");
W.toggleOverlay("#calendar", false);
