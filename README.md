# Cyphra Virtual Security Labs

Build a complete, playable browser-based 3D educational cybersecurity game called CYPHRA — “DECODE. EXECUTE. DOMINATE.”

Act as a senior full-stack developer, professional 3D game developer, cybersecurity educator, and UI/UX designer. This must be a REAL INTERACTIVE GAME, not a landing page, dashboard-only mockup, or static UI. Prioritize a working playable vertical slice and then implement the full scope incrementally without replacing working systems with placeholders.

TECH / ARCHITECTURE
Use React, TypeScript, Vite, Three.js, React Three Fiber, Drei, Tailwind CSS, Lucide React, and LocalStorage for persistent progress. Use modular reusable components, clean architecture, and a safe JavaScript virtual filesystem. Never execute shell commands on the host, access real system files, or run arbitrary commands. Use a controlled command interpreter only. Use an appropriate PDF library for certificates.

BRAND
Name CYPHRA; tagline “DECODE. EXECUTE. DOMINATE.”
Create a distinctive geometric encryption/terminal/circuit-inspired logo.
Palette: #070B14 background, #101827 secondary, #00E5FF neon cyan, #2563EB electric blue, #8B5CF6 purple, #00FF9C neon green, #E5E7EB text, #94A3B8 muted.
Premium futuristic cybersecurity academy aesthetic: dark UI, neon lighting, holographic screens, subtle particles, glass panels, futuristic typography, smooth transitions. Avoid generic templates.

MAIN MENU
Animated cyber background and logo; working navigation for Start New Game, Continue Game, Learn Mode, Mission Selection, Cyber Challenges, Command Library, Player Dashboard, Achievements, Settings, About. Continue restores saved progress. New Game confirms before resetting/creating profile.

3D LAB
Build a first-person explorable 3D lab with Main Cyber Lab, Linux Training Room, Network Operations Center, Server Room, Digital Forensics Room, Advanced Cybersecurity Lab, Final Mission Room. Furnish with desks, chairs, workstations, monitors, keyboards, server racks, cables, neon lighting and holographic screens. WASD movement, mouse look/pointer lock, E interact, Shift sprint, ESC pause, collision detection, interaction prompts, objectives guiding to next workstation, subtle optional sound effects. Players must physically approach computers and press E to open their interactive terminal. Include desktop-first controls and feasible mobile touch controls plus a desktop recommendation.

TERMINAL CORE
Create a realistic simulated Linux terminal with prompt cyphra@linux and a virtual filesystem supporting directories, files, hidden files, permissions, create/delete/move/copy/search/read. Implement meaningful behavior for:
Basic: pwd, ls, ls -la, cd, mkdir, touch, echo, cat, clear, whoami, hostname, date, uname, history, help, man.
File: cp, mv, rm, rmdir, find, file, head, tail, tree.
Intermediate: grep, wc, sort, uniq, cut, chmod, simulated chown, diff, less, more, du, df.
System: ps, top, simulated kill, who, id, groups.
Network: ip, simulated ping, ss, simulated netstat.
Advanced: command history, up/down navigation, tab autocomplete, suggestions, basic pipes, > and >> redirection, && chaining, useful errors, context-aware guidance. Everything is simulated; never touch the host OS.

10 MAIN MISSIONS — each has story, objectives, learning outcomes, instructions, terminal tasks, real completion validation, hints, XP rewards, success/failure feedback. Opening a mission alone must not complete it.
1 Welcome to Linux: pwd, ls, ls -la, whoami; identify current location.
2 Directory Explorer: cd, pwd, ls; navigate and locate folder.
3 File Creator: mkdir, touch, echo; create project folder/files.
4 File Investigator: cat, head, tail, file; inspect and discover hidden information.
5 File Operations: cp, mv, rm, rmdir; organize and remove unnecessary directories.
6 Permission Control: chmod, ls -l; understand and modify permissions.
7 Search Mission: find, grep, wc, sort; locate suspicious information.
8 System Investigation: ps, top, who, id, history; identify suspicious processes/activity.
9 Network Investigation: ip, ping, ss, netstat; inspect simulated network and suspicious connections.
10 Final CYPHRA Mission: combine learned commands, investigate files/logs, discover and verify hidden flag CYPHRA{linux_master_2026}.
Mission data must be separate from rendering components and validations must be meaningful and testable.

