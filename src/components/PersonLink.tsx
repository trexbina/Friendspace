import React from "react";
import Link from "next/link";

/** Someone's picture and name, which open their profile. Visitors have to log in first. */
export default function PersonLink({
  person,
  signedIn,
  size,
  className,
}: {
  person: { id: number; fullName: string; avatarUrl: string };
  signedIn: boolean;
  /** Classes for the size of the picture. */
  size: string;
  className: string;
}) {
  return (
    <Link
      href={signedIn ? `/profile/${person.id}` : "/"}
      className={`inline-flex items-center gap-2.5 min-w-0 hover:underline ${className}`}
    >
      <img src={person.avatarUrl} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
      <span className="min-w-0 break-words">{person.fullName}</span>
    </Link>
  );
}
