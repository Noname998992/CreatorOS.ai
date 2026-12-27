import React from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  Type,
  Zap,
  FileText,
  Lightbulb,
  Gauge,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader, ConfigBanner } from '@/components/shared/StateViews';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';

const STUDIO_TOOLS = [
  {
    to: '/ai-chat',
    title: 'AI Strategist Chat',
    desc: 'Full-screen conversational strategist for content planning, Reels, Shorts, branding, and storytelling.',
    icon: MessageSquare,
    tag: 'Streaming',
  },
  {
    to: '/captions',
    title: 'Caption Generator',
    desc: 'Upload a short video with optional notes and generate captions grounded in what happens in the clip.',
    icon: Type,
    tag: 'Video-aware',
  },
  {
    to: '/hooks',
    title: 'Hook Generator',
    desc: 'Stop the scroll in the first 3 seconds with curiosity, contrarian, and story-driven hooks.',
    icon: Zap,
    tag: 'Short-form',
  },
  {
    to: '/scripts',
    title: 'Script Generator',
    desc: 'Create 7-part video scripts with editable sections, live word count, and speaking duration estimates.',
    icon: FileText,
    tag: 'Editor',
  },
  {
    to: '/ideas',
    title: 'Content Ideas',
    desc: 'Brainstorm strategic content pillars, formats, and hook ideas tailored to your niche and audience.',
    icon: Lightbulb,
    tag: 'Brainstorm',
  },
  {
    to: '/analyzer',
    title: 'Engagement Analyzer',
    desc: 'Transparent 7-dimension content-quality scoring with deterministic text signals and rewrite suggestions.',
    icon: Gauge,
    tag: 'Heuristics',
  },
];

export function AIStudioPage() {
  const { backendStatus } = useAuth();
  const geminiConfigured = backendStatus?.integrations?.gemini;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="AI Studio"
        description="Unified suite of Gemini-powered creator tools proxied securely through the backend API."
        badge={
          <Badge variant={geminiConfigured ? 'success' : 'warning'}>
            <ShieldCheck className="h-3 w-3" />
            {geminiConfigured ? 'Gemini Connected' : 'API Key Pending'}
          </Badge>
        }
      />

      {backendStatus && !geminiConfigured && (
        <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {STUDIO_TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link key={tool.to} to={tool.to} className="group">
              <Card className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-card-hover">
                <CardContent className="flex h-full flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
                        <Icon className="h-5 w-5" />
                      </div>
                      <Badge variant="neutral">{tool.tag}</Badge>
                    </div>
                    <h2 className="text-lg font-semibold text-text-primary">{tool.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-text-secondary">{tool.desc}</p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                    Open tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
