import { NextResponse } from "next/server";
import {
  AlertDispatchError,
  dispatchAlert,
} from "@/lib/services/alert-dispatch";
import type { AlertChannel } from "@/lib/types";

const CHANNELS: readonly AlertChannel[] = ["sms", "whatsapp", "email"];

function isChannel(value: unknown): value is AlertChannel {
  return typeof value === "string" && CHANNELS.includes(value as AlertChannel);
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The request body must be valid JSON." },
      { status: 400 }
    );
  }

  const payload = (body ?? {}) as { alertId?: unknown; channel?: unknown; message?: unknown };

  if (typeof payload.alertId !== "string" || !payload.alertId.trim()) {
    return NextResponse.json(
      { error: "A document alert is required." },
      { status: 400 }
    );
  }

  if (!isChannel(payload.channel)) {
    return NextResponse.json(
      { error: "Choose SMS, WhatsApp or Email." },
      { status: 400 }
    );
  }

  try {
    const result = await dispatchAlert(payload.alertId, payload.channel, typeof payload.message === "string" ? payload.message : undefined);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AlertDispatchError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error("Unexpected alert dispatch failure", error);
    return NextResponse.json(
      { error: "The alert could not be sent. Please try again." },
      { status: 500 }
    );
  }
}
