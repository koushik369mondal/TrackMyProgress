import React from 'react';
import {
  Atom,
  BookOpen,
  Brain,
  Calculator,
  Code2,
  Compass,
  Cpu,
  Database,
  FileCode,
  FlaskConical,
  Globe,
  GraduationCap,
  Layers,
  PenTool,
  Server,
  Sigma,
  Target,
  Terminal,
  Trophy,
  Zap,
  type LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Code2,
  Server,
  GraduationCap,
  Sigma,
  BookOpen,
  Brain,
  Cpu,
  Database,
  FlaskConical,
  Globe,
  Layers,
  Calculator,
  Terminal,
  FileCode,
  Atom,
  Compass,
  Target,
  Trophy,
  Zap,
  PenTool,
};

interface SubjectIconProps extends LucideProps {
  name?: string;
}

export const SubjectIcon: React.FC<SubjectIconProps> = ({ name, ...props }) => {
  const Icon = (name && ICON_MAP[name]) || BookOpen;
  return <Icon {...props} />;
};
