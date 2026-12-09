import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "fleet-rto-agents",
    timestamp: new Date().toISOString(),
  });
}
