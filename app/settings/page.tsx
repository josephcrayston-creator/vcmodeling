"use client"

import { useState, useEffect } from "react"
import {
  Key, RefreshCw, CheckCircle2,
  Shield, Save
} from "lucide-react"

interface SettingsData {
  crunchbaseKey: string
  anthropicKey: string
  autoSync: boolean
  lastSyncAt: string | null
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    crunchbaseKey: "",
    anthropicKey: "",
    autoSync: false,
    lastSyncAt: null,
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data) {
          setSettings({
            crunchbaseKey: data.crunchbaseKey || "",
            anthropicKey: data.anthropicKey || "",
            autoSync: data.autoSync || false,
            lastSyncAt: data.lastSyncAt || null,
          })
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setSaved(false)
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
      if (res.ok) {
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    } catch (error) {
      console.error("Failed to save settings:", error)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <RefreshCw className="h-8 w-8 text-black animate-spin" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl">
      <div className="space-y-6">
        {/* API Keys */}
        <div className="glass rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-lg bg-amber-500/15 flex items-center justify-center">
              <Key className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-black">API Keys</h2>
              <p className="text-sm text-[#717e92]">Required for AI analysis and funding data</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#717e92] mb-1.5">
                Anthropic API Key
              </label>
              <input
                type="password"
                value={settings.anthropicKey}
                onChange={(e) => setSettings({ ...settings, anthropicKey: e.target.value })}
                placeholder="sk-ant-..."
                className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              />
              <p className="text-xs text-[#717e92] mt-1">Used for AI-powered analysis. Without this, mock analysis is used.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#717e92] mb-1.5">
                Crunchbase API Key
              </label>
              <input
                type="password"
                value={settings.crunchbaseKey}
                onChange={(e) => setSettings({ ...settings, crunchbaseKey: e.target.value })}
                placeholder="Enter your Crunchbase API key..."
                className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              />
              <p className="text-xs text-[#717e92] mt-1">Used for funding round data. Without this, mock data is shown.</p>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-black px-6 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
          {saved && (
            <div className="flex items-center gap-1.5 text-sm text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Settings saved
            </div>
          )}
        </div>

        {/* Info */}
        <div className="glass rounded-xl p-4">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-[#717e92] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-[#717e92]">
                API keys are stored locally in your database. They are never sent to external services except for their intended API calls.
              </p>
              <p className="text-xs text-[#717e92] mt-1">
                Without API keys configured, the app uses mock data for all AI and funding features.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
