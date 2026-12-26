import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const firstname = typeof body.firstname === "string" ? body.firstname.trim() : "";
    const lastname = typeof body.lastname === "string" ? body.lastname.trim() : "";
    const birthdateRaw = typeof body.birthdate === "string" ? body.birthdate.trim() : "";
    const genderRaw = typeof body.gender === "string" ? body.gender.trim().toLowerCase() : "";
    const country = typeof body.country === "string" ? body.country.trim() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }
    if (password !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: "Passwords do not match." },
        { status: 400 }
      );
    }
    if (!firstname || !lastname) {
      return NextResponse.json(
        { success: false, error: "First and last name are required." },
        { status: 400 }
      );
    }

    let birthdate: Date | null = null;
    if (birthdateRaw) {
      birthdate = new Date(birthdateRaw);
      if (Number.isNaN(birthdate.getTime())) {
        return NextResponse.json(
          { success: false, error: "Invalid birthdate." },
          { status: 400 }
        );
      }
      const today = new Date();
      let age = today.getFullYear() - birthdate.getFullYear();
      const m = today.getMonth() - birthdate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthdate.getDate())) {
        age--;
      }
      if (age < 18) {
        return NextResponse.json(
          { success: false, error: "You must be at least 18 years old to register." },
          { status: 400 }
        );
      }
    }

    const gender =
      genderRaw === "m" || genderRaw === "male"
        ? "male"
        : genderRaw === "f" || genderRaw === "female"
        ? "female"
        : genderRaw || null;

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstname,
        lastname,
        birthdate,
        gender,
        country: country || null,
        role: "user",
        status: "active",
        albums: {
          create: {
            title: "Timeline Photos",
            description: "Photos shared on your timeline.",
          },
        },
        uiSettings: {
          create: {
            settings: {
              themeColor: "#2b7ddb",
              backgroundColor: "#cfcfcf09",
              bioLabelColor: "#d3d3d3",
              bioValueColor: "#6e6e6e",
            },
            imageMode: "fit",
          },
        },
      },
      select: { id: true, firstname: true, lastname: true },
    });

    const fullName = `${user.firstname} ${user.lastname}`.trim();
    return NextResponse.json({ success: true, name: fullName, userId: user.id });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { success: false, error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
