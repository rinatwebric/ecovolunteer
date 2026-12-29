/**
 * Smoke checks for the demo data layer (lib/demo/*). Run: npm test
 * Exercises the same semantics as the Supabase implementation:
 * date filters, leaderboard periods, participation gate on reports,
 * one-report-per-task, rejection resubmit, idempotent moderation
 * points, self-moderation block and delete-task guard.
 */
import assert from "node:assert/strict";
import { demoApi } from "../lib/demo/api";
import { DEMO_ACCOUNTS, setDemoUserId } from "../lib/demo/session";
import { getDb } from "../lib/demo/store";
import { getCurrentMonthKey, getCurrentWeekKey } from "../lib/date-keys";

const main = async () => {
  assert.match(getCurrentWeekKey(), /^\d{4}-W\d{2}$/, "ISO week key format");
  assert.match(getCurrentMonthKey(), /^\d{4}-\d{2}$/, "month key format");
  console.log("ok - period keys");

  const all = await demoApi.getEvents();
  assert.equal(all.length, 7, "seed has 7 events");
  assert.ok(all[0] && new Date(all[0].endAt).getTime() >= Date.now(), "upcoming events first");
  const past = await demoApi.getEvents({ filter: "past" });
  assert.equal(past.length, 2, "two past events");
  const today = await demoApi.getEvents({ filter: "today" });
  assert.ok(today.some((e) => e.id === "event-1"), "today filter finds today's event");
  console.log("ok - event filters");

  const weekBoard = await demoApi.getLeaderboard("week");
  assert.ok(weekBoard.length >= 8, "week leaderboard seeded");
  assert.ok(weekBoard[0].points >= weekBoard[weekBoard.length - 1].points, "week sorted desc");
  const totalBoard = await demoApi.getLeaderboard("total");
  assert.equal(totalBoard[0].name, "Анна Соколова", "total leader");
  console.log("ok - leaderboard");

  setDemoUserId(DEMO_ACCOUNTS.volunteer.id);
  const participation = await demoApi.getMyParticipation("event-3");
  assert.equal(participation?.status, "joined", "demo volunteer pre-joined event-3");

  await assert.rejects(
    () =>
      demoApi.submitReport({
        eventId: "event-2",
        taskId: "event-2-task-1",
        photoUrls: ["x.jpg"],
      }),
    /Сначала присоединитесь/,
    "report without participation blocked"
  );
  console.log("ok - participation gate");

  const submitted: any = await demoApi.submitReport({
    eventId: "event-3",
    taskId: "event-3-task-1",
    comment: "Готово",
    photoUrls: ["photo.jpg"],
  });
  assert.equal(submitted.moderation_status, "pending");
  await assert.rejects(
    () =>
      demoApi.submitReport({
        eventId: "event-3",
        taskId: "event-3-task-1",
        photoUrls: ["photo.jpg"],
      }),
    /уже отправлен/,
    "duplicate report blocked"
  );
  console.log("ok - submit + duplicate guard");

  const before = getDb().profiles.find((p) => p.id === DEMO_ACCOUNTS.volunteer.id)!.points_total;
  setDemoUserId(DEMO_ACCOUNTS.admin.id);
  await demoApi.adminModerateReport(submitted.id, true);
  const afterApprove = getDb().profiles.find((p) => p.id === DEMO_ACCOUNTS.volunteer.id)!
    .points_total;
  assert.equal(afterApprove, before + 25, "approve awards task points once");
  await demoApi.adminModerateReport(submitted.id, true);
  const afterSecond = getDb().profiles.find((p) => p.id === DEMO_ACCOUNTS.volunteer.id)!
    .points_total;
  assert.equal(afterSecond, afterApprove, "second approve is idempotent");
  console.log("ok - moderation awards once");

  await assert.rejects(
    () => demoApi.adminDeleteTask("event-3-task-1"),
    /отчет/,
    "task with reports cannot be deleted"
  );
  console.log("ok - delete task guard");

  // Self-moderation: admin joins, submits own report, moderation refused.
  await demoApi.joinEvent("event-3");
  const ownReport: any = await demoApi.submitReport({
    eventId: "event-3",
    taskId: "event-3-task-2",
    photoUrls: ["own.jpg"],
  });
  await assert.rejects(
    () => demoApi.adminModerateReport(ownReport.id, true),
    /собственный/,
    "self-moderation blocked"
  );
  console.log("ok - self-moderation blocked");

  // Rejected report can be resubmitted (seed report-4 belongs to vol-3).
  setDemoUserId("vol-3");
  const resubmitted: any = await demoApi.submitReport({
    eventId: "event-6",
    taskId: "event-6-task-1",
    comment: "Переделал фото",
    photoUrls: ["new.jpg"],
  });
  assert.equal(resubmitted.id, "report-4", "resubmit reuses the same row");
  assert.equal(resubmitted.moderation_status, "pending");
  assert.equal(resubmitted.moderation_reason, null);
  console.log("ok - rejected resubmit");

  console.log("\nAll demo checks passed");
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
