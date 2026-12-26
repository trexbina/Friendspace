import Link from "next/link";

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string }>;
}) {
  const { name } = await searchParams;
  const displayName = name || "Friend";

  return (
    <div className="min-h-screen fs-hero-gradient flex items-center justify-center p-6">
      <div className="w-full max-w-[460px] bg-white rounded-[16px] p-10 shadow-2xl text-center">
        <img
          src="/images/smiley-blue.png"
          alt="FriendSpace"
          className="w-16 h-16 mx-auto mb-4 object-contain"
        />
        <h1 className="text-3xl font-bold text-[#2c3e50]">
          Welcome, {displayName}!
        </h1>
        <p className="text-gray-600 mt-3 leading-relaxed">
          Your FriendSpace account is ready. Log in now to customize your profile,
          connect with friends, and share your moments.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center mt-7 px-8 py-3 rounded-full bg-[#2d89ef] hover:bg-[#1e6ec7] text-white font-semibold transition shadow-md"
        >
          Continue to Login
        </Link>
      </div>
    </div>
  );
}
