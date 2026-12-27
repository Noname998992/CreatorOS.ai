import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  MessageSquare,
  Type,
  Zap,
  FileText,
  Lightbulb,
  Gauge,
  Calendar,
  FolderKanban,
  Users,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  ChevronDown,
  Layers,
  Check,
  Lock,
} from 'lucide-react';
import heroBg from '@/assets/hero-bg.jpg';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Full-Screen AI Strategist Chat',
    desc: 'A dedicated ChatGPT-style workspace tailored for Instagram, YouTube, Reels, Shorts, storytelling, and audience strategy with persistent Firestore history.',
  },
  {
    icon: Type,
    title: 'Multi-Platform Caption Studio',
    desc: 'Generate tailored caption variations with hashtag sets, emojis, CTA options, and tone control across Instagram, YouTube, LinkedIn, Facebook, and X.',
  },
  {
    icon: Zap,
    title: 'Scroll-Stopping Hook Generator',
    desc: 'Craft opening lines designed for the critical first three seconds, complete with hook categories, spoken openings, and smooth transitions.',
  },
  {
    icon: FileText,
    title: 'Structured Script Workspace',
    desc: 'Produce 7-part video scripts with live word count, estimated speaking duration, inline editing, and per-section AI regeneration.',
  },
  {
    icon: Gauge,
    title: 'Honest Engagement Analyzer',
    desc: 'Evaluate hook strength, readability, clarity, hashtags, and CTAs through a transparent 7-dimension rubric — zero fake virality promises.',
  },
  {
    icon: Calendar,
    title: 'Calendar, Projects & Collaboration',
    desc: 'Organize ideas into campaigns, schedule content across monthly/weekly/daily views, invite collaborators, and message in real time.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Set Your Strategy Context',
    desc: 'Define your niche, target platform, writing tone, language, and audience once — CreatorOS.ai threads that context into every tool.',
  },
  {
    step: '02',
    title: 'Generate & Refine with Gemini',
    desc: 'Move seamlessly from brainstorming ideas to hooks, structured scripts, captions, and heuristic quality reviews inside one workspace.',
  },
  {
    step: '03',
    title: 'Organize, Collaborate & Ship',
    desc: 'Save polished drafts into projects, map them onto your content calendar, share with teammates, and export clean PDF productivity reports.',
  },
];

const PREVIEW_TABS = [
  {
    id: 'chat',
    label: 'AI Strategist Chat',
    icon: MessageSquare,
    heading: 'Full-Screen Creator Strategist',
    points: ['Conversation history & rename', 'Markdown + code block rendering', 'Server-side Gemini streaming', 'Token usage transparency'],
    sampleTitle: 'Reel Content Strategy · YouTube Shorts',
    sampleBody:
      'Break a 60-second educational video into three fast retention beats: a contrarian 3-second hook, one clear visual proof step, and a loop-back closing line.',
  },
  {
    id: 'script',
    label: 'Script Editor',
    icon: FileText,
    heading: '7-Part Structured Script Studio',
    points: ['Hook, Intro, Body, Points, Transitions, CTA, Ending', 'Live word count & speaking duration', 'Regenerate single sections', 'Export to plain text or save to project'],
    sampleTitle: 'Structure Preview · 60s Educational Reel',
    sampleBody:
      '1. Hook -> Stop scrolling cue\n2. Intro -> Promise in one sentence\n3. Main Content -> 3 sharp steps\n4. CTA -> Prompt a save or comment',
  },
  {
    id: 'analyzer',
    label: 'Quality Analyzer',
    icon: Gauge,
    heading: 'Transparent Heuristic Rubric',
    points: ['Deterministic text signals (length, CTA, hashtags)', '7-category AI-assisted scoring', 'Concrete strengths & edit checklist', 'Clear quality-estimate disclaimer'],
    sampleTitle: 'Analysis Dimensions',
    sampleBody:
      'Hook Strength · Readability · Audience Relevance · Hashtag Relevance · CTA Quality · Content Clarity · Content Structure',
  },
];

