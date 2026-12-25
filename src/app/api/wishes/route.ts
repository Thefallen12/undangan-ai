import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const sender = new URL(request.url).searchParams.get("sender") === "202" ? "202" : "201";
  const wishes = await prisma.wish.findMany({
    where: { sender },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json(
    wishes.map((wish) => ({
      id: wish.id,
      name: wish.name,
      attendance: wish.attendance,
      guests: wish.guests,
      message: wish.message,
      createdAt: wish.createdAt.toISOString(),
    })),
  );
}

export async function POST(request: Request) {
  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const message = String(body.message ?? "").trim();
  const attendance = String(body.attendance ?? "");
  const guests = Number(body.guests ?? 1);
  const guestSlug = String(body.guestSlug ?? "").trim();
  const sender = body.sender === "202" ? "202" : "201";
  if (!name || !message || !["hadir", "berhalangan", "ragu"].includes(attendance)) {
    return NextResponse.json({ error: "Invalid wish" }, { status: 400 });
  }
  const guest = guestSlug
    ? await prisma.guest.findUnique({ where: { sender_slug: { sender, slug: guestSlug } }, select: { id: true } })
    : null;
  const wish = await prisma.wish.create({
    data: {
      sender,
      name,
      message,
      attendance,
      guests: Number.isFinite(guests) ? Math.max(1, guests) : 1,
      guestId: guest?.id ?? null,
    },
  });
  return NextResponse.json({
    id: wish.id,
    name: wish.name,
    attendance: wish.attendance,
    guests: wish.guests,
    message: wish.message,
    createdAt: wish.createdAt.toISOString(),
  });
}
