import { NextResponse } from "next/server";
import { createClient, getClients } from "@/lib/services/crm-service";

export async function GET() {
  const clients = await getClients();
  return NextResponse.json({ data: clients });
}

export async function POST(request: Request) {
  const body = await request.json();
  const result = await createClient(body);
  return NextResponse.json(result, { status: 201 });
}
