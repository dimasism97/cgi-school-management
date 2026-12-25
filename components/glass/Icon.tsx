// Only the icons referenced by name are bundled (importing all of lucide added ~300 kB to every page).
import { Circle, AlarmClock, BookOpenCheck, Boxes, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, CheckCheck, ClipboardCheck, CopyPlus, ClipboardList, DoorOpen, Download, FileBarChart, FileText, FileWarning, FolderHeart, GraduationCap, HandCoins, HeartHandshake, History, KanbanSquare, KeyRound, Landmark, LayoutDashboard, Link, ListTodo, LogIn, LogOut, Mail, MapPin, MessageSquareWarning, PieChart, Plus, Presentation, Printer, ReceiptText, Route, Settings, ShieldAlert, ShieldCheck, Sheet, Sparkles, Star, Sun, Tags, Target, TrendingUp, TriangleAlert, Upload, UserPlus, UserRound, UserSearch, Users, Wallet, X, type LucideProps } from "lucide-react";

const MAP: Record<string, React.ComponentType<LucideProps>> = { AlarmClock, BookOpenCheck, Boxes, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, CheckCheck, ClipboardCheck, CopyPlus, ClipboardList, DoorOpen, Download, FileBarChart, FileText, FileWarning, FolderHeart, GraduationCap, HandCoins, HeartHandshake, History, KanbanSquare, KeyRound, Landmark, LayoutDashboard, Link, ListTodo, LogIn, LogOut, Mail, MapPin, MessageSquareWarning, PieChart, Plus, Presentation, Printer, ReceiptText, Route, Settings, ShieldAlert, ShieldCheck, Sheet, Sparkles, Star, Sun, Tags, Target, TrendingUp, TriangleAlert, Upload, UserPlus, UserRound, UserSearch, Users, Wallet, X };

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = MAP[name] ?? Circle;
  return <C strokeWidth={1.8} {...props} />;
}
