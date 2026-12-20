import {
  Code, Layers, Palette, Lightbulb, Globe, Server, Shield, Smartphone, Database, Cloud,
  BarChart3, Wrench, Rocket, Search, Sparkles,
} from "lucide-react";

export const ICONS = { Code, Layers, Palette, Lightbulb, Globe, Server, Shield, Smartphone, Database, Cloud, BarChart3, Wrench, Rocket, Search };
export const ICON_NAMES = Object.keys(ICONS);
export const iconFor = (name) => ICONS[name] || Sparkles;
