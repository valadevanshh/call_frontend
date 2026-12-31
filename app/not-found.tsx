import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Page not found</h1>
      <p className="max-w-md text-sm text-slate-500">That address is not part of Calling Studio.</p>
      <Link href="/campaigns" className="btn-primary mt-2">
        Back to campaigns
      </Link>
    </div>
  );
}
