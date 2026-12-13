// Optional regeneration using the lucide npm package.
const lucide = require('lucide')
const names = `ChartNoAxesCombined Users ArrowLeftRight Scale Cpu HeartPulse Landmark Map Globe Plus Check ChevronRight ArrowDown ArrowUp
Earth Orbit Settings Maximize Minimize Volume2 VolumeX FolderOpen Play Pause StepForward SkipForward
Clock3 CalendarDays Calendar Search ArrowRight ArrowLeft X ChevronDown ChevronLeft ChevronUp ChevronsUpDown
ChartColumnIncreasing ChartSpline ChartLine Handshake HandCoins Flag Trophy Activity Coins CircleDollarSign
TrendingUp TrendingDown Sprout Wheat Pickaxe Zap Flame Swords FlaskConical Atom BookOpen ScrollText History Radio RadioTower
TriangleAlert Bell Newspaper Network Layers Layers3 MapPinned Mountain Trees Thermometer Sun CloudSun Wind Snowflake Ship
Compass Crosshair Scan LocateFixed Minus PanelLeft PanelRight PanelBottom PanelLeftClose PanelRightClose PanelBottomClose
Eye Crown Sparkles Shuffle Dices RefreshCw Save HardDrive Download Upload Trash2 Menu House Keyboard CircleHelp Info
Building2 Factory Star University GraduationCap Heart BriefcaseBusiness Gauge Milestone MapPin Target
SlidersHorizontal ListFilter ListOrdered MousePointer2 Mouse Waves MountainSnow Leaf PersonStanding GitBranch
Timer TimerReset FastForward Landmark Banknote Bot MessagesSquare Pencil Undo2 MoveDiagonal MousePointerClick
Monitor Volume1 Database Shield Satellite Orbit Languages Music2 Copy Move Expand Shrink RotateCcw LoaderCircle TicketCheck
Award ChartPie Pickaxe Sunset StickyNote FileClock BookOpenText Lightbulb Wallet Radar CircleDot Globe2 SunMoon RadioTower
Waypoints Music GlobeLock LockKeyhole RefreshCcw Landmark Route ScanLine ArrowUpRight ArrowDownRight`.split(/\s+/)
const icons = {}
for (const name of names) {
  if (!lucide[name]) throw Error(name)
  icons[name] = lucide[name].map(([tag,attr])=>'<'+tag+' '+ Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
}
require('node:fs').writeFileSync('assets/icons.js','// Lucide • see lucide-LICENSE\nglobalThis.Icons = '+JSON.stringify(icons,null,1)+'\n')
