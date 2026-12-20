import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import {
  BookOpenText,
  ChartNoAxesCombined,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MessageCircle,
  PanelLeft,
  Settings,
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { useQuizSession } from "@/contexts/QuizSessionContext";
import { useTheme } from "@/contexts/ThemeContext";
import { shouldCloseMobileSidebar } from "@/lib/sidebarNavigation";
import { Button } from "./ui/button";
import { AuthAccessPanel } from "./AuthAccessPanel";
import { BrandLogo } from "./BrandLogo";

const menuItems = [
  { icon: LayoutDashboard, label: "Overview", path: "/" },
  { icon: BookOpenText, label: "Materials", path: "/materials" },
  { icon: MessageCircle, label: "AI assistant", path: "/assistant" },
  { icon: ListChecks, label: "Study planner", path: "/planner" },
  { icon: ChartNoAxesCombined, label: "Progress", path: "/analytics" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 210;
const MAX_WIDTH = 420;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();
  const { setTheme } = useTheme();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "high-contrast",
      Boolean(user?.highContrastEnabled)
    );
  }, [user?.highContrastEnabled]);

  useEffect(() => {
    if (user?.themePreference) setTheme(user.themePreference);
  }, [setTheme, user?.themePreference]);

  if (loading) return <DashboardLayoutSkeleton />;

  if (!user) {
    return <AuthAccessPanel />;
  }

  return (
    <SidebarProvider
      style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { requestNavigation } = useQuizSession();
  const { state, toggleSidebar, setOpenMobile } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = menuItems.find(item => item.path === location);
  const isMobile = useIsMobile();
  const mobilePageLabel =
    activeMenuItem?.label ??
    (location === "/settings" ? "Settings" : "Workspace");

  const handleNavigation = (destination: string) => {
    if (destination === location) return;
    if (shouldCloseMobileSidebar(location, destination, isMobile)) {
      setOpenMobile(false);
    }
    if (!requestNavigation(destination)) setLocation(destination);
  };

  useEffect(() => {
    if (isCollapsed) setIsResizing(false);
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = event.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH)
        setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r border-[#e2ebe8] bg-[#fbfcfc] text-sidebar-foreground"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-[84px] justify-center border-b border-[#e7efed] px-4">
            {isCollapsed ? (
              <button
                onClick={toggleSidebar}
                className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white p-0.5 shadow-sm transition hover:bg-[#edf5f3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#183b46]"
                aria-label="Expand navigation"
              >
                <BrandLogo className="h-full w-full rounded-[10px]" />
              </button>
            ) : (
              <div className="flex w-full items-center gap-3">
                <BrandLogo className="h-10 w-10 rounded-xl bg-white p-0.5 shadow-sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold tracking-tight text-[#183b46]">
                    AI Study Buddy
                  </p>
                  <p className="truncate text-[11px] font-medium text-[#8ba09f]">
                    Your learning studio
                  </p>
                </div>
                <button
                  onClick={toggleSidebar}
                  className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#617a80] transition hover:bg-[#edf5f3] hover:text-[#183b46] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#183b46]"
                  aria-label="Collapse navigation"
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
              </div>
            )}
          </SidebarHeader>
          <SidebarContent className="gap-0 px-3 py-5">
            <div className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#9aacaa] group-data-[collapsible=icon]:hidden">
              Workspace
            </div>
            <SidebarMenu>
              {menuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => handleNavigation(item.path)}
                      tooltip={item.label}
                      className={`mb-1 h-10 rounded-lg px-3 text-sm font-medium transition ${isActive ? "border-l-2 border-[#2d8476] bg-[#edf6f3] pl-[10px] text-[#183b46]" : "text-[#73868a] hover:bg-[#f1f7f5] hover:text-[#315962]"}`}
                    >
                      <item.icon
                          className={`h-[17px] w-[17px] ${isActive ? "text-[#2d8476]" : ""}`}
                      />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="border-t border-[#e7efed] p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition hover:bg-[#edf5f3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#183b46] group-data-[collapsible=icon]:justify-center">
                  <Avatar className="h-9 w-9 border border-[#cde2de] bg-[#e0f0ed]">
                    {user?.avatarUrl && (
                      <AvatarImage
                        src={user.avatarUrl}
                        alt={user.name || "Student"}
                      />
                    )}
                    <AvatarFallback className="bg-[#e0f0ed] text-xs font-semibold text-[#246b61]">
                      {user?.name?.charAt(0).toUpperCase() || "S"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                    <p className="truncate text-sm font-semibold text-[#183b46]">
                      {user?.name || "Student"}
                    </p>
                    <p className="mt-1 truncate text-xs text-[#8aa09f]">
                      {user?.email || "Signed in"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl">
                <DropdownMenuItem
                  onClick={() => handleNavigation("/settings")}
                  className="cursor-pointer rounded-lg"
                >
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer rounded-lg text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute right-0 top-0 h-full w-1 cursor-col-resize transition-colors hover:bg-[#2d8476]/20 ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => !isCollapsed && setIsResizing(true)}
          style={{ zIndex: 50 }}
        />
      </div>
      <SidebarInset className="bg-[#f8faf9]">
        {isMobile && (
          <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/95 px-3 backdrop-blur">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-xl bg-white" />
              <span className="text-sm font-semibold text-foreground">
                {mobilePageLabel}
              </span>
            </div>
          </div>
        )}
        <main className="min-h-screen flex-1">{children}</main>
      </SidebarInset>
    </>
  );
}