const FAQS = [
  {
    q: 'Does CreatorOS.ai automatically post to Instagram or YouTube?',
    a: 'No. CreatorOS.ai is a planning, writing, organization, and collaboration workspace. Publishing stays under your direct control until authorized platform API integrations are connected.',
  },
  {
    q: 'How are my Gemini API key and Firebase data protected?',
    a: 'All Gemini API calls run exclusively on the Node.js/Express backend so secret keys are never bundled into the browser. Every private endpoint verifies your Firebase ID token and enforces per-user ownership.',
  },
  {
    q: 'Does the Engagement Analyzer predict actual views or virality?',
    a: 'No. Scores are transparent, AI-assisted content-quality estimates derived from writing clarity, readability, hashtag alignment, and CTA structure — never fabricated view or engagement forecasts.',
  },
  {
    q: 'Can I collaborate with my team or college club?',
    a: 'Yes. Create a project, invite collaborators by email, manage editor or viewer roles, and communicate in real time using Firestore-synced project messaging.',
  },
  {
    q: 'What analytics appear in Creator Reports?',
    a: 'Reports track internal workspace activity — AI generations, saved drafts, tool distribution, and project completion rates — exportable to PDF. External social metrics are never fabricated.',
  },
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState('chat');
  const [openFaq, setOpenFaq] = useState(0);
  const currentPreview = PREVIEW_TABS.find((t) => t.id === activeTab) || PREVIEW_TABS[0];

  return (
    <div className="min-h-screen bg-[#050505] text-white selection:bg-[#E50914]/35">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#292929]/80 bg-[#050505]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo size="sm" />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-[#A1A1AA]">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#studio" className="hover:text-white transition-colors">AI Tools</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild className="text-[#A1A1AA] hover:text-white">
              <Link to="/login">Sign In</Link>
            </Button>
            <Button variant="default" size="sm" asChild>
              <Link to="/register">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#292929]">
        <div className="absolute inset-0">
          <img
            src={heroBg}
            alt="CreatorOS.ai obsidian and crimson studio backdrop"
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/70 via-[#050505]/55 to-[#050505]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#050505]/85 via-transparent to-[#050505]/85" />
        </div>

        <div className="relative mx-auto max-w-5xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8 text-center">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#E50914]">
            Create Smarter · Grow Faster · Create Without Limits
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl lg:text-[64px] leading-[1.08]">
            Your Entire Creator Workflow. Powered by AI.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-[#A1A1AA] leading-relaxed">
            Create captions, scripts, hooks, ideas, and smarter content strategies with one intelligent workspace.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Button variant="gradient" size="lg" asChild>
              <Link to="/register">
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-[#292929] bg-[#101010]/70 hover:bg-[#151515]"
              asChild
            >
              <Link to="/ai-studio">
                <Sparkles className="h-4 w-4 text-[#E50914]" /> Explore AI Studio
              </Link>
            </Button>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#E50914]" /> Server-side Gemini integration
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-[#E50914]" /> Firebase-isolated workspaces
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-[#E50914]" /> Built for solo creators &amp; teams
            </span>
          </div>
        </div>
      </section>

      {/* Product Introduction */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E50914]">
              One Unified Operating System
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Stop juggling disconnected notes, prompts, and calendars.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
              CreatorOS.ai replaces scattered spreadsheets and single-purpose generators with one dark, focused workspace. Brainstorm concepts, turn ideas into full video scripts, analyze caption clarity, organize campaigns, and collaborate with editors in real time.
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {[
              { label: 'Instagram Reels', icon: Zap },
              { label: 'YouTube Creators', icon: FileText },
              { label: 'College Creators', icon: Lightbulb },
              { label: 'Digital Marketers', icon: BarChart3 },
              { label: 'Personal Brands', icon: Sparkles },
              { label: 'Creator Teams', icon: Users },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#292929] bg-[#101010] p-4 transition-colors hover:border-[#E50914]/45"
                >
                  <Icon className="h-5 w-5 text-[#E50914] mb-2.5" />
                  <p className="text-sm font-medium text-white">{item.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Features */}
      <section id="features" className="border-t border-[#292929] bg-[#090909] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E50914]">Core Capabilities</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Every tool a modern content workflow demands.
            </h2>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-[#292929] bg-[#151515] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E50914]/45"
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#E50914]/15 text-[#E50914]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-[#292929] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E50914]">How It Works</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              From raw idea to structured production in three steps.
            </h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="rounded-xl border border-[#292929] bg-[#101010] p-6">
                <span className="font-mono text-2xl font-bold text-[#E50914]">{item.step}</span>
                <h3 className="mt-3 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Workspace Preview */}
      <section id="studio" className="border-t border-[#292929] bg-[#090909] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E50914]">AI Studio Showcase</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Interactive preview of the CreatorOS interface.
              </h2>
            </div>
            <Badge variant="neutral">Interface Architecture Preview</Badge>
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {PREVIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'border-[#E50914] bg-[#E50914]/15 text-white'
                      : 'border-[#292929] bg-[#101010] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 text-[#E50914]" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid gap-6 rounded-2xl border border-[#292929] bg-[#151515] p-6 lg:grid-cols-12">
            <div className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-bold text-white">{currentPreview.heading}</h3>
                <ul className="mt-4 space-y-2.5">
                  {currentPreview.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-sm text-[#A1A1AA]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E50914]" />
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <Button asChild>
                  <Link to="/register">
                    Launch Your Workspace <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-[#292929] bg-[#0a0a0a] p-5">
              <div className="flex items-center justify-between border-b border-[#292929] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E50914]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#292929]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#292929]" />
                </div>
                <span className="font-mono text-[11px] text-[#71717A]">{currentPreview.sampleTitle}</span>
              </div>
              <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#E4E4E7]">
                {currentPreview.sampleBody}
              </pre>
              <div className="mt-5 flex items-center gap-2 border-t border-[#292929] pt-3 text-xs text-[#71717A]">
                <FolderKanban className="h-3.5 w-3.5 text-[#E50914]" />
                <span>Saved outputs link directly to your Firestore projects, drafts, and calendar.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Productivity Benefits */}
      <section className="border-t border-[#292929] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              { title: 'Zero Key Exposure', body: 'Gemini runs strictly behind Express authentication middleware and rate limiting.' },
              { title: 'Real Data Isolation', body: 'Firestore security rules ensure every draft, chat, and project stays private.' },
              { title: 'Honest Analytics', body: 'Internal usage reports clearly stay separated from external social platform metrics.' },
              { title: 'Production Ready', body: 'Built for Vercel, Render, and Firebase with clean REST APIs and PDF exports.' },
            ].map((b) => (
              <div key={b.title} className="rounded-xl border border-[#292929] bg-[#101010] p-5">
                <h3 className="text-base font-semibold text-white">{b.title}</h3>
                <p className="mt-2 text-sm text-[#A1A1AA]">{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-[#292929] bg-[#090909] py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Frequently asked questions
          </h2>
          <div className="mt-10 divide-y divide-[#292929] rounded-xl border border-[#292929] bg-[#101010]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-white hover:bg-[#151515] transition-colors"
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#E50914] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="px-5 pb-4 text-sm leading-relaxed text-[#A1A1AA]">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#292929] bg-[#050505] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo size="sm" />
            <p className="mt-2 text-xs text-[#71717A]">
              Create Smarter. Grow Faster. Create Without Limits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#A1A1AA]">
            <Link to="/login" className="hover:text-white">Sign In</Link>
            <Link to="/register" className="hover:text-white">Create Account</Link>
            <Link to="/dashboard" className="hover:text-white">Dashboard</Link>
            <Link to="/ai-studio" className="hover:text-white">AI Studio</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
