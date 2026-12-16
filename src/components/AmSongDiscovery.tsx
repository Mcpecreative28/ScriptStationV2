import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, CheckCircle2, CircleAlert, Clipboard, ExternalLink, FileCode2, Film, LoaderCircle, MessageCircle, Search, SlidersHorizontal, Sparkles } from 'lucide-react';

type Platform = 'tiktok' | 'youtube' | 'instagram' | 'facebook' | 'x' | 'threads' | 'bluesky' | 'mastodon' | 'snapchat' | 'kwai' | 'twitch' | 'vimeo';
const PLATFORMS: { id: Platform; label: string; group: string }[] = [
  { id: 'tiktok', label: 'TikTok', group: 'Video' },
  { id: 'youtube', label: 'YouTube', group: 'Video' },
  { id: 'instagram', label: 'Instagram', group: 'Video' },
  { id: 'bluesky', label: 'Bluesky', group: 'Social' },
];
const PRIMARY_PLATFORMS = new Set<Platform>(['tiktok', 'youtube']);

