export type PortalTheme = 'patient' | 'doctor' | 'admin';

export interface PortalThemeTokens {
  label: string;
  shortLabel: string;
  primaryBg: string;
  primaryHover: string;
  primaryText: string;
  primaryBorder: string;
  softBg: string;
  softText: string;
  softBorder: string;
  focusRing: string;
  badgeBg: string;
  badgeText: string;
  iconBg: string;
  iconText: string;
  activeNavBg: string;
  activeNavText: string;
}

export const PORTAL_THEMES: Record<PortalTheme, PortalThemeTokens> = {
  patient: {
    label: 'Patient Portal',
    shortLabel: 'Patient',
    primaryBg: 'bg-blue-600',
    primaryHover: 'hover:bg-blue-700',
    primaryText: 'text-blue-600',
    primaryBorder: 'border-blue-600',
    softBg: 'bg-blue-50',
    softText: 'text-blue-700',
    softBorder: 'border-blue-200',
    focusRing: 'focus-visible:ring-blue-500 focus:border-blue-500',
    badgeBg: 'bg-blue-100',
    badgeText: 'text-blue-800',
    iconBg: 'bg-blue-50',
    iconText: 'text-blue-600',
    activeNavBg: 'bg-blue-50',
    activeNavText: 'text-blue-700',
  },
  doctor: {
    label: 'Doctor Portal',
    shortLabel: 'Doctor',
    primaryBg: 'bg-emerald-600',
    primaryHover: 'hover:bg-emerald-700',
    primaryText: 'text-emerald-600',
    primaryBorder: 'border-emerald-600',
    softBg: 'bg-emerald-50',
    softText: 'text-emerald-700',
    softBorder: 'border-emerald-200',
    focusRing: 'focus-visible:ring-emerald-500 focus:border-emerald-500',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    activeNavBg: 'bg-emerald-50',
    activeNavText: 'text-emerald-700',
  },
  admin: {
    label: 'Admin Portal',
    shortLabel: 'Admin',
    primaryBg: 'bg-purple-700',
    primaryHover: 'hover:bg-purple-800',
    primaryText: 'text-purple-700',
    primaryBorder: 'border-purple-700',
    softBg: 'bg-purple-50',
    softText: 'text-purple-800',
    softBorder: 'border-purple-200',
    focusRing: 'focus-visible:ring-purple-600 focus:border-purple-600',
    badgeBg: 'bg-purple-100',
    badgeText: 'text-purple-900',
    iconBg: 'bg-purple-50',
    iconText: 'text-purple-700',
    activeNavBg: 'bg-purple-600/20',
    activeNavText: 'text-purple-100',
  },
};

export function getPortalTheme(portal: PortalTheme = 'patient'): PortalThemeTokens {
  return PORTAL_THEMES[portal];
}
