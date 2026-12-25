// Only the icons referenced by name are bundled (importing all of lucide added ~300 kB to every page).
import { Circle, AlarmClock, BookOpenCheck, Boxes, CalendarClock, CalendarDays, CalendarRange, CheckCheck, ClipboardCheck, ClipboardList, DoorOpen, Download, FileBarChart, FileText, FileWarning, FolderHeart, GraduationCap, HandCoins, HeartHandshake, History, KanbanSquare, KeyRound, Landmark, LayoutDashboard, ListTodo, LogIn, LogOut, Mail, MapPin, MessageSquareWarning, PieChart, Presentation, Printer, ReceiptText, Route, Settings, ShieldAlert, ShieldCheck, Sparkles, Tags, Target, TrendingUp, TriangleAlert, Upload, UserPlus, UserSearch, Users, Wallet, type LucideProps } from "lucide-react";

const MAP: Record<string, React.ComponentType<LucideProps>> = { AlarmClock, BookOpenCheck, Boxes, CalendarClock, CalendarDays, CalendarRange, CheckCheck, ClipboardCheck, ClipboardList, DoorOpen, Download, FileBarChart, FileText, FileWarning, FolderHeart, GraduationCap, HandCoins, HeartHandshake, History, KanbanSquare, KeyRound, Landmark, LayoutDashboard, ListTodo, LogIn, LogOut, Mail, MapPin, MessageSquareWarning, PieChart, Presentation, Printer, ReceiptText, Route, Settings, ShieldAlert, ShieldCheck, Sparkles, Tags, Target, TrendingUp, TriangleAlert, Upload, UserPlus, UserSearch, Users, Wallet };

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = MAP[name] ?? Circle;
  return <C strokeWidth={1.8} {...props} />;
}
