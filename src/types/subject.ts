export interface Subject {
  id: number;
  name: string;
  description: string;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
  is_archived: boolean;
  total_seconds: number;
  session_count: number;
}

export interface CreateSubjectPayload {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

export interface UpdateSubjectPayload {
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  is_archived?: boolean;
}

export const SUBJECT_COLORS = [
  { label: 'Blue', value: '#3B82F6' },
  { label: 'Green', value: '#10B981' },
  { label: 'Purple', value: '#8B5CF6' },
  { label: 'Orange', value: '#F59E0B' },
  { label: 'Cyan', value: '#06B6D4' },
  { label: 'Rose', value: '#F43F5E' },
  { label: 'Indigo', value: '#6366F1' },
  { label: 'Teal', value: '#14B8A6' },
  { label: 'Pink', value: '#EC4899' },
  { label: 'Amber', value: '#EAB308' },
] as const;

export const SUBJECT_ICONS = [
  'Code2',
  'Server',
  'GraduationCap',
  'Sigma',
  'BookOpen',
  'Brain',
  'Cpu',
  'Database',
  'FlaskConical',
  'Globe',
  'Layers',
  'Calculator',
  'Terminal',
  'FileCode',
  'Atom',
  'Compass',
  'Target',
  'Trophy',
  'Zap',
  'PenTool',
] as const;
