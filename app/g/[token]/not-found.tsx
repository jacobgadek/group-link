import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900">404</h1>
        <p className="mt-4 text-lg text-gray-600">
          Group not found
        </p>
        <p className="mt-2 text-sm text-gray-500">
          The group you&apos;re looking for doesn&apos;t exist or has been removed.
        </p>
        <div className="mt-8">
          <Link
            href="/"
            className="inline-block rounded-md bg-black px-6 py-3 text-base font-medium text-white transition-colors hover:bg-gray-800"
          >
            Go to home
          </Link>
        </div>
      </div>
    </div>
  );
}

