
import "server-only";

import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type NotificationInput = {
  businessId: string;
  taskId: string;
  recipientEmail: string;
  eventType: string;
  taskTitle: string;
};

type MarketingTaskDetails = {
  title: string;
  instructions: string | null;
  due_date: string | null;
  deliverable_notes: string | null;
  deliverable_url: string | null;
  review_notes: string | null;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return replacements[character] ?? character;
  });
}

function htmlParagraph(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br />");
}

function getNotificationContent(
  eventType: string,
  task: MarketingTaskDetails,
) {
  switch (eventType) {
    case "task_assigned":
      return {
        heading: "New Marketing Task Assigned",
        message: "A new marketing task has been assigned to you.",
        notesLabel: "Task Instructions",
        notes: task.instructions ?? "",
      };

    case "work_submitted":
      return {
        heading: "Marketing Task Submitted for Review",
        message: "An employee has submitted work for your review.",
        notesLabel: "Employee Submission Notes",
        notes: task.deliverable_notes ?? "",
      };

    case "changes_requested":
      return {
        heading: "Changes Requested",
        message: "The requestor has requested changes to your work.",
        notesLabel: "Requested Changes",
        notes: task.review_notes ?? "",
      };

    case "task_approved":
      return {
        heading: "Marketing Task Approved",
        message: "Your submitted work has been approved.",
        notesLabel: "Approval Notes",
        notes: task.review_notes ?? "",
      };

    default:
      return {
        heading: "Marketing Task Update",
        message: "A marketing task has been updated.",
        notesLabel: "Notes",
        notes: "",
      };
  }
}

export async function notifyMarketingTask(
  input: NotificationInput,
) {
  const { data: record, error } = await supabaseAdmin
    .from("marketing_task_notifications")
    .insert({
      business_id: input.businessId,
      task_id: input.taskId,
      recipient_email: input.recipientEmail,
      event_type: input.eventType,
    })
    .select("id")
    .single();

  if (error || !record) {
    console.error("Marketing notification queue failed", error);
    return;
  }

  await retryMarketingNotification(record.id);
}

export async function retryMarketingNotification(
  id: string,
  _title?: string,
  _taskId?: string,
) {
  const { data: record, error: recordError } =
    await supabaseAdmin
      .from("marketing_task_notifications")
      .select("*")
      .eq("id", id)
      .single();

  if (recordError || !record || record.status === "sent") {
    return;
  }

  const { data: task, error: taskError } =
    await supabaseAdmin
      .from("marketing_tasks")
      .select(
        "title,instructions,due_date,deliverable_notes,deliverable_url,review_notes",
      )
      .eq("id", record.task_id)
      .eq("business_id", record.business_id)
      .single();

  let errorMessage: string | null = null;
  let messageId: string | null = null;

  try {
    if (taskError || !task) {
      throw new Error(
        taskError?.message ?? "Marketing task not found",
      );
    }

    const details = task as MarketingTaskDetails;

    const content = getNotificationContent(
      record.event_type,
      details,
    );

    const base = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "https://discovery.thefreshfacialbar.com"
    ).replace(/\/$/, "");

    const link =
      `${base}/fresh-desk/my-tasks?task=` +
      encodeURIComponent(record.task_id);

    const subject = `Fresh Desk: ${content.heading} — ${details.title}`;

    const textSections = [
      content.heading,
      "",
      `Task: ${details.title}`,
      "",
      content.message,
    ];

    const htmlSections = [
      `<h2>${escapeHtml(content.heading)}</h2>`,
      `<p><strong>Task:</strong> ${escapeHtml(details.title)}</p>`,
      `<p>${escapeHtml(content.message)}</p>`,
    ];

    if (record.event_type === "task_assigned" && details.due_date) {
      textSections.push("", `Due Date: ${details.due_date}`);
      htmlSections.push(
        `<p><strong>Due Date:</strong> ${escapeHtml(details.due_date)}</p>`,
      );
    }

    if (content.notes.trim()) {
      textSections.push(
        "",
        `${content.notesLabel}:`,
        content.notes,
      );

      htmlSections.push(
        `<h3>${escapeHtml(content.notesLabel)}</h3>`,
        `<p>${htmlParagraph(content.notes)}</p>`,
      );
    }

    if (
      record.event_type === "work_submitted" &&
      details.deliverable_url?.trim()
    ) {
      textSections.push(
        "",
        `Deliverable: ${details.deliverable_url}`,
      );

      const deliverableUrl = details.deliverable_url.trim();

      // Only render safe web URLs as clickable HTML links.
      if (/^https?:\/\//i.test(deliverableUrl)) {
        htmlSections.push(
          `<p><strong>Deliverable:</strong> ` +
          `<a href="${escapeHtml(deliverableUrl)}">` +
          `${escapeHtml(deliverableUrl)}</a></p>`,
        );
      } else {
        htmlSections.push(
          `<p><strong>Deliverable:</strong> ` +
          `${escapeHtml(deliverableUrl)}</p>`,
        );
      }
    }

    textSections.push("", `Open Task: ${link}`);

    htmlSections.push(
      `<p style="margin-top:24px">` +
      `<a href="${escapeHtml(link)}">` +
      `Open Task in Fresh Desk</a></p>`,
    );

    const text = textSections.join("\n");
    const html = htmlSections.join("\n");

    const key = process.env.RESEND_API_KEY;
    const from =
      process.env.RESEND_FROM_EMAIL ||
      process.env.EMAIL_FROM;

    if (!key || !from) {
      throw new Error(
        "RESEND_API_KEY or RESEND_FROM_EMAIL not configured",
      );
    }

    const result = await new Resend(key).emails.send({
      from,
      to: record.recipient_email,
      subject,
      html,
      text,
    });

    if (result.error) {
      throw new Error(result.error.message);
    }

    messageId = result.data?.id ?? null;
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message : String(error);
  }

  const { error: updateError } = await supabaseAdmin
    .from("marketing_task_notifications")
    .update({
      status: errorMessage ? "failed" : "sent",
      attempts: (record.attempts ?? 0) + 1,
      provider_message_id: messageId,
      error_message: errorMessage,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", record.business_id);

  if (updateError || errorMessage) {
    console.error(
      "Marketing notification delivery",
      updateError ?? errorMessage,
    );
  }
}
