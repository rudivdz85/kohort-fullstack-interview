'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface AppListItem {
  id: number;
  name: string;
  companyName: string;
  campaignCount: number;
}

export default function HomePage() {
  const [apps, setApps] = useState<AppListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchApps() {
      try {
        const res = await fetch('/api/apps');

        if (!res.ok) {
          setError('Failed to load apps');
          return;
        }

        const data: AppListItem[] = await res.json();
        setApps(data);
      } catch {
        setError('Unable to connect to the server');
      } finally {
        setLoading(false);
      }
    }

    fetchApps();
  }, []);

  if (loading) return <p className="p-8">Loading...</p>;

  if (error) return <p className="p-8 text-red-600">{error}</p>;

  return (
    <main className="max-w-3xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">Apps</h1>
      <div className="space-y-3">
        {apps.map((app) => (
          <Link
            key={app.id}
            href={`/apps/${app.id}`}
            className="block bg-white rounded-lg border p-4 hover:border-blue-400 transition-colors"
          >
            <div className="font-semibold">{app.name}</div>
            <div className="text-sm text-gray-500">
              {app.companyName} &middot; {app.campaignCount} campaigns
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
