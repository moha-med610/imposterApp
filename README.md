# Spy Party

A real-time online multiplayer social deduction party game built with **React Native (Expo SDK 58)**, **TypeScript**, and **Supabase**, supporting **English (LTR)** and **Egyptian Arabic (RTL)**.

> **Developed By Mohamed Khaled**

---

## Features

- **Authentication**: Anonymous Guest Play, Email & Password Sign Up / Sign In, persistent sessions (`expo-secure-store`), and customizable gaming avatars.
- **Private Rooms & Realtime Lobby**:
  - 6-character room codes (`A-Z`, `2-9`) with native share support.
  - Configurable min/max players, rounds, turn & voting timers, spy count, late-join toggle, multi-select categories, and custom words.
  - Live player presence (online/offline indicators) via Supabase Realtime Presence and automatic host reassignment on disconnect.
- **Server-Side Game Engine**:
  - Full state machine (`WAITING` → `ROLE_ASSIGNMENT` → `WORD_REVEAL` → `PLAYING` → `VOTING` → `RESULTS` → `NEXT_ROUND` → `FINISHED`).
  - Random Spy selection avoiding consecutive-round repeats when possible.
  - Column-level RLS + `SECURITY DEFINER` RPCs ensure the Spy never receives the secret word.
- **Real-Time Chat & Voting**:
  - Instant room chat, highlighted clue messages, system notifications, typing indicators, and rate-limiting.
  - Interactive voting with self-vote prevention, live voting progress without premature vote exposure, and vote breakdown.
- **Scoring & Leaderboard**:
  - Automatic server-side scoring (`+2` for catching the Spy, `+2` for Spy escaping, `+3` for Spy guessing the secret word), round results with Spy/Imposter reveal, confetti celebration, and cumulative leaderboard.
- **Bilingual Localization**:
  - Full **Egyptian Arabic (`ar-EG`, RTL)** and **English (`en`, LTR)** support with dynamic language switching.

---

## Tech Stack

- **Mobile**: React Native, Expo SDK 58, TypeScript, Expo Router, Zustand, React Native Reanimated, React Native Gesture Handler, React Hook Form + Zod, Lucide React Native, i18next / react-i18next.
- **Backend**: Supabase (PostgreSQL, Auth, Realtime Presence, Broadcast & Postgres Changes, Row Level Security, and `SECURITY DEFINER` RPCs).

---

## Project Structure

```text
src/
  app/
    _layout.tsx          # Root Stack, i18n & auth bootstrap
    index.tsx            # Animated Splash Screen
    onboarding.tsx       # Language selection (ar-EG / en)
    (auth)/index.tsx     # Guest, Sign In & Register
    (tabs)/              # Home, Profile & Settings
    room/
      create.tsx         # Create Room configuration
      join.tsx           # Join Room by 6-char code
      [code].tsx         # Realtime Lobby
    game/
      [roomId].tsx       # Role reveal, turns, chat, voting & results
  components/
    ui/                  # AppBackground, GradientButton, GlassCard, AppInput, PlayerAvatar
    game/                # ChatPanel, VotingPanel, ResultsPanel, ConfettiBurst
  localization/          # i18n.ts, en.json, ar-EG.json
  services/supabase/     # client, authService, categoryService, roomService, gameService, chatService, votingService, resultsService
  store/                 # authStore, settingsStore, roomStore, gameStore
  theme/                 # colors, typography, spacing
  types/                 # auth.ts, database.ts
  utils/                 # feedback.ts
supabase/
  migrations/
    001_initial_schema.sql
    002_rls_and_security.sql
    003_seed_categories_and_words.sql
    004_game_engine_rpcs.sql
    005_chat_and_voting_rpcs.sql
    006_results_and_scoring_rpcs.sql
```

---

## Getting Started

### 1. Install Dependencies

```bash
npm install --legacy-peer-deps
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Fill in your Supabase project credentials in `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Configure Supabase

1. Run all SQL migrations in order (`001` through `006`) inside **Supabase Dashboard → SQL Editor**.
2. In **Authentication → Providers**:
   - Enable **Anonymous Sign-Ins** (for Guest Play).
   - For local development, optionally disable **Confirm email** under the Email provider to avoid built-in SMTP rate limits.

### 4. Run the App

```bash
npx expo start -c
```

### 5. Type Check & Production Build

```bash
npx tsc --noEmit
npx eas build --platform all --profile production
```