CYBER CHALLENGES
Separate section with seven fully playable scenarios, each story, instructions, objectives, hints, validation and rewards: Log Analysis (suspicious auth attempts), Hidden File Discovery (recover flag), Permission Investigation (fix incorrect permissions), Network Detective (simulated network analysis), Digital Forensics (evidence folder and flag), Password Security (weak password report), Process Investigation (suspicious processes). Safe isolated educational simulations only.

XP / RANKS
Correct basic command +10 XP, intermediate +20, advanced +30; main mission +100; challenge +150; hidden flag +50; mission completed without hints +25; optional objective +20. Award command XP only when required objective successfully validates; no repeat farming; incorrect commands no XP; each objective reward once; hint deductions cannot make XP negative; autosave and show reward/deduction notifications. Ranks: Script Rookie 0–199; Terminal Explorer 200–499; Linux Operator 500–899; Cyber Investigator 900–1399; System Specialist 1400–1999; CYPHRA Elite 2000+. Show live XP, rank, animated progress, XP to next rank, mission scores, recent rewards, achievement notifications, overall progress.

HINT SYSTEM
Every mission and challenge has contextual three-level hints. Level 1 small clue, free; level 2 command/concept guidance, costs 5 XP; level 3 step-by-step exact command and expected output, costs 15 XP. Visible Get Hint, reveal sequentially, revisit unlocked hints, show cost and require confirmation before paid deduction, notify deduction, track per mission/challenge, prevent repeated charges for same hint, never auto-complete objective. No hints grants +25 completion bonus; any hint removes bonus; level 1 free; levels 2/3 deduct once. Incorrect command feedback should explain simply and offer a useful suggestion without giving away the full answer. Learn Mode allows free experimentation without affecting mission progress or points.

LEADERBOARD
Overall, highest XP, most missions, top challenge performers. Show player name, rank, XP, missions, achievements. If no backend/multiplayer configured, label demo leaderboard clearly as LOCAL and do not fabricate real online users. Keep architecture ready for multiplayer.

ACHIEVEMENTS
Unlockable badges: First Command, Terminal Explorer, Directory Master, File Detective, Permission Expert, Linux Operator, Network Investigator, Digital Forensics Expert, Flag Hunter, Mission Complete, CYPHRA Legend. Each with unique icon, description, requirement, notification, persistent save.

COMMAND LIBRARY
Interactive searchable/filterable categories: Basic Navigation, File Management, File Reading, Searching and Filtering, Permissions, System Information, Networking. For each command show syntax, beginner-friendly explanation, example, expected output, difficulty, favorite toggle, Try Command that opens terminal with command ready to test.

DASHBOARD
Welcome/player name, rank, XP/progress, completed missions, achievements, challenge progress, recent missions, learning stats, Continue Mission.

CERTIFICATE
Only unlock after all 10 main missions. Professional cybersecurity certificate with logo, player name, completion date, total XP, final rank, completed missions, unique certificate ID; Print and Save as PDF.

SETTINGS / PAUSE
Sound on/off, mouse sensitivity, graphics quality, movement sensitivity, fullscreen, control instructions, reset progress with confirmation. Pause: Resume, Restart Mission, Settings, Return to Main Menu.

AUDIO
Optional subtle sounds for room entry, computer interaction, correct/incorrect command, mission completion, XP, achievement and rank-up. Respect sound settings.

QUALITY / TESTING
Responsive dashboard, menus, library and terminal. Test movement, interaction, terminal commands and filesystem mutations, all mission validations, hints, XP/deductions and anti-farming, LocalStorage refresh persistence, ranks, achievements, certificate gating, navigation and controls. Fix errors. Do not claim unimplemented features work.

BUILD PHASES
1 branding/menu/dashboard/architecture
2 3D lab/movement/collision/interactions
3 virtual Linux terminal/filesystem/commands/history/pipes/redirection
4 10 missions/validation/hints/Learn Mode
5 XP/ranks/achievements/leaderboard/persistence
6 cybersecurity challenges
7 command library/certificate/settings/audio/responsive
8 testing and fixes

IMPORTANT DELIVERY PRIORITY
This scope is large. First deliver a cohesive playable vertical slice: navigable main menu, working 3D room, WASD/mouse controls, E-to-open computer, functioning safe virtual terminal, and at least Mission 1 with real validation and XP persistence. Then continue implementing remaining phases in the same architecture. Never stop at homepage/dashboard; no fake buttons or placeholder interactions. Clearly label any feature not yet implemented.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cyphra-virtual-security-labs.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2ea693a8-b22f-4ade-9eca-3a2739a0edfe).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
