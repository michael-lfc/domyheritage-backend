import { Outlet } from "react-router-dom";

import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";
import MobileBottomNav from "../navigation/MobileBottomNav";

export default function AppLayout12() {
  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="min-h-[calc(100vh-4rem)] pt-16 pb-20 md:ml-20 md:pb-0 lg:ml-20">
        <Outlet />
      </main>

      <MobileBottomNav />
    </div>
  );
}
