import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import {
  DockButton, MenuField, MenuReadouts, MenuSelect, MenuSwitch, SegmentedButtons, SettingsDock, SettingsMenu,
} from "@/components/controls"

/* Every value here is synthetic. */

const meta: Meta = {
  title: "General UI/Settings menu",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A frosted dock of icon buttons and a tabbed settings panel that opens under it. The dock is a toolbar of real " +
          "buttons (aria-pressed for a toggle, aria-expanded for the one that opens the menu); the menu is a tablist with " +
          "arrow-key navigation. The backdrop here is decoration only.",
      },
    },
  },
}
export default meta
type Story = StoryObj

/** A decorative synthetic spectrogram, so the frosted blur has something to blur. */
function Backdrop() {
  return (
    <svg aria-hidden="true" viewBox="0 0 800 720" preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      <defs>
        <linearGradient id="ssm-warm" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgb(255,255,0)" />
          <stop offset="0.5" stopColor="rgb(102,0,76)" />
          <stop offset="1" stopColor="black" />
        </linearGradient>
        <filter id="ssm-blur"><feGaussianBlur stdDeviation="10" /></filter>
      </defs>
      <rect width="800" height="720" fill="black" />
      <g filter="url(#ssm-blur)" fill="url(#ssm-warm)">
        <rect x="0" y="120" width="620" height="26" />
        <rect x="0" y="210" width="480" height="18" />
        <rect x="0" y="300" width="700" height="34" />
        <rect x="0" y="410" width="360" height="16" />
        <rect x="0" y="500" width="540" height="22" />
      </g>
      <rect x="0" y="640" width="800" height="80" fill="#111" />
      {[40, 90, 150, 210, 300, 380, 470, 560, 640, 720].map((x, i) => (
        <rect key={x} x={x} y={700 - (20 + ((i * 17) % 40))} width="8" height={20 + ((i * 17) % 40)} fill="var(--series-1)" />
      ))}
    </svg>
  )
}

type TabId = "main" | "input"

function Stage({ open: openInit = false, tab: tabInit = "main", source: sourceInit = "song", muted: mutedInit = false,
  playing: playingInit = false, note }: {
  open?: boolean; tab?: TabId; source?: string; muted?: boolean; playing?: boolean; note?: string
}) {
  const [open, setOpen] = React.useState(openInit)
  const [tab, setTab] = React.useState<string>(tabInit)
  const [source, setSource] = React.useState(sourceInit)
  const [muted, setMuted] = React.useState(mutedInit)
  const [playing, setPlaying] = React.useState(playingInit)
  const [a, setA] = React.useState(true)
  const [b, setB] = React.useState(false)

  const sourceFields = source === "song" ? (
    <MenuField label="Song file">
      <MenuSelect defaultValue="a"><option value="a">synthetic-tone-a.wav</option><option value="b">synthetic-tone-b.wav</option></MenuSelect>
    </MenuField>
  ) : source === "device" ? (
    <MenuField label="Device">
      <MenuSelect defaultValue="default"><option value="default">Default input</option></MenuSelect>
    </MenuField>
  ) : (
    <>
      <MenuField label="MIDI port" note={note}>
        <MenuSelect defaultValue="all"><option value="all">All MIDI inputs</option></MenuSelect>
      </MenuField>
      <MenuField label="Instrument">
        <MenuSelect defaultValue="piano"><option value="piano">Piano</option></MenuSelect>
      </MenuField>
    </>
  )

  return (
    <div style={{ position: "relative", width: "100%", height: 720, overflow: "hidden" }}>
      <Backdrop />
      <div style={{ position: "absolute", top: 16, right: 16, zIndex: 3 }}>
        <SettingsDock>
          <DockButton primary icon={playing ? "stop" : "play"} label={playing ? "Stop" : "Play"} onClick={() => setPlaying(!playing)}>
            {playing ? "Stop" : "Play"}
          </DockButton>
          <DockButton icon={muted ? "muted" : "sound"} label={muted ? "Unmute" : "Mute"} pressed={muted} onClick={() => setMuted(!muted)} />
          <DockButton icon={open ? "close" : "settings"} label="Settings" expanded={open} onClick={() => setOpen(!open)} />
        </SettingsDock>
      </div>
      {open && (
        <div style={{ position: "absolute", top: 76, right: 16, zIndex: 2, width: 360, maxWidth: "calc(100% - 32px)" }}>
          <SettingsMenu
            value={tab}
            onChange={setTab}
            tabs={[
              {
                id: "main", label: "Main",
                content: (
                  <>
                    <MenuSwitch title="Effect A" hint="Off plays the original" on={a} onChange={setA} />
                    <MenuSwitch title="Effect B" hint="Second stage" on={b} onChange={setB} />
                    <MenuReadouts items={[{ label: "Level", value: "0.42" }, { label: "Balance", value: "0.10" }]} />
                  </>
                ),
              },
              {
                id: "input", label: "Input",
                content: (
                  <>
                    <SegmentedButtons label="Source" value={source} onChange={setSource}
                      options={[{ value: "song", label: "Song" }, { value: "device", label: "Device" }, { value: "midi", label: "MIDI" }]} />
                    <div style={{ marginTop: 16 }}>{sourceFields}</div>
                  </>
                ),
              },
            ]}
          />
        </div>
      )}
    </div>
  )
}

/** Fully interactive: open the menu, switch tabs with the mouse or the arrow keys. */
export const Playground: Story = { render: () => <Stage /> }

/** Open on the Main tab. */
export const MenuOpenMain: Story = { render: () => <Stage open tab="main" /> }

/** Open on the Input tab with the MIDI source and an empty-port note. */
export const MenuOpenInput: Story = {
  render: () => <Stage open tab="input" source="midi" note="No MIDI inputs found: connect or pair your keyboard." />,
}

/** The dock alone. */
export const Closed: Story = { render: () => <Stage /> }

/** Muted while playing: the mute button is pressed and the primary shows Stop. */
export const Muted: Story = { render: () => <Stage muted playing /> }
