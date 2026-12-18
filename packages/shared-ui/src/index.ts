// Utilities & Theme
export { cn, type ClassValue } from './lib/cn';
export {
  PORTAL_THEMES,
  getPortalTheme,
  type PortalTheme,
  type PortalThemeTokens,
} from './lib/theme';

// Brand & Layout
export { BrandLogo, type BrandLogoProps } from './components/BrandLogo';
export { AuthCard, type AuthCardProps } from './components/AuthCard';
export {
  PortalNavbar,
  type PortalNavbarProps,
  type NavItem,
  type PortalUserSummary,
} from './components/PortalNavbar';
export {
  PortalSidebar,
  type PortalSidebarProps,
  type SidebarItem,
} from './components/PortalSidebar';

// Primitives
export {
  Button,
  type ButtonProps,
  type ButtonVariant,
  type ButtonSize,
} from './components/Button';
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  type CardProps,
} from './components/Card';
export { Label, type LabelProps } from './components/Label';
export { Input, type InputProps } from './components/Input';
export { Select, type SelectProps, type SelectOption } from './components/Select';
export { Textarea, type TextareaProps } from './components/Textarea';

// Data Display & Feedback
export {
  Badge,
  StatusBadge,
  type BadgeProps,
  type BadgeVariant,
  type BadgeSize,
  type StatusBadgeProps,
} from './components/Badge';
export { StatCard, type StatCardProps } from './components/StatCard';
export { DemoBanner, type DemoBannerProps } from './components/DemoBanner';
export { Alert, type AlertProps, type AlertVariant } from './components/Alert';
export { EmptyState, type EmptyStateProps } from './components/EmptyState';
