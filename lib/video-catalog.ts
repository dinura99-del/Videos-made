export type VideoProject = {
  id: string;
  slug: string;
  tabLabel: string;
  title: string;
  specs: string;
  durationLabel: string;
  durationSec: number;
  src: string;
  apiSrc: string;
  downloadName: string;
  scenes: { time: number; label: string }[];
};

export const DRIVE_FOLDER_NAME = '4K Shorts Exports';

export const VIDEO_PROJECTS: VideoProject[] = [
  {
    id: 'airplane-mode-4k',
    slug: 'airplane-mode-4k',
    tabLabel: '4K Airplane Mode (New)',
    title: "Why Airplane Mode Isn't Just About the Plane",
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 BT.709 · Clean 2D Prompt-Motion + Tight-Tracked Kinetic Captions + 28 Vidplate SFX',
    durationLabel: '58.2s',
    durationSec: 58.2,
    src: '/airplane-mode-4k.mp4?v=2',
    apiSrc: '/api/video/airplane-mode-4k?v=2',
    downloadName: 'airplane-mode-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · Airplane Mode & 1991 FCC Rule' },
      { time: 8.9, label: '02 · Ground Obstacles vs 35,000 ft' },
      { time: 16.5, label: '03 · Multi-Tower Hearing & Frequency Reuse' },
      { time: 27.6, label: '04 · FCC vs Aviation COM & NAV' },
      { time: 37.35, label: '05 · Poor Coverage & Battery Drain' },
      { time: 43.75, label: '06 · Crew Instructions & Honest Poll' },
      { time: 51.35, label: '07 · Subscribe & In-Flight Wi-Fi Teaser' },
    ],
  },
  {
    id: 'battery-20-80-4k',
    slug: 'battery-20-80-4k',
    tabLabel: '4K Battery 20–80%',
    title: 'Why 100% Charge Ages Your Battery Faster',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 BT.709 · Clean Minimalist 2D Motion + Synced Medium Inter Captions + Vidplate SFX',
    durationLabel: '59.0s',
    durationSec: 59.0,
    src: '/battery-20-80-4k.mp4',
    apiSrc: '/api/video/battery-20-80-4k',
    downloadName: 'battery-20-80-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · 100% Charge vs Staying There' },
      { time: 8.75, label: '02 · 4.35V Voltage & Heat Aging' },
      { time: 18.1, label: '03 · 0% Deep Discharge Stress' },
      { time: 21.8, label: '04 · 20%–80% Everyday Comfort Zone' },
      { time: 31.7, label: '05 · iPhone 15+ & Older Settings' },
      { time: 42.1, label: '06 · Samsung Galaxy Protection' },
      { time: 48.2, label: '07 · Hidden Settings & Subscribe' },
    ],
  },
  {
    id: 'airplane-blue-seats-4k',
    slug: 'airplane-blue-seats-4k',
    tabLabel: '4K Blue Seats',
    title: 'Why Airplane Seats Are Always Blue',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Pure Inter Prompt-Motion + 23 Vidplate SFX',
    durationLabel: '47.2s',
    durationSec: 47.2,
    src: '/airplane-blue-seats-4k.mp4',
    apiSrc: '/api/video/airplane-blue-seats-4k',
    downloadName: 'airplane-blue-seats-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · 3D Cabin Matrix & Livery Flip' },
      { time: 11.0, label: '02 · Calm Aura, BPM & Porthole Climb' },
      { time: 24.0, label: '03 · Savings Vault & 420+ Row Wave' },
      { time: 30.85, label: '04 · Coffee Spill, Scuffs & Wear' },
      { time: 34.48, label: '05 · Light vs Navy & Longevity Bar' },
      { time: 41.15, label: '06 · Exterior Brand -> Calm Cabin' },
    ],
  },
  {
    id: 'qwerty-motion-4k',
    slug: 'qwerty-clean-4k',
    tabLabel: '4K QWERTY Myth',
    title: 'Why the QWERTY Keyboard Looks Like This',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Pure Inter 3D Prompt-Motion + 25 Vidplate SFX',
    durationLabel: '55.4s',
    durationSec: 55.4,
    src: '/qwerty-clean-4k.mp4',
    apiSrc: '/api/video/qwerty-clean-4k',
    downloadName: 'qwerty-clean-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · 3D Fly-Over Deck & Flip Wave' },
      { time: 8.45, label: '02 · Rotary Speedometer & 180° Rewind' },
      { time: 14.3, label: '03 · Split-Flap 1868 & 3D Hood Open' },
      { time: 20.85, label: '04 · Clean Striker Arms & Jam' },
      { time: 29.15, label: '05 · 12-Key Magnetic QWERTY Shuffle' },
      { time: 37.05, label: '06 · Domino Tip & Live FASTER Typing' },
      { time: 43.75, label: '07 · Retracting Pistons, Glass & 150 YRS' },
    ],
  },
  {
    id: 'hello-origin-4k',
    slug: 'hello-motion-4k',
    tabLabel: '4K Why "Hello"',
    title: 'Why We Say "Hello" on the Phone',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Pure white Prompt-Motion UI + Vidplate SFX',
    durationLabel: '61.1s',
    durationSec: 61.1,
    src: '/hello-motion-4k.mp4',
    apiSrc: '/api/video/hello-motion-4k',
    downloadName: 'hello-motion-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · Dynamic Island & Rejected "Hello"' },
      { time: 7.4, label: '02 · Bell "Ahoy." & Edison Switch' },
      { time: 16.9, label: '03 · Mute Call Bell · 20 ft Reach' },
      { time: 25.5, label: '04 · Depth Cascade & 1500s Scrub' },
      { time: 38.3, label: '05 · Phone Book, Calls & Habit Wave' },
      { time: 50.9, label: '06 · Bell Patent vs Edison "Hello"' },
      { time: 54.3, label: '07 · Finale — Hello. (1500s–Today)' },
    ],
  },
  {
    id: 'traffic-light-4k',
    slug: 'traffic-lights-editorial-4k',
    tabLabel: '4K Traffic Lights',
    title: 'Why Traffic Lights Are Red & Green',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Safe-zone captions + micro-SFX',
    durationLabel: '66.1s',
    durationSec: 66.1,
    src: '/traffic-lights-editorial-4k.mp4',
    apiSrc: '/api/video/traffic-lights-editorial-4k',
    downloadName: 'traffic-lights-editorial-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · Spectrum -> Stop & Go' },
      { time: 7.45, label: '02 · 1830s Trains, Waves & Flaw' },
      { time: 14.0, label: '03 · Fog Wavelength Physics' },
      { time: 25.55, label: '04 · 1840 Broken Red Lens' },
      { time: 39.0, label: '05 · Green Mist & Lamp Confusion' },
      { time: 52.25, label: '06 · Yellow Buffer & Blue-Green' },
      { time: 60.0, label: '07 · Light Physics Loop' },
    ],
  },
  {
    id: 'voice-short',
    slug: 'insiderforce-voice-short',
    tabLabel: 'Voice Perception',
    title: 'Why You Never Heard Your Real Voice',
    specs: '1080×1920 · 30 fps · H.264 MP4 · Sarah voiceover + micro-SFX',
    durationLabel: '51.2s',
    durationSec: 51.2,
    src: '/insiderforce-voice-short.mp4',
    apiSrc: '/api/video/insiderforce-voice-short',
    downloadName: 'insiderforce-voice-short.mp4',
    scenes: [
      { time: 0.0, label: '01 · Hook — Real Voice' },
      { time: 3.75, label: '02 · Voice Note Cringe' },
      { time: 8.05, label: '03 · Two Sound Paths' },
      { time: 11.95, label: '04 · Air vs Bone Conduction' },
      { time: 19.05, label: '05 · +12 dB Bass Boost' },
      { time: 25.75, label: '06 · Mic Filter Cutaway' },
      { time: 31.45, label: '07 · Brain Mismatch' },
      { time: 36.05, label: '08 · Recorded Network' },
      { time: 42.7, label: '09 · 5-Second Hand Test' },
    ],
  },
];

export const ALLOWED_VIDEO_FILES: Record<string, string> = Object.fromEntries(
  VIDEO_PROJECTS.map((p) => [p.slug, p.downloadName])
);
