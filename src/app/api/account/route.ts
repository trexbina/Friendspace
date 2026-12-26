import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { parseBirthdate } from "@/lib/account";
import { COUNTRIES } from "@/lib/constants";

const fail = (error: string) => NextResponse.json({ success: false, error }, { status: 400 });

/** Saves the signed-in user's personal details. */
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const text = (key: string) => (typeof body?.[key] === "string" ? body[key].trim() : "");

  const firstname = text("firstname");
  const lastname = text("lastname");
  if (!firstname || !lastname) return fail("First and last name are required.");
  if (firstname.length > 60 || lastname.length > 60) return fail("That name is too long.");

  const gender = text("gender");
  if (!["", "male", "female"].includes(gender)) return fail("Invalid gender.");
  const country = text("country");
  if (country && country !== auth.user.country && !COUNTRIES.includes(country)) {
    return fail("Invalid country.");
  }
  const birthdate = parseBirthdate(text("birthdate"));
  if (typeof birthdate === "string") return fail(birthdate);

  await prisma.user.update({
    where: { id: auth.user.id },
    data: { firstname, lastname, birthdate, gender: gender || null, country: country || null },
  });
  return NextResponse.json({ success: true });
}
