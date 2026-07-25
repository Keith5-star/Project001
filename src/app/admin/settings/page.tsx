"use client";

import { useEffect, useState } from "react";

interface SettingsData {
  stripeEnabled: boolean;
  stripeKeySet: boolean;
  stripeKeyMasked: string;
  flutterwaveEnabled: boolean;
  flutterwaveKeySet: boolean;
  flutterwaveKeyMasked: string;
  coinbaseEnabled: boolean;
  coinbaseKeySet: boolean;
  coinbaseKeyMasked: string;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    stripeEnabled: false,
    stripeKey: "",
    flutterwaveEnabled: false,
    flutterwaveKey: "",
    coinbaseEnabled: false,
    coinbaseKey: "",
  });
  const [keyStatus, setKeyStatus] = useState<SettingsData | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch("/api/admin/settings");
        if (res.ok) {
          const data: SettingsData = await res.json();
          setKeyStatus(data);
          setSettings({
            stripeEnabled: data.stripeEnabled,
            stripeKey: "",
            flutterwaveEnabled: data.flutterwaveEnabled,
            flutterwaveKey: "",
            coinbaseEnabled: data.coinbaseEnabled,
            coinbaseKey: "",
          });
        }
      } catch (err) {
        console.error("Failed to load settings:", err);
        setError("Failed to load settings");
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");

      setMessage("Settings saved successfully");
      setSettings((prev) => ({ ...prev, stripeKey: "", flutterwaveKey: "", coinbaseKey: "" }));

      const refresh = await fetch("/api/admin/settings");
      if (refresh.ok) setKeyStatus(await refresh.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Payment Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Configure payment provider integrations and API keys.</p>
      </div>

      {message && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
          {message}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-8">
        <form onSubmit={handleSave} className="space-y-8">
          <ProviderBlock
            title="Stripe"
            subtitle="Credit card payments"
            enabled={settings.stripeEnabled}
            onToggle={(v) => setSettings({ ...settings, stripeEnabled: v })}
            keyValue={settings.stripeKey}
            onKeyChange={(v) => setSettings({ ...settings, stripeKey: v })}
            keySet={keyStatus?.stripeKeySet}
            keyMasked={keyStatus?.stripeKeyMasked}
            placeholder="sk_test_..."
            badge="S"
            badgeColor="bg-purple-600"
          />

          <ProviderBlock
            title="Flutterwave"
            subtitle="Mobile money & African payments"
            enabled={settings.flutterwaveEnabled}
            onToggle={(v) => setSettings({ ...settings, flutterwaveEnabled: v })}
            keyValue={settings.flutterwaveKey}
            onKeyChange={(v) => setSettings({ ...settings, flutterwaveKey: v })}
            keySet={keyStatus?.flutterwaveKeySet}
            keyMasked={keyStatus?.flutterwaveKeyMasked}
            placeholder="FLWSECK_..."
            badge="F"
            badgeColor="bg-orange-600"
          />

          <ProviderBlock
            title="Coinbase Commerce"
            subtitle="Cryptocurrency payments"
            enabled={settings.coinbaseEnabled}
            onToggle={(v) => setSettings({ ...settings, coinbaseEnabled: v })}
            keyValue={settings.coinbaseKey}
            onKeyChange={(v) => setSettings({ ...settings, coinbaseKey: v })}
            keySet={keyStatus?.coinbaseKeySet}
            keyMasked={keyStatus?.coinbaseKeyMasked}
            placeholder="your-api-key"
            badge="C"
            badgeColor="bg-blue-600"
          />

          <div className="pt-4 border-t border-gray-200">
            <button
              type="submit"
              disabled={saving}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-xs text-blue-800">
        API keys are stored server-side only and never exposed to the client. Leave key fields blank to keep existing keys. Environment variables (`STRIPE_SECRET_KEY`, etc.) are used as fallback when no database key is set.
      </div>
    </div>
  );
}

function ProviderBlock({
  title,
  subtitle,
  enabled,
  onToggle,
  keyValue,
  onKeyChange,
  keySet,
  keyMasked,
  placeholder,
  badge,
  badgeColor,
}: {
  title: string;
  subtitle: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  keyValue: string;
  onKeyChange: (v: string) => void;
  keySet?: boolean;
  keyMasked?: string;
  placeholder: string;
  badge: string;
  badgeColor: string;
}) {
  return (
    <div className="p-6 bg-gray-50 rounded-lg border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 ${badgeColor} rounded-lg flex items-center justify-center`}>
            <span className="text-white font-bold">{badge}</span>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{title}</h3>
            <p className="text-xs text-gray-500">{subtitle}</p>
          </div>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onToggle(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-300 peer-focus:ring-2 peer-focus:ring-blue-500 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600" />
        </label>
      </div>
      {enabled && (
        <div>
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wider mb-2">
            Secret Key {keySet && <span className="text-green-600 normal-case">(configured: {keyMasked})</span>}
          </label>
          <input
            type="password"
            value={keyValue}
            onChange={(e) => onKeyChange(e.target.value)}
            placeholder={keySet ? "Enter new key to replace" : placeholder}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}
    </div>
  );
}
